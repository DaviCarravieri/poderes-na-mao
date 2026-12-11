// Botão "Limpar tudo": clique/toque apaga, e a ponta do indicador parada em cima
// por 1 s também (uma bolinha enche em volta do botão).
import { createDwell, stepDwell } from '../gestures/dwell.js';

export function createWipe(btn, stage) {
  let dwell = createDwell(), onClear = null;
  btn.onclick = () => onClear?.();
  const set = p => btn.style.setProperty('--p', p.toFixed(3));
  return {
    show(fn) { onClear = fn; btn.hidden = false; dwell = createDwell(); set(0); },
    hide() { onClear = null; btn.hidden = true; set(0); },
    // hands: mãos do quadro; a ponta do indicador mais perto do botão é a que vale
    update(hands, now) {
      if (btn.hidden) return;
      const b = btn.getBoundingClientRect(), c = stage.canvasRect();
      const rect = { x0: b.left - c.left, y0: b.top - c.top, x1: b.right - c.left, y1: b.bottom - c.top };
      const tips = hands.map(h => stage.toScreen(h.points[8]));
      const mid = { x: (rect.x0 + rect.x1) / 2, y: (rect.y0 + rect.y1) / 2 };
      const tip = tips.sort((a, q) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(q.x - mid.x, q.y - mid.y))[0] || null;
      const r = stepDwell(dwell, tip, rect, now);
      dwell = r.state; set(r.progress);
      btn.classList.toggle('hot', r.progress > 0);
      if (r.fired) { onClear?.(); btn.classList.add('done'); setTimeout(() => btn.classList.remove('done'), 400); }
    },
  };
}
