import test from 'node:test';
import assert from 'node:assert/strict';
import { RECTS, hueFor, rectFrom, addRect, stepRects } from '../js/gestures/rects.js';
import { ASPECT } from './fixtures.js';

const R = (o = {}) => ({ id: 1, x0: .4, y0: .4, x1: .6, y1: .6, vx: 0, vy: 0, ...o });

test('tom_sobe_com_a_area', () => {
  assert.equal(hueFor(.005), 0);
  assert.ok(hueFor(.1) > hueFor(.03));
  assert.equal(hueFor(.8), 1);
});

test('retangulo_pelas_duas_pincas_em_qualquer_ordem', () => {
  const r = rectFrom({ x: .7, y: .3 }, { x: .4, y: .6 }, ASPECT);
  assert.deepEqual([r.x0, r.y0, r.x1, r.y1], [.4, .3, .7, .6]);
});

test('pequeno_demais_nao_cria', () => {
  assert.equal(rectFrom({ x: .5, y: .5 }, { x: .51, y: .7 }, ASPECT), null);
  assert.ok(RECTS.minSize > 0);
});

test('quinto_quadrado_apaga_o_mais_antigo', () => {
  let l = [];
  for (let i = 0; i < 5; i++) l = addRect(l, R({ id: i }));
  assert.deepEqual(l.map(r => r.id), [1, 2, 3, 4]);
});

test('dedo_entrando_empurra', () => {
  const [r] = stepRects([R()], [{ p: { x: .5, y: .5 }, v: { x: 1, y: 0 } }], 1 / 30, ASPECT);
  assert.ok(r.vx > .5, JSON.stringify(r));
  assert.ok(r.x0 > .4);
});

test('dedo_parado_nao_empurra', () => {
  const [r] = stepRects([R()], [{ p: { x: .5, y: .5 }, v: { x: 0, y: 0 } }], 1 / 30, ASPECT);
  assert.equal(r.vx, 0); assert.equal(r.x0, .4);
});

test('perde_velocidade', () => {
  let l = [R({ vx: .3 })]; // devagar: não chega na borda em 1 s
  for (let i = 0; i < 30; i++) l = stepRects(l, [], 1 / 30, ASPECT);
  assert.ok(l[0].vx < .15 && l[0].vx > 0, String(l[0].vx));
});

test('quica_na_borda', () => {
  let l = [R({ x0: .78, x1: .98, vx: 2 })];
  for (let i = 0; i < 5; i++) l = stepRects(l, [], 1 / 30, ASPECT);
  assert.ok(l[0].vx < 0, 'virou para a esquerda');
  assert.ok(l[0].x1 <= 1 + 1e-9, 'não sai da tela');
});
