// Energy Blast: máquina de estados pura. Nada de DOM nem Three.js aqui.
// idle → charging → charged → (soltar) firing → (abaixar as mãos) idle
import { palmCenter, handScale, dist, isOpen, dedupe } from './geometry.js';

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
  chestDrop: .25,      // peito = meio dos ombros, descido 0,25 × largura dos ombros
  aimMin: .9,          // mãos a menos de 0,9 × largura dos ombros do peito = raio de frente
  aimFull: 1.6,        // a partir de 1,6 × largura dos ombros = raio todo para o lado
  forceMinCharge: .3,
};

export function createBlast() {
  return { phase: 'idle', charge: 0, origin: null, together: false, aim: { x: 0, y: 0, z: -1 }, lostMs: 0, scaleHist: [] };
}

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const norm = v => { const m = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / m, y: v.y / m, z: v.z / m }; };

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Mira: do peito até as mãos, como o braço aponta. body = { shoulders: [{x,y},{x,y}] } (PoseLandmarker).
// Mãos na frente do peito = raio de frente; braços esticados para um lado = raio para esse lado.
// Sem corpo visível o raio sai de frente: mexer só as mãos não diz para onde o braço aponta.
export function aimFrom(origin, body, aspect) {
  const sh = body?.shoulders;
  if (!origin || !sh || sh.length < 2) return { x: 0, y: 0, z: -1 };
  const w = Math.hypot((sh[0].x - sh[1].x) * aspect, sh[0].y - sh[1].y);
  if (w < .02) return { x: 0, y: 0, z: -1 };
  const chest = { x: (sh[0].x + sh[1].x) / 2, y: (sh[0].y + sh[1].y) / 2 + BLAST.chestDrop * w };
  const dx = (origin.x - chest.x) * aspect, dy = origin.y - chest.y, m = Math.hypot(dx, dy);
  const p = smooth(BLAST.aimMin, BLAST.aimFull, m / w);
  if (p === 0) return { x: 0, y: 0, z: -1 };
  return norm({ x: dx / m * p, y: dy / m * p, z: -(1 - p) });
}
function originOf(hands) {
  return hands.length >= 2 ? mid(palmCenter(hands[0]), palmCenter(hands[1])) : palmCenter(hands[0]);
}
// Disparando: com o corpo visível, manda a mão mais longe do peito (a do braço esticado).
// A outra mão caída perto do corpo puxava a média e o raio piscava de frente.
function leadOf(hands, body, aspect) {
  const sh = body?.shoulders;
  if (!sh || sh.length < 2 || hands.length < 2) return originOf(hands);
  const c = { x: (sh[0].x + sh[1].x) / 2, y: (sh[0].y + sh[1].y) / 2 };
  const [a, b] = hands.map(palmCenter);
  if (dist(a, b, aspect) < BLAST.togetherDist * (handScale(hands[0], aspect) + handScale(hands[1], aspect)) / 2) return mid(a, b);
  return dist(a, c, aspect) >= dist(b, c, aspect) ? a : b;
}
const phaseOf = c => (c <= 0 ? 'idle' : c >= 1 ? 'charged' : 'charging');

function fire(s, hands, aspect, body) {
  const origin = hands.length ? originOf(hands) : s.origin || { x: .5, y: .5 };
  return { ...s, phase: 'firing', charge: 0, lostMs: 0, scaleHist: [], together: false, origin, aim: aimFrom(origin, body, aspect) };
}

export function stepBlast(state, rawHands, dt, nowMs, aspect, body = null) {
  const hands = dedupe(rawHands, aspect);

  if (state.phase === 'firing') {
    if (!hands.length) {
      const lostMs = state.lostMs + dt * 1000;
      return lostMs > BLAST.lostMs ? createBlast() : { ...state, lostMs };
    }
    if (hands.every(h => palmCenter(h).y >= BLAST.lowerY)) return createBlast();
    const origin = leadOf(hands, body, aspect), target = aimFrom(origin, body, aspect), a = BLAST.aimLerp, p = state.aim;
    return { ...state, lostMs: 0, origin,
      aim: norm({ x: p.x + (target.x - p.x) * a, y: p.y + (target.y - p.y) * a, z: p.z + (target.z - p.z) * a }) };
  }

  let together = false, solo = false, scale = 0;
  if (hands.length === 2) {
    const [a, b] = hands;
    scale = (handScale(a, aspect) + handScale(b, aspect)) / 2;
    // na concha a mão de baixo costuma parecer fechada: basta uma aberta (duas fechadas = selo, não carrega)
    together = (isOpen(a, aspect) || isOpen(b, aspect)) && palmCenter(a).y < BLAST.lowerY && palmCenter(b).y < BLAST.lowerY && dist(palmCenter(a), palmCenter(b), aspect) < BLAST.togetherDist * scale;
  } else if (hands.length === 1 && state.charge > 0 && state.origin) {
    // uma mão cobriu a outra e o MediaPipe perdeu uma: se a que sobrou está na concha, segue carregando
    const h = hands[0], p = palmCenter(h);
    solo = together = isOpen(h, aspect) && p.y < BLAST.lowerY && dist(p, state.origin, aspect) < BLAST.togetherDist * handScale(h, aspect);
  }

  // sumiram as mãos por pouco tempo: segura a carga. Passou da tolerância, descarrega (sem rearmar a espera).
  const lost = !together && hands.length < 2 && state.charge > 0;
  const lostMs = lost ? state.lostMs + dt * 1000 : 0;
  if (lost && lostMs <= BLAST.lostMs) return { ...state, lostMs }; // origem fica na concha

  const charge = together ? Math.min(1, state.charge + dt / BLAST.chargeSec) : Math.max(0, state.charge - dt / BLAST.decaySec);
  // com uma mão só a escala não compara com a média de duas: o histórico do empurrão fica parado
  const scaleHist = solo ? state.scaleHist : together ? [...state.scaleHist, { t: nowMs, s: scale }].filter(h => nowMs - h.t <= BLAST.pushWindowMs) : [];
  // uma mão fora da concha não arrasta a origem (senão ela "vira" a concha no quadro seguinte)
  const origin = hands.length === 2 || solo || (hands.length && !state.charge) ? originOf(hands) : state.origin;
  const next = { ...state, charge, scaleHist, lostMs, phase: phaseOf(charge), origin, together };

  // abrir a concha: estava junto e carregado, e as palmas se afastaram
  if (!together && state.together && hands.length === 2 && state.charge >= BLAST.fireMinCharge) return fire(next, hands, aspect, body);

  if (together && !solo && charge >= BLAST.fireMinCharge && scaleHist.length >= 3) {
    const min = Math.min(...scaleHist.map(h => h.s));
    if (scale / min >= BLAST.pushRatio) return fire(next, hands, aspect, body);
  }
  return next;
}

export function forceFire(state) {
  return state.phase !== 'firing' && state.charge >= BLAST.forceMinCharge ? fire(state, [], 0, null) : state;
}
