import test from 'node:test';
import assert from 'node:assert/strict';
import { features, createModel, addSample, predict, toJSON, fromJSON, SEAL } from '../js/gestures/seal.js';
import { sealHands, otherHands, openHand, rng, ASPECT } from './fixtures.js';

function trained(n = 25) {
  const m = createModel(), r = rng(3);
  for (let i = 0; i < n; i++) {
    addSample(m, sealHands({ rnd: r, cx: .45 + .1 * r() }), ASPECT, 'seal');
    addSample(m, otherHands({ i, rnd: r }), ASPECT, 'other');
  }
  return m;
}

test('features sem mão é null', () => assert.equal(features([], ASPECT), null));
test('features com uma mão tem 85 valores e termina em 0', () => {
  const f = features([openHand()], ASPECT);
  assert.equal(f.length, 85); assert.equal(f[84], 0);
});
test('features com duas mãos termina em 1', () => assert.equal(features(sealHands(), ASPECT)[84], 1));
test('features não depende da posição na tela', () => {
  const a = features(sealHands({ cx: .3, j: 0 }), ASPECT), b = features(sealHands({ cx: .7, j: 0 }), ASPECT);
  assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-6));
});
test('reconhece o selo', () => {
  const p = predict(trained(), sealHands({ rnd: rng(99), cx: .52 }), ASPECT);
  assert.equal(p.label, 'seal'); assert.ok(p.confidence >= .8);
});
test('não confunde mãos abertas com o selo', () => {
  const p = predict(trained(), otherHands({ i: 2, rnd: rng(42) }), ASPECT);
  assert.equal(p.label, 'other');
});
test('poucas amostras: confiança zero', () => {
  const p = predict(trained(5), sealHands(), ASPECT);
  assert.equal(p.confidence, 0); assert.equal(SEAL.minPerClass, 20);
});
test('sem mão: other com confiança zero', () => assert.deepEqual(predict(trained(), [], ASPECT), { label: 'other', confidence: 0 }));
test('JSON ida e volta mantém a previsão', () => {
  const m = trained(), h = sealHands({ rnd: rng(5) });
  assert.deepEqual(predict(fromJSON(JSON.parse(JSON.stringify(toJSON(m)))), h, ASPECT), predict(m, h, ASPECT));
});
