// Modelo "Quadrado": duas pinças (ou uma, arrastando) desenham um retângulo em negativo.
// Quanto maior, mais o tom gira. Solto, ele fica na tela e pode ser empurrado com os dedos.
import { createBuilder, stepBuilder } from '../gestures/pinch.js';
import { createWipe } from '../ui/wipe.js';
import { RECTS, hueFor, rectFrom, addRect, stepRects } from '../gestures/rects.js';

const TIPS = [8, 12]; // pontas do indicador e do médio empurram

export function createQuadradoMode({ state, $ }) {
  let ctx, wipe, builder = createBuilder(), rects = [], nextId = 1, prevTips = new Map();
  state.quadrado = { rects: 0 };
  const withHue = r => ({ ...r, hue: hueFor((r.x1 - r.x0) * (r.y1 - r.y0)) });
  function clear() { rects = []; ctx?.stage.setRects([]); state.quadrado = { rects: 0 }; }

  return {
    id: 'quadrado',
    name: 'Quadrado',
    enter(c) { ctx = c; wipe ??= createWipe($('clear'), ctx.stage); wipe.show(clear); },
    exit() { ctx.stage.setRects([]); wipe?.hide(); builder = createBuilder(); prevTips = new Map(); },
    onKey(k) { if (k === 'c') { clear(); return true; } return false; },
    update({ view: hands, dt, now, aspect }) {
      wipe.update(hands, now);
      const r = stepBuilder(builder, hands, aspect);
      builder = r.state;
      if (r.done) {
        const q = rectFrom(r.done.a, r.done.b, aspect);
        if (q) rects = addRect(rects, { id: nextId++, ...q, vx: 0, vy: 0 });
      }
      // velocidade das pontas dos dedos (telas/s) para empurrar
      const tips = [], seen = new Map();
      hands.forEach((h, i) => TIPS.forEach(t => {
        const key = h.handedness + i + ':' + t, p = h.points[t], prev = prevTips.get(key);
        seen.set(key, p);
        if (prev && dt > 0 && !builder.held[h.handedness]) tips.push({ p, v: { x: (p.x - prev.x) / dt, y: (p.y - prev.y) / dt } });
      }));
      prevTips = seen;
      rects = stepRects(rects, tips, dt, aspect);

      // o retângulo sendo desenhado ocupa uma das 4 vagas do shader
      const preview = r.preview && rectFrom(r.preview.a, r.preview.b, aspect);
      const shown = rects.map(withHue);
      if (preview) { shown.push(withHue(preview)); while (shown.length > RECTS.max) shown.shift(); }
      ctx.stage.setRects(shown);
      state.quadrado = { rects: rects.length, drawing: !!preview };
    },
    panel: () => ({ rows: [['Quadrados', String(rects.length)], ['Pinça', builder.mode ? (builder.mode === 'two' ? 'duas mãos' : 'uma mão') : '–']] }),
    log: () => ({ quadrado: { ...state.quadrado } }),
  };
}
