// Botão por "parar o dedo em cima": a ponta do indicador parada dentro do retângulo
// por DWELL.ms enche a bolinha e dispara uma vez. Sair (ou sumir) por mais de graceMs zera.
export const DWELL = { ms: 1000, graceMs: 150 };

export function createDwell() {
  return { since: null, lastIn: -1e9, done: false };
}

const inside = (p, r) => p && p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;

// point: {x,y} 0..1 da tela ou null; rect: {x0,y0,x1,y1} → { state, progress, fired }
export function stepDwell(s, point, rect, now) {
  if (inside(point, rect)) {
    const since = s.since ?? now;
    const progress = Math.min(1, (now - since) / DWELL.ms);
    const fired = progress >= 1 && !s.done;
    return { state: { since, lastIn: now, done: s.done || fired }, progress, fired };
  }
  if (s.since != null && now - s.lastIn <= DWELL.graceMs) {
    return { state: s, progress: Math.min(1, (s.lastIn - s.since) / DWELL.ms), fired: false };
  }
  return { state: createDwell(), progress: 0, fired: false };
}
