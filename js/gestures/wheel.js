// Roda de efeitos: junte as 5 pontas dos dedos e segure 1 s (a bolinha enche); depois abra a mesma mão.
// A palma longe do centro aponta o setor, como uma seta; juntar os dedos de novo escolhe e fecha.
import { dist, palmCenter, handScale, isOpen } from './geometry.js';

export const WHEEL = {
  together: .45,  // pontas a menos de 0,45 × escala do centro delas = dedos juntos
  reach: .4,      // …e esse centro longe da palma (≥ 0,4 × escala): dedos esticados para a frente, não um punho
  dead: .6,       // palma a menos de 0,6 × escala do centro = não escolhe nada
  holdMs: 1000,   // dedos juntos parados por 1 s enchem a bolinha
  graceMs: 150,   // o rastreio pisca: até isso sem "dedos juntos" não zera a carga
  readyMs: 1500,  // bolinha cheia → abrir a mesma mão em até 1,5 s
  near: 2,        // "a mesma mão" = palma a menos de 2 × escala de onde carregou
  minOpenMs: 250, // aberta há pelo menos isso antes de aceitar fechar
  lostMs: 1000,   // sem mão por 1 s com a roda aberta: fecha sem escolher
  far: 4,         // mão a mais de 4 × escala do centro…
  farMs: 800,     // …por 0,8 s: a pessoa foi fazer outra coisa, fecha sem escolher
  order: ['eletro', 'berimbau', 'piano', 'kalimba', 'violao', 'pad'], // sentido horário a partir do topo
};

const TIPS = [4, 8, 12, 16, 20];

export function fingersTogether(hand, aspect) {
  const p = TIPS.map(i => hand.points[i]);
  const c = { x: p.reduce((a, q) => a + q.x, 0) / 5, y: p.reduce((a, q) => a + q.y, 0) / 5 };
  const sc = handScale(hand, aspect), lim = WHEEL.together * sc;
  // punho e pinça com os outros dedos enrolados também juntam as pontas, mas perto da palma
  return dist(c, palmCenter(hand), aspect) >= WHEEL.reach * sc && p.every(q => dist(q, c, aspect) < lim);
}

export function createWheel() {
  return { phase: 'closed', progress: 0, at: null, startAt: 0, center: null, scale: .1, sector: null, lastTogether: -1e9, openedAt: 0, seenAt: 0, latch: false };
}

// → { state, closed: boolean, chosen: timbre | null }
export function stepWheel(state, hands, aspect, now) {
  let s = state;
  if (s.phase !== 'open') {
    const t = hands.find(h => fingersTogether(h, aspect));
    // acabou de fechar com os dedos juntos: só arma de novo depois de separar (senão abrir a mão reabre a roda)
    if (s.latch) return { state: t ? s : { ...s, latch: false }, closed: false, chosen: null };
    const none = { state: s, closed: false, chosen: null };
    if (t) {
      const p = palmCenter(t), sc = handScale(t, aspect);
      const same = s.at && dist(p, s.at, aspect) < WHEEL.near * sc;
      if (s.phase === 'ready' && same) return { ...none, state: { ...s, at: p, lastTogether: now } };
      if (s.phase === 'charging' && same) {
        const progress = Math.min(1, (now - s.startAt) / WHEEL.holdMs);
        return { ...none, state: { ...s, phase: progress >= 1 ? 'ready' : 'charging', progress, at: p, scale: sc, lastTogether: now } };
      }
      return { ...none, state: { ...s, phase: 'charging', progress: 0, at: p, scale: sc, startAt: now, lastTogether: now } };
    }
    if (s.phase === 'charging') {
      if (now - s.lastTogether > WHEEL.graceMs) return { ...none, state: { ...createWheel() } };
      return none;
    }
    if (s.phase === 'ready') {
      if (now - s.lastTogether > WHEEL.readyMs) return { ...none, state: { ...createWheel() } };
      // só a mesma mão (perto de onde carregou) abre a roda
      const o = hands.find(h => isOpen(h, aspect) && dist(palmCenter(h), s.at, aspect) < WHEEL.near * handScale(h, aspect));
      if (o) return { ...none, state: { ...s, phase: 'open', progress: 0, center: palmCenter(o), scale: handScale(o, aspect), sector: null, openedAt: now, seenAt: now, nearAt: now } };
    }
    return none;
  }

  // aberta: a mão mais perto do centro manda
  if (!hands.length) {
    if (now - s.seenAt > WHEEL.lostMs) return { state: { ...createWheel() }, closed: true, chosen: null };
    return { state: s, closed: false, chosen: null };
  }
  const h = hands.reduce((b, x) => (dist(palmCenter(x), s.center, aspect) < dist(palmCenter(b), s.center, aspect) ? x : b));
  if (now - s.openedAt >= WHEEL.minOpenMs && fingersTogether(h, aspect)) {
    return { state: { ...createWheel(), latch: true }, closed: true, chosen: s.sector == null ? null : WHEEL.order[s.sector] };
  }
  const p = palmCenter(h), dx = (p.x - s.center.x) * aspect, dy = p.y - s.center.y;
  if (Math.hypot(dx, dy) > WHEEL.far * s.scale) {
    if (now - s.nearAt > WHEEL.farMs) return { state: createWheel(), closed: true, chosen: null };
    return { state: { ...s, seenAt: now }, closed: false, chosen: null };
  }
  s = { ...s, nearAt: now };
  let sector = null;
  if (Math.hypot(dx, dy) > WHEEL.dead * s.scale) {
    const ang = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2); // 0 = para cima, sentido horário
    sector = Math.round(ang / (Math.PI * 2 / 6)) % 6;
  }
  return { state: { ...s, sector, seenAt: now }, closed: false, chosen: null };
}
