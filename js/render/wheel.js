// Roda de efeitos em SVG por cima do vídeo: 6 setores com nome e onda desenhada na cor do timbre.
import { WHEEL } from '../gestures/wheel.js';
import { COLORS } from '../audio/instruments.js';

const NAMES = { saw: 'SAW', bell: 'BELL', marimba: 'MARIMBA', bass: 'BASS', strings: 'STRINGS', piano: 'PIANO' };
// desenhos de onda (caminhos em -1..1)
const WAVES = {
  saw: 'M-1 .5 L-.5 -.5 L-.5 .5 L0 -.5 L0 .5 L.5 -.5 L.5 .5 L1 -.5',
  bell: 'M-1 0 Q-.8 -.9 -.6 0 T-.2 0 T.2 0 T.6 0 T1 0',
  marimba: 'M-1 0 L-.6 0 L-.5 -.6 L-.4 .4 L-.3 0 L1 0',
  bass: 'M-1 0 Q-.5 -1 0 0 T1 0',
  strings: 'M-1 0 L-.8 -.4 L-.6 .3 L-.4 -.6 L-.2 .5 L0 -.3 L.2 .6 L.4 -.4 L.6 .3 L.8 -.2 L1 0',
  piano: 'M-1 0 Q-.9 -.8 -.8 0 Q-.7 .6 -.6 0 Q-.5 -.4 -.4 0 Q-.3 .3 -.2 0 L1 0',
};
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.appendChild(e); return e; };

export function createWheelView(host, stage) {
  const svg = el('svg', { class: 'wheel', viewBox: '-1.1 -1.1 2.2 2.2', 'aria-hidden': 'true' });
  host.appendChild(svg); svg.style.display = 'none';
  const N = WHEEL.order.length, step = Math.PI * 2 / N, R0 = .42, R1 = 1;
  const pt = (a, r) => `${(Math.sin(a) * r).toFixed(3)} ${(-Math.cos(a) * r).toFixed(3)}`;
  const sectors = WHEEL.order.map((t, i) => {
    const a0 = i * step - step / 2, a1 = a0 + step, mid = i * step;
    const g = el('g', {}, svg);
    el('path', { d: `M${pt(a0, R0)} L${pt(a0, R1)} A${R1} ${R1} 0 0 1 ${pt(a1, R1)} L${pt(a1, R0)} A${R0} ${R0} 0 0 0 ${pt(a0, R0)}Z`, class: 'sec' }, g);
    const [cx, cy] = pt(mid, .72).split(' ').map(Number);
    el('path', { d: WAVES[t], transform: `translate(${cx} ${cy - .08}) scale(.13 .07)`, stroke: COLORS[t], fill: 'none', 'stroke-width': 1.6, 'vector-effect': 'non-scaling-stroke' }, g);
    const tx = el('text', { x: cx, y: cy + .13, 'text-anchor': 'middle' }, g); tx.textContent = NAMES[t];
    return g;
  });
  el('circle', { r: R0 - .02, class: 'hub' }, svg);
  const label = el('text', { y: .05, 'text-anchor': 'middle', class: 'hub-t' }, svg);

  return {
    // state = estado da roda (gestures/wheel), current = timbre atual
    update(state, current) {
      if (state.phase !== 'open') { svg.style.display = 'none'; return; }
      const c = stage.toScreen(state.center), r = stage.toScreenLen(state.scale * 2.4);
      Object.assign(svg.style, { display: 'block', left: c.x - r + 'px', top: c.y - r + 'px', width: r * 2 + 'px', height: r * 2 + 'px' });
      sectors.forEach((g, i) => g.classList.toggle('on', i === state.sector));
      const t = state.sector == null ? current : WHEEL.order[state.sector];
      label.textContent = NAMES[t]; label.setAttribute('fill', COLORS[t]);
    },
    hide() { svg.style.display = 'none'; },
  };
}
