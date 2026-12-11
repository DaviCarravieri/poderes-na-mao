// Pinça (ponta do polegar 4 encostando na ponta do indicador 8) e o "construtor" que vira corda ou quadrado.
// Duas mãos em pinça: o objeto vai de uma pinça à outra. Uma mão só (celular na outra mão):
// pinça, arrasta e solta. Puro: nada de DOM nem Three.js.
import { dist, handScale } from './geometry.js';

export const PINCH = {
  on: .35,     // polegar-indicador abaixo de 0,35 × escala da mão = fechou a pinça
  off: .5,     // só abre de novo acima de 0,5 (histerese: não pisca no meio do caminho)
  minLen: .08, // menor objeto, em alturas de vídeo
  lostFrames: 5, // numa construção de duas mãos, uma mão pode sumir até 5 quadros (~150 ms) sem terminar
};

export function isPinched(hand, aspect, was = false) {
  const r = dist(hand.points[4], hand.points[8], aspect) / (handScale(hand, aspect) || 1);
  return was ? r < PINCH.off : r < PINCH.on;
}

export function pinchPoint(hand) {
  const a = hand.points[4], b = hand.points[8];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function createBuilder() {
  return { held: {}, mode: null, a: null, b: null, side: null, wait: false, lost: 0 };
}

// chave estável por mão: o lado; se o MediaPipe disser dois "Right", a segunda vira "Right1"
const keys = hands => { const seen = {}; return hands.map(h => { const k = h.handedness + (seen[h.handedness] ? 1 : ''); seen[h.handedness] = 1; return k; }); };

// → { state, preview: {a,b}|null, done: {a,b}|null }
export function stepBuilder(state, hands, aspect) {
  const ks = keys(hands), held = {};
  const pins = [];
  hands.forEach((h, i) => { held[ks[i]] = isPinched(h, aspect, !!state.held[ks[i]]); if (held[ks[i]]) pins.push({ key: ks[i], p: pinchPoint(h) }); });

  let s = { ...state, held }, done = null;
  const finish = () => {
    if (s.a && s.b && dist(s.a, s.b, aspect) >= PINCH.minLen) done = { a: s.a, b: s.b };
    s = { ...s, mode: null, a: null, b: null, side: null, lost: 0 };
  };

  if (pins.length >= 2 && !s.wait) {
    // duas pinças (ou a segunda chegou no meio do arrasto): de uma à outra
    s = { ...s, mode: 'two', a: pins[0].p, b: pins[1].p, lost: 0 };
  } else if (s.mode === 'two' && pins.length === 1 && hands.length === 1 && s.lost < PINCH.lostFrames) {
    // a outra mão sumiu do rastreio (não soltou): segura a corda alguns quadros
    s = { ...s, lost: s.lost + 1, held: { ...state.held, ...held } };
  } else if (pins.length === 1) {
    if (s.mode === 'two') { finish(); s.wait = true; }          // soltou uma das duas: cria e espera soltar a outra
    else if (!s.wait) {
      const pin = pins[0];
      if (s.mode !== 'one') s = { ...s, mode: 'one', a: pin.p, side: pin.key };
      s = { ...s, b: pin.p };
    }
  } else {
    if (s.mode) finish();
    s.wait = false;
  }
  return { state: s, preview: s.mode && s.a && s.b ? { a: s.a, b: s.b } : null, done };
}
