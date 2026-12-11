import test from 'node:test';
import assert from 'node:assert/strict';
import { vanishAt, VANISH } from '../js/gestures/vanish.js';

test('fumaça no início', () => assert.equal(vanishAt(0).burst, true));
test('ainda visível antes da fumaça cobrir', () => assert.equal(vanishAt(.3).amount, 0));
test('sumido no meio', () => assert.equal(vanishAt(1).amount, 1));
test('some aos poucos', () => { const a = vanishAt(.5).amount; assert.ok(a > 0 && a < 1); });
test('fumaça de volta ao reaparecer', () => assert.equal(vanishAt(3.7).burst, true));
test('sem fumaça no meio do sumiço', () => assert.equal(vanishAt(2).burst, false));
test('reaparece no fim', () => assert.equal(vanishAt(5).amount, 0));
test('termina em 4,6 s', () => { assert.equal(vanishAt(4.5).done, false); assert.equal(vanishAt(4.7).done, true); assert.equal(VANISH.total, 4.6); });
test('conta_as_fumacas_mesmo_com_fps_baixo', () => {
  // a 5 FPS o primeiro quadro pode cair depois da janela curta: a contagem não perde a fumaça
  assert.equal(vanishAt(.2).bursts, 1);
  assert.equal(vanishAt(3.9).bursts, 2);
});
