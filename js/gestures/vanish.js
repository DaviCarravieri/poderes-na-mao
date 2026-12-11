// Linha do tempo do sumiço (segundos desde o selo). Pura: o main só lê os valores.
export const VANISH = { fadeOut: [.35, .65], back: 3.65, fadeIn: [3.65, 3.95], total: 4.6, burstWin: .12 };

const ramp = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));

// amount: 0 = pessoa visível, 1 = sumida. burst: janela em que a fumaça deve explodir.
export function vanishAt(t) {
  const V = VANISH;
  const amount = t < V.back ? ramp(V.fadeOut[0], V.fadeOut[1], t) : 1 - ramp(V.fadeIn[0], V.fadeIn[1], t);
  const burst = (t >= 0 && t < V.burstWin) || (t >= V.back && t < V.back + V.burstWin);
  // bursts: quantas fumaças já deviam ter saído (0, 1 ou 2): não depende de cair um quadro na janela
  const bursts = t >= V.back ? 2 : t >= 0 ? 1 : 0;
  return { amount, burst, bursts, done: t >= V.total };
}
