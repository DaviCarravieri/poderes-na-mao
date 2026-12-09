// Qualidade automática: se o FPS ficar abaixo de 25 por 3 s, cai um nível.
export const LEVELS = ['alta', 'media', 'leve'];
export const AUTO = { minFps: 25, holdSec: 3 };

export function createAutoQuality(start = 'alta') {
  let level = start, low = 0;
  return {
    get level() { return level; },
    set(q) { level = q; low = 0; },
    // devolve o novo nível quando muda, senão null
    step(fps, dt) {
      if (fps >= AUTO.minFps) { low = 0; return null; }
      low += dt;
      const i = LEVELS.indexOf(level);
      if (low < AUTO.holdSec || i === LEVELS.length - 1) return null;
      low = 0; level = LEVELS[i + 1];
      return level;
    },
  };
}
