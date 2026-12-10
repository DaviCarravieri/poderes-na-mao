// Funções puras sobre uma mão rastreada.
// Hand = { points: [{x,y,z}] x21 (já espelhados, 0..1), handedness: 'Left'|'Right', score }
// Distâncias em "unidades de altura": x é multiplicado pela proporção da tela.

const PALM = [0, 5, 9, 13, 17];
const FINGERS = [[8, 6], [12, 10], [16, 14], [20, 18]]; // [ponta, junta do meio]

export function dist(a, b, aspect) {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

export function palmCenter(hand) {
  let x = 0, y = 0;
  for (const i of PALM) { x += hand.points[i].x; y += hand.points[i].y; }
  return { x: x / PALM.length, y: y / PALM.length };
}

export function handScale(hand, aspect) {
  return dist(hand.points[0], hand.points[9], aspect);
}

export function isOpen(hand, aspect = 1) {
  const p = hand.points, w = p[0];
  // x e z do MediaPipe estão em unidades de largura: corrige pela proporção da tela,
  // senão uma mão de lado (dedos na horizontal) parece fechada
  const d = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y, (a.z - b.z) * aspect);
  let n = 0;
  for (const [tip, pip] of FINGERS) if (d(p[tip], w) > d(p[pip], w)) n++;
  return n >= 3;
}

// Vetor normal da palma (unitário), sempre virado para a câmera (z negativo no MediaPipe).
// Não usa o rótulo esquerda/direita: o MediaPipe troca esse rótulo com frequência
// quando as mãos se encostam, e a palma nunca fica de costas durante o disparo.
export function palmNormal(hand, aspect) {
  const p = hand.points, o = p[0];
  const a = { x: (p[5].x - o.x) * aspect, y: p[5].y - o.y, z: p[5].z - o.z };
  const b = { x: (p[17].x - o.x) * aspect, y: p[17].y - o.y, z: p[17].z - o.z };
  const n = { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
  if (n.z > 0) { n.x = -n.x; n.y = -n.y; n.z = -n.z; }
  const m = Math.hypot(n.x, n.y, n.z) || 1;
  return { x: n.x / m, y: n.y / m, z: n.z / m };
}

// O modelo às vezes devolve a mesma mão duas vezes: palmas quase no mesmo lugar.
export function dedupe(hands, aspect) {
  if (hands.length < 2) return hands;
  const [a, b] = hands;
  const s = (handScale(a, aspect) + handScale(b, aspect)) / 2;
  return dist(palmCenter(a), palmCenter(b), aspect) < s * .5 ? [a] : hands;
}
