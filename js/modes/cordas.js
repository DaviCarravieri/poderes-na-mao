// Modelo "Cordas": pinça com as duas mãos (ou pinça e arrasta com uma) cria uma corda.
// A ponta do indicador cruzando a corda toca a nota, que vem do comprimento (escala pentatônica).
import { dist } from '../gestures/geometry.js';
import { createBuilder, stepBuilder } from '../gestures/pinch.js';
import { noteFor, crossed, addString } from '../gestures/strings.js';
import { createInstruments, COLORS, LABELS } from '../audio/instruments.js';
import { createStringsView } from '../render/strings.js';
import { fingersTogether, createWheel, stepWheel } from '../gestures/wheel.js';
import { createWheelView } from '../render/wheel.js';
import { createWipe } from '../ui/wipe.js';

const COOLDOWN_MS = 150;

export function createCordasMode({ state, $ }) {
  let ctx, view, wheelView, wipe, wheel = createWheel(), inst, builder = createBuilder(), strings = [], nextId = 1, plucks = 0, timbre = 'piano';
  let prevTips = new Map();
  state.cordas = { strings: 0, plucks: 0, timbre };

  const sync = () => { state.cordas = { strings: strings.length, plucks, timbre }; };
  function clear() { strings = []; view?.clear(); sync(); }

  return {
    id: 'cordas',
    name: 'Cordas',
    get timbre() { return timbre; },
    set timbre(t) { timbre = t; sync(); },
    enter(c) {
      ctx = c;
      view ??= createStringsView(ctx.stage);
      wheelView ??= createWheelView($('stage'), ctx.stage);
      inst ??= createInstruments(ctx.ac, ctx.out);
      view.setVisible(true);
      wipe ??= createWipe($('clear'), ctx.stage);
      wipe.show(clear);
    },
    exit() {
      view?.setVisible(false);
      wipe?.hide();
      builder = createBuilder(); prevTips = new Map(); wheel = createWheel(); wheelView?.hide();
    },
    onKey(k) { if (k === 'c') { clear(); return true; } return false; },
    update({ view: hands, now, aspect }) {
      if (wheel.phase !== 'open') wipe.update(hands, now);
      // 0) roda de efeitos: juntar os 5 dedos e abrir
      const w = stepWheel(wheel, hands, aspect, now);
      wheel = w.state;
      if (w.closed && w.chosen) { timbre = w.chosen; ctx.toast(`Efeito: ${LABELS[timbre]}`); }
      wheelView.update(wheel, timbre);
      state.wheel = wheel.phase;
      // os 5 dedos juntos também parecem pinça: essa mão não constrói nem toca; com a roda aberta, ninguém constrói
      const free = wheel.phase === 'open' ? [] : hands.filter(h => !fingersTogether(h, aspect));

      // 1) construir: pinça → corda
      const r = stepBuilder(builder, free, aspect);
      builder = r.state;
      if (r.done) {
        const len = dist(r.done.a, r.done.b, aspect);
        strings = addString(strings, { id: nextId++, a: r.done.a, b: r.done.b, timbre, color: COLORS[timbre], freq: noteFor(len), pluckAt: -1, lastPluck: -1 });
      }
      // 2) tocar: ponta do indicador (8) de cada mão que não está em pinça cruzando uma corda
      const tips = new Map();
      free.forEach((h, i) => {
        const key = h.handedness + i, tip = h.points[8], prev = prevTips.get(key);
        tips.set(key, tip);
        if (!prev || builder.held[h.handedness]) return;
        for (const s of strings) {
          if (now - s.lastPluck < COOLDOWN_MS || !crossed(s.a, s.b, prev, tip)) continue;
          const speed = dist(prev, tip, aspect) * 30; // velocidade do dedo ≈ força do toque
          inst.play(s.timbre, s.freq, .35 + speed);
          s.lastPluck = s.pluckAt = now; plucks++;
        }
      });
      prevTips = tips;
      view.sync(strings, r.preview && { ...r.preview, color: COLORS[timbre] }, now);
      sync();
    },
    panel: () => ({ rows: [['Cordas', String(strings.length)], ['Efeito', LABELS[timbre] || timbre], ['Pinça', builder.mode ? (builder.mode === 'two' ? 'duas mãos' : 'uma mão') : '–'], ['Roda', { closed: '–', charging: `carregando ${Math.round(wheel.progress * 100)}%`, ready: 'abra a mão', open: 'aberta' }[wheel.phase]]] }),
    log: () => ({ cordas: { ...state.cordas } }),
  };
}
