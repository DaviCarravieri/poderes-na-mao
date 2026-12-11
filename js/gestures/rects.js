// Quadrado: retângulo entre duas pinças; solto, ele anda, perde velocidade, quica nas bordas
// e é empurrado por pontas de dedo que entram nele em movimento. Coordenadas do vídeo (0..1).
export const RECTS = {
  max: 4,          // o 5º apaga o mais antigo
  damping: 1.5,    // velocidade cai e^(-1,5·t)
  pushGain: 1,     // quanto da velocidade do dedo passa para o quadrado
  minPush: .1,     // dedo mais lento que isso (telas/s) não empurra
  maxSpeed: 3,
  minSize: .06,    // lado mínimo, em alturas de vídeo
};

// área .01 → tom 0, área .5 → tom 1 (a cor muda conforme o quadrado cresce)
export function hueFor(area) {
  return Math.min(1, Math.max(0, (area - .01) / (.5 - .01)));
}

export function rectFrom(a, b, aspect) {
  const r = { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
  if ((r.x1 - r.x0) * aspect < RECTS.minSize || r.y1 - r.y0 < RECTS.minSize) return null;
  return r;
}

export function addRect(list, r, max = RECTS.max) {
  const out = [...list, r];
  return out.length > max ? out.slice(out.length - max) : out;
}

const inside = (r, p) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;

// tips: [{ p: {x,y}, v: {x,y} }] com v em telas por segundo
export function stepRects(list, tips, dt, aspect) {
  const k = Math.exp(-RECTS.damping * dt);
  return list.map(r0 => {
    let { vx, vy } = r0;
    for (const t of tips) {
      if (!inside(r0, t.p) || Math.hypot(t.v.x * aspect, t.v.y) < RECTS.minPush) continue;
      vx += t.v.x * RECTS.pushGain; vy += t.v.y * RECTS.pushGain;
    }
    const sp = Math.hypot(vx, vy);
    if (sp > RECTS.maxSpeed) { vx *= RECTS.maxSpeed / sp; vy *= RECTS.maxSpeed / sp; }
    const w = r0.x1 - r0.x0, h = r0.y1 - r0.y0;
    let x0 = r0.x0 + vx * dt, y0 = r0.y0 + vy * dt;
    if (x0 < 0) { x0 = 0; vx = Math.abs(vx); } else if (x0 + w > 1) { x0 = 1 - w; vx = -Math.abs(vx); }
    if (y0 < 0) { y0 = 0; vy = Math.abs(vy); } else if (y0 + h > 1) { y0 = 1 - h; vy = -Math.abs(vy); }
    return { ...r0, x0, y0, x1: x0 + w, y1: y0 + h, vx: vx * k, vy: vy * k };
  });
}
