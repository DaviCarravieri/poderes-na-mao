import test from 'node:test';
import assert from 'node:assert/strict';
import { SCALE, noteFor, crossed, addString } from '../js/gestures/strings.js';

test('escala_tem_16_notas_de_la2_a_la5', () => {
  assert.equal(SCALE.length, 16);
  assert.ok(Math.abs(SCALE[0] - 110) < .01 && Math.abs(SCALE[15] - 880) < .01);
});

test('corda_curta_aguda_longa_grave', () => {
  assert.equal(noteFor(.1), SCALE[15]);
  assert.equal(noteFor(.05), SCALE[15]);
  assert.equal(noteFor(.9), SCALE[0]);
  assert.equal(noteFor(1.4), SCALE[0]);
});

test('nota_sempre_na_escala', () => {
  for (let l = 0; l <= 1.2; l += .013) assert.ok(SCALE.includes(noteFor(l)), String(l));
});

test('cruzar_toca', () => {
  assert.equal(crossed({ x: .2, y: .5 }, { x: .8, y: .5 }, { x: .5, y: .45 }, { x: .5, y: .55 }), true);
});

test('passar_ao_lado_nao_toca', () => {
  assert.equal(crossed({ x: .2, y: .5 }, { x: .8, y: .5 }, { x: .9, y: .45 }, { x: .9, y: .55 }), false);
  assert.equal(crossed({ x: .2, y: .5 }, { x: .8, y: .5 }, { x: .5, y: .3 }, { x: .5, y: .4 }), false);
});

test('setima_corda_apaga_a_mais_antiga', () => {
  let l = [];
  for (let i = 0; i < 7; i++) l = addString(l, { id: i });
  assert.equal(l.length, 6);
  assert.deepEqual(l.map(s => s.id), [1, 2, 3, 4, 5, 6]);
});
