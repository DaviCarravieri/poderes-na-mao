// Mãos sintéticas para testes. Coordenadas como as do app: já espelhadas, 0..1.
// O molde está em "unidades de altura": y para cima é negativo, pulso em (0,0).
export const ASPECT = 16 / 9;

const OPEN = [[0,0],[-.3,-.2],[-.45,-.4],[-.55,-.55],[-.65,-.7],[-.25,-.9],[-.28,-1.3],[-.3,-1.55],[-.32,-1.75],[0,-1],[0,-1.45],[0,-1.7],[0,-1.95],[.22,-.92],[.25,-1.32],[.27,-1.55],[.28,-1.75],[.4,-.8],[.47,-1.1],[.52,-1.28],[.56,-1.45]];
// punho: pontas dos dedos voltam para perto da palma
const FIST = OPEN.map(([x, y], i) => ([8,12,16,20].includes(i) ? [x, -.75] : [7,11,15,19].includes(i) ? [x, -1.05] : [x, y]));

// rotY gira o molde em torno do eixo vertical (radianos) para a palma apontar de lado
function build(tpl, { cx = .5, cy = .7, k = .1, side = 'Right', rotY = 0, aspect = ASPECT } = {}) {
  const flip = side === 'Left' ? -1 : 1;
  return {
    handedness: side,
    score: .95,
    points: tpl.map(([x, y]) => {
      const lx = x * flip * k, ly = y * k;
      const rx = lx * Math.cos(rotY), rz = -lx * Math.sin(rotY);
      return { x: cx + rx / aspect, y: cy + ly, z: rz };
    }),
  };
}
export const openHand = o => build(OPEN, o);
export const fist = o => build(FIST, o);

// Duas mãos abertas lado a lado (palmas a 1,2 × escala), como no gesto de carregar.
export function pair({ cx = .5, cy = .7, k = .1, rotY = 0, aspect = ASPECT } = {}) {
  const off = .6 * k / aspect;
  return [openHand({ cx: cx - off, cy, k, side: 'Left', rotY, aspect }), openHand({ cx: cx + off, cy, k, side: 'Right', rotY, aspect })];
}

// Roda uma função de quadros por `sec` segundos a 30 FPS. frame(t) → Hand[].
export function run(step, state, frame, sec, t0 = 0) {
  const dt = 1 / 30; let t = t0;
  for (let i = 0; i < Math.round(sec * 30); i++) { t += dt; state = step(state, frame(t), dt, t * 1000, ASPECT); }
  return { state, t };
}

// Selo: mão direita com indicador e médio para cima, mão esquerda fechada segurando logo abaixo.
// jitter desloca cada ponto um pouco, para simular amostras diferentes.
const TWO_UP = OPEN.map(([x, y], i) => ([16, 20].includes(i) ? [x, -.75] : [15, 19].includes(i) ? [x, -1.05] : [4].includes(i) ? [-.1, -.8] : [x, y]));
function jitter(hand, j, rnd) {
  return { ...hand, points: hand.points.map(p => ({ x: p.x + (rnd() - .5) * j, y: p.y + (rnd() - .5) * j, z: p.z })) };
}
export function rng(seed = 1) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export function sealHands({ cx = .5, cy = .65, k = .1, j = .006, rnd = rng() } = {}) {
  return [jitter(build(FIST, { cx: cx - .01, cy: cy + .9 * k, k: k * .9, side: 'Left' }), j, rnd), jitter(build(TWO_UP, { cx, cy, k, side: 'Right' }), j, rnd)];
}
export function otherHands({ i = 0, j = .006, rnd = rng(7) } = {}) {
  const k = .08 + .04 * rnd();
  const kinds = [
    () => pair({ k, cy: .5 + .3 * rnd() }),
    () => [openHand({ cx: .3 + .4 * rnd(), k })],
    () => [openHand({ cx: .3, side: 'Left', k }), openHand({ cx: .7, k })],
    () => [fist({ cx: .5, k })],
  ];
  return kinds[i % kinds.length]().map(h => jitter(h, j, rnd));
}

// Mão fazendo pinça: ponta do polegar (4) e do indicador (8) a `gap` escalas de mão uma da outra.
export function pinchHand({ cx = .5, cy = .6, k = .1, side = 'Right', gap = .1, aspect = ASPECT } = {}) {
  const tpl = OPEN.map(p => [...p]);
  tpl[4] = [-.5, -1.1]; tpl[8] = [-.5 + gap, -1.1];
  return build(tpl, { cx, cy, k, side, aspect });
}

// "Botão de flor": as 5 pontas dos dedos juntas num ponto acima da palma (together) ou a mão aberta.
export function bloomHand({ cx = .5, cy = .6, k = .1, side = 'Right', together = true, aspect = ASPECT } = {}) {
  if (!together) return build(OPEN, { cx, cy, k, side, aspect });
  const tpl = OPEN.map(p => [...p]);
  [[4, -.08, -1.25], [8, -.04, -1.32], [12, 0, -1.35], [16, .04, -1.32], [20, .08, -1.27]].forEach(([i, x, y]) => { tpl[i] = [x, y]; });
  [[3, -.3, -.95], [7, -.15, -1.2], [11, 0, -1.25], [15, .12, -1.2], [19, .25, -1.1]].forEach(([i, x, y]) => { tpl[i] = [x, y]; });
  return build(tpl, { cx, cy, k, side, aspect });
}

// punho de verdade: polegar dobrado por cima dos dedos, pontas enroladas embaixo dos nós
export function realFist(o = {}) {
  const tpl = OPEN.map(p => [...p]);
  [[4, -.1, -.75], [3, -.3, -.7], [8, -.2, -.72], [12, 0, -.75], [16, .18, -.72], [20, .33, -.68], [7, -.25, -.85], [11, 0, -.9], [15, .2, -.87], [19, .38, -.8]].forEach(([i, x, y]) => { tpl[i] = [x, y]; });
  return build(tpl, o);
}
// pinça natural: polegar e indicador encostados, os outros três dedos enrolados
export function curledPinch(o = {}) {
  const tpl = OPEN.map(p => [...p]);
  [[4, -.35, -1.1], [8, -.3, -1.12], [12, -.05, -.8], [16, .15, -.78], [20, .32, -.72], [11, 0, -.95], [15, .2, -.9], [19, .38, -.82]].forEach(([i, x, y]) => { tpl[i] = [x, y]; });
  return build(tpl, o);
}
