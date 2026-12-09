import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutoQuality } from '../js/ui/quality.js';

const feed = (q, fps, sec) => { let out = null; for (let i = 0; i < sec * 30; i++) out = q.step(fps, 1 / 30) ?? out; return out; };

test('FPS baixo por 3 s baixa um nível', () => {
  const q = createAutoQuality('alta');
  assert.equal(feed(q, 15, 2.5), null);
  assert.equal(feed(q, 15, .6), 'media');
});
test('continua baixo: cai para leve', () => {
  const q = createAutoQuality('alta'); feed(q, 15, 3.1);
  assert.equal(feed(q, 15, 3.1), 'leve');
});
test('leve é o piso', () => {
  const q = createAutoQuality('leve'); assert.equal(feed(q, 10, 10), null);
});
test('FPS bom não mexe', () => assert.equal(feed(createAutoQuality('alta'), 40, 10), null));
test('uma queda curta não conta', () => {
  const q = createAutoQuality('alta'); feed(q, 15, 2); assert.equal(feed(q, 40, .5), null); assert.equal(feed(q, 15, 2), null);
});
test('escolha manual reinicia a contagem', () => {
  const q = createAutoQuality('alta'); feed(q, 15, 2.5); q.set('alta'); assert.equal(feed(q, 15, 1), null);
});
