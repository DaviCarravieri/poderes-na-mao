// Roda de efeitos em SVG por cima do vídeo: 6 bolhas de vidro em hexágono em volta da mão,
// cada uma com a cor e um ícone do timbre; a escolhida cresce e uma linha liga o centro a ela.
// Antes de abrir, uma bolinha enche na ponta dos dedos (segurar 1 s).
import { WHEEL } from '../gestures/wheel.js';
import { COLORS, LABELS } from '../audio/instruments.js';

// ícones próprios, desenhados em -1..1
const ICONS = {
  eletro: 'M.15 -1 L-.55 .1 L-.05 .1 L-.2 1 L.55 -.15 L.05 -.15 Z',                       // raio
  berimbau: 'M-.6 .9 Q-1 -.2 .5 -.95 M-.6 .9 L.5 -.95 M-.35 .45 m-.28 0 a.28 .28 0 1 0 .56 0 a.28 .28 0 1 0 -.56 0', // arco, corda e cabaça
  piano: 'M-.9 -.7 H.9 V.7 H-.9 Z M-.45 -.7 V.7 M0 -.7 V.7 M.45 -.7 V.7 M-.6 -.7 V.1 M-.2 -.7 V.1 M.3 -.7 V.1', // teclas
  kalimba: 'M-.75 .8 V-.3 M-.37 .8 V-.7 M0 .8 V-.95 M.37 .8 V-.7 M.75 .8 V-.3 M-.95 .8 H.95',  // lâminas
  violao: 'M-.2 .55 m-.42 0 a.42 .42 0 1 0 .84 0 a.42 .42 0 1 0 -.84 0 M.05 .3 L.9 -.9 M.7 -.95 L.95 -.7', // corpo e braço
  pad: 'M-1 .2 Q-.75 -.6 -.5 .2 T0 .2 T.5 .2 T1 .2 M-1 .55 H1',                         // onda longa
};
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.appendChild(e); return e; };

export function createWheelView(host, stage) {
  const svg = el('svg', { class: 'wheel', viewBox: '-1.2 -1.2 2.4 2.4', 'aria-hidden': 'true' });
  host.appendChild(svg); svg.style.display = 'none';
  const N = WHEEL.order.length, step = Math.PI * 2 / N, R = .78, B = .25;
  el('circle', { r: R, class: 'orbit' }, svg);
  const ray = el('line', { x1: 0, y1: 0, x2: 0, y2: 0, class: 'ray' }, svg);
  const bubbles = WHEEL.order.map((t, i) => {
    const a = i * step, x = Math.sin(a) * R, y = -Math.cos(a) * R, c = COLORS[t];
    const g = el('g', { class: 'bub', transform: `translate(${x.toFixed(3)} ${y.toFixed(3)})`, style: `--c:${c}` }, svg);
    const inner = el('g', {}, g);
    el('circle', { r: B, class: 'glass' }, inner);
    el('ellipse', { cx: -.07, cy: -.11, rx: .12, ry: .06, class: 'shine' }, inner);
    el('path', { d: ICONS[t], transform: 'scale(.12)', class: 'ico' }, inner);
    const tx = el('text', { y: B + .14, 'text-anchor': 'middle' }, inner); tx.textContent = LABELS[t];
    return { g, inner, x, y };
  });
  el('circle', { r: .13, class: 'hub' }, svg);
  const hubDot = el('circle', { r: .06, class: 'hub-dot' }, svg);

  // bolinha de carga (div com anel cônico)
  const ball = document.createElement('div'); ball.className = 'charge-ball'; ball.hidden = true; host.appendChild(ball);

  return {
    // state = estado da roda (gestures/wheel), current = timbre atual
    update(state, current) {
      if (state.phase === 'charging' || state.phase === 'ready') {
        const tip = stage.toScreen({ x: state.at.x, y: state.at.y - state.scale * 1.35 });
        ball.hidden = false; ball.style.left = tip.x + 'px'; ball.style.top = tip.y + 'px';
        ball.style.setProperty('--p', state.progress.toFixed(3));
        ball.style.setProperty('--c', COLORS[current]);
        ball.classList.toggle('ready', state.phase === 'ready');
      } else ball.hidden = true;

      if (state.phase !== 'open') { svg.style.display = 'none'; return; }
      const c = stage.toScreen(state.center), r = stage.toScreenLen(state.scale * 2.6);
      Object.assign(svg.style, { display: 'block', left: c.x - r + 'px', top: c.y - r + 'px', width: r * 2 + 'px', height: r * 2 + 'px' });
      bubbles.forEach((b, i) => { const on = i === state.sector; b.g.classList.toggle('on', on); b.inner.setAttribute('transform', on ? 'scale(1.28)' : ''); });
      const s = state.sector == null ? null : bubbles[state.sector];
      ray.setAttribute('x2', s ? (s.x * .68).toFixed(3) : 0); ray.setAttribute('y2', s ? (s.y * .68).toFixed(3) : 0);
      const t = s ? WHEEL.order[state.sector] : current;
      ray.style.stroke = hubDot.style.fill = COLORS[t];
    },
    hide() { svg.style.display = 'none'; ball.hidden = true; },
  };
}
