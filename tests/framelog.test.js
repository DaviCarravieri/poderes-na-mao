import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameLog } from '../js/debug/framelog.js';
import { pair, ASPECT } from './fixtures.js';

const base = { t: 1000.123456, fps: 29.87654, quality: 'alta', aspect: ASPECT, blast: { phase: 'idle', charge: 0, aim: { x: 0, y: 0, z: -1 } }, vanish: 0, gesture: null, sealConf: 0 };

test('quadro sem mãos', () => {
  const log = createFrameLog({ ua: 'x' }); log.add({ ...base, hands: [] });
  const f = log.toJSON().frames[0];
  assert.deepEqual(f.hands, []); assert.equal(f.palmDist, null);
});
test('duas mãos juntas: distância em escalas e mãos abertas', () => {
  const log = createFrameLog({}); log.add({ ...base, hands: pair() });
  const f = log.toJSON().frames[0];
  assert.equal(f.hands.length, 2);
  assert.ok(Math.abs(f.palmDist - 1.348) < .01, 'palmDist=' + f.palmDist); // pulsos a 1,2 escalas; centros das palmas um pouco mais longe
  assert.ok(f.hands.every(h => h.open === true && h.pts.length === 21));
});
test('arredonda para 3 casas', () => {
  const log = createFrameLog({}); log.add({ ...base, hands: pair() });
  const f = log.toJSON().frames[0];
  assert.equal(f.t, 1000.123); assert.equal(f.fps, 29.877);
  assert.ok(f.hands[0].pts.flat().every(v => Math.round(v * 1000) / 1000 === v));
});
test('meta e contagem', () => {
  const log = createFrameLog({ quem: 'davi' }); log.add({ ...base, hands: [] }); log.add({ ...base, hands: [] });
  const j = log.toJSON();
  assert.equal(j.meta.quem, 'davi'); assert.equal(j.frames.length, 2); assert.equal(log.length, 2);
});
test('guarda os ombros quando o corpo aparece', () => {
  const log = createFrameLog({});
  log.add({ ...base, hands: [], body: { shoulders: [{ x: .41234, y: .5 }, { x: .3, y: .49 }] } });
  log.add({ ...base, hands: [] });
  const [a, b] = log.toJSON().frames;
  assert.deepEqual(a.shoulders, [[.412, .5], [.3, .49]]);
  assert.equal(b.shoulders, null);
});
test('quadro de outro modelo (sem blast) também grava', () => {
  const log = createFrameLog({});
  log.add({ ...base, blast: null, hands: [], mode: 'cordas' });
  const f = log.toJSON().frames[0];
  assert.equal(f.blast, null); assert.equal(f.mode, 'cordas');
});
