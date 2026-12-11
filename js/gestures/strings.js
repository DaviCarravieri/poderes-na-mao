// Cordas: nota pelo comprimento (escala pentatônica, sempre afinada) e o toque (dedo cruzando a corda).

// Lá menor pentatônica (lá, dó, ré, mi, sol) de Lá2 (110 Hz) a Lá5 (880 Hz): 16 notas
const STEPS = [0, 3, 5, 7, 10];
export const SCALE = Array.from({ length: 16 }, (_, i) => 110 * 2 ** ((Math.floor(i / 5) * 12 + STEPS[i % 5]) / 12));

// len em alturas de vídeo. Curta (≤ .1) = mais aguda, longa (≥ .9) = mais grave, como num violão.
export function noteFor(len) {
  const t = Math.min(1, Math.max(0, (len - .1) / .8));
  return SCALE[Math.round((1 - t) * (SCALE.length - 1))];
}

// o caminho da ponta do dedo (p0 → p1) cruzou a corda (a → b)?
export function crossed(a, b, p0, p1) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, p0) * o(a, b, p1) < 0 && o(p0, p1, a) * o(p0, p1, b) < 0;
}

export function addString(list, s, max = 6) {
  const out = [...list, s];
  return out.length > max ? out.slice(out.length - max) : out;
}
