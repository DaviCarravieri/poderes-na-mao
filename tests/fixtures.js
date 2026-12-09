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
