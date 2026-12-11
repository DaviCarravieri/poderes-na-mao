// Registro de diagnóstico: os números de cada quadro, para analisar depois.
import { palmCenter, handScale, dist, isOpen } from '../gestures/geometry.js';

const r3 = v => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);

export function createFrameLog(meta = {}) {
  const frames = [];
  return {
    get length() { return frames.length; },
    add({ t, fps, quality, hands, aspect, blast = null, body = null, vanish = 0, gesture = null, sealConf = 0, mode = 'blast' }) {
      const hs = hands.map(h => ({
        side: h.handedness, score: r3(h.score), scale: r3(handScale(h, aspect)), open: isOpen(h, aspect),
        pts: h.points.map(p => [r3(p.x), r3(p.y), r3(p.z)]),
      }));
      let palmDist = null;
      if (hands.length >= 2) {
        const s = (handScale(hands[0], aspect) + handScale(hands[1], aspect)) / 2 || 1;
        palmDist = r3(dist(palmCenter(hands[0]), palmCenter(hands[1]), aspect) / s);
      }
      frames.push({
        t: r3(t), fps: r3(fps), q: quality, hands: hs, palmDist,
        mode, blast: blast && { phase: blast.phase, charge: r3(blast.charge), aim: { x: r3(blast.aim.x), y: r3(blast.aim.y), z: r3(blast.aim.z) } },
        vanish: r3(vanish), gesture, sealConf: r3(sealConf),
        shoulders: body ? body.shoulders.map(p => [r3(p.x), r3(p.y)]) : null,
      });
    },
    toJSON() { return { meta, frames }; },
  };
}
