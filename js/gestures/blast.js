// Energy Blast: máquina de estados pura. Nada de DOM nem Three.js aqui.
// idle → charging → charged → (soltar) firing → (abaixar as mãos) idle
import { palmCenter, handScale, dist, isOpen, palmNormal, dedupe } from './geometry.js';

export const BLAST = {
  togetherDist: 2.4,   // palmas a menos de 2,4 × escala = mãos juntas
  chargeSec: 1.5,      // tempo para carregar de 0 a 1
  decaySec: 1.1,       // tempo para descarregar
  fireMinCharge: .7,
  pushWindowMs: 650,   // janela para medir o "empurrão"
  pushRatio: 1.22,     // mão 22% maior na imagem = empurrou para a frente
  lowerY: .85,         // palma abaixo desta altura = mãos abaixadas
  lostMs: 300,         // tolerância sem ver as mãos durante o disparo
  aimLerp: .25,
  forceMinCharge: .3,
};

export function createBlast() {
  return { phase: 'idle', charge: 0, origin: null, aim: { x: 0, y: 0, z: -1 }, lostMs: 0, scaleHist: [] };
}

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const norm = v => { const m = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / m, y: v.y / m, z: v.z / m }; };

function avgNormal(hands, aspect) {
  const n = hands.map(h => palmNormal(h, aspect)).reduce((s, v) => ({ x: s.x + v.x, y: s.y + v.y, z: s.z + v.z }), { x: 0, y: 0, z: 0 });
  return norm(n);
}
function originOf(hands) {
  return hands.length >= 2 ? mid(palmCenter(hands[0]), palmCenter(hands[1])) : palmCenter(hands[0]);
}
const phaseOf = c => (c <= 0 ? 'idle' : c >= 1 ? 'charged' : 'charging');

function fire(s, hands, aspect) {
  return { ...s, phase: 'firing', charge: 0, lostMs: 0, scaleHist: [],
    origin: hands.length ? originOf(hands) : s.origin || { x: .5, y: .5 },
    aim: hands.length ? avgNormal(hands, aspect) : s.aim };
}

export function stepBlast(state, rawHands, dt, nowMs, aspect) {
  const hands = dedupe(rawHands, aspect);

  if (state.phase === 'firing') {
    if (!hands.length) {
      const lostMs = state.lostMs + dt * 1000;
      return lostMs > BLAST.lostMs ? createBlast() : { ...state, lostMs };
    }
    if (hands.every(h => palmCenter(h).y >= BLAST.lowerY)) return createBlast();
    const target = avgNormal(hands, aspect), a = BLAST.aimLerp, p = state.aim;
    return { ...state, lostMs: 0, origin: originOf(hands),
      aim: norm({ x: p.x + (target.x - p.x) * a, y: p.y + (target.y - p.y) * a, z: p.z + (target.z - p.z) * a }) };
  }

  let together = false, scale = 0;
  if (hands.length === 2) {
    const [a, b] = hands;
    scale = (handScale(a, aspect) + handScale(b, aspect)) / 2;
    together = isOpen(a) && isOpen(b) && palmCenter(a).y < BLAST.lowerY && palmCenter(b).y < BLAST.lowerY && dist(palmCenter(a), palmCenter(b), aspect) < BLAST.togetherDist * scale;
  }

  // uma das mãos sumiu por pouco tempo (comum com as mãos encostadas): segura a carga e o histórico
  const lostMs = !together && hands.length < 2 && state.charge > 0 ? state.lostMs + dt * 1000 : 0;
  if (lostMs > 0 && lostMs <= BLAST.lostMs) return { ...state, lostMs, origin: hands.length ? originOf(hands) : state.origin };

  const charge = together ? Math.min(1, state.charge + dt / BLAST.chargeSec) : Math.max(0, state.charge - dt / BLAST.decaySec);
  const scaleHist = together ? [...state.scaleHist, { t: nowMs, s: scale }].filter(h => nowMs - h.t <= BLAST.pushWindowMs) : [];
  const next = { ...state, charge, scaleHist, lostMs: 0, phase: phaseOf(charge), origin: hands.length ? originOf(hands) : state.origin };

  if (together && charge >= BLAST.fireMinCharge && scaleHist.length >= 3) {
    const min = Math.min(...scaleHist.map(h => h.s));
    if (scale / min >= BLAST.pushRatio) return fire(next, hands, aspect);
  }
  return next;
}

export function forceFire(state) {
  return state.phase !== 'firing' && state.charge >= BLAST.forceMinCharge ? fire(state, [], 0) : state;
}
