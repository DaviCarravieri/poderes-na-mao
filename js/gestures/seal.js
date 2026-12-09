// Classificador do "Selo da fumaça": k vizinhos mais próximos sobre os pontos das mãos.
// Treinado no navegador com amostras do próprio usuário. Puro: sem DOM.
import { handScale } from './geometry.js';

export const SEAL = { k: 5, minPerClass: 20, size: 85, fireConfidence: .8, holdMs: 400 };

// Vetor de 85 números: mãos ordenadas por x, pontos relativos ao pulso da 1ª mão,
// divididos pela escala dela; 2ª mão ausente vira zeros; último valor = tem duas mãos.
export function features(hands, aspect) {
  if (!hands.length) return null;
  const hs = [...hands].slice(0, 2).sort((a, b) => a.points[0].x - b.points[0].x);
  const o = hs[0].points[0], s = handScale(hs[0], aspect) || 1;
  const v = new Array(SEAL.size).fill(0);
  hs.forEach((h, j) => h.points.forEach((p, i) => {
    v[j * 42 + i * 2] = (p.x - o.x) * aspect / s;
    v[j * 42 + i * 2 + 1] = (p.y - o.y) / s;
  }));
  v[84] = hs.length === 2 ? 1 : 0;
  return v;
}

export function createModel() { return { samples: [] }; }

export function addSample(model, hands, aspect, label) {
  const v = features(hands, aspect);
  if (v) model.samples.push({ v, label });
  return model;
}

export const counts = model => model.samples.reduce((c, s) => (c[s.label] = (c[s.label] || 0) + 1, c), { seal: 0, other: 0 });

export function predict(model, hands, aspect, k = SEAL.k) {
  const v = features(hands, aspect), c = counts(model);
  if (!v || c.seal < SEAL.minPerClass || c.other < SEAL.minPerClass) return { label: 'other', confidence: 0 };
  const near = model.samples
    .map(s => { let d = 0; for (let i = 0; i < v.length; i++) d += (s.v[i] - v[i]) ** 2; return { d, label: s.label }; })
    .sort((a, b) => a.d - b.d).slice(0, k);
  const votes = near.filter(n => n.label === 'seal').length;
  return votes * 2 > k ? { label: 'seal', confidence: votes / k } : { label: 'other', confidence: (k - votes) / k };
}

const round = x => Math.round(x * 1000) / 1000;
export function toJSON(model) { return { version: 1, samples: model.samples.map(s => ({ label: s.label, v: s.v.map(round) })) }; }
export function fromJSON(json) {
  const samples = (json?.samples || []).filter(s => Array.isArray(s.v) && s.v.length === SEAL.size && (s.label === 'seal' || s.label === 'other'));
  return { samples: samples.map(s => ({ label: s.label, v: s.v.map(Number) })) };
}
