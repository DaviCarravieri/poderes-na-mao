import test from 'node:test';
import assert from 'node:assert/strict';
import { DWELL, createDwell, stepDwell } from '../js/gestures/dwell.js';

const R = { x0: .85, y0: .05, x1: .97, y1: .11 }; // botão em coordenadas 0..1 da tela
const IN = { x: .9, y: .08 }, OUT = { x: .5, y: .5 };
function drive(pts, s = createDwell()) {
  let fired = 0, progress = 0;
  pts.forEach((p, i) => { const r = stepDwell(s, p, R, i * 33); s = r.state; progress = r.progress; if (r.fired) fired++; });
  return { s, fired, progress };
}
const n = ms => Math.ceil(ms / 33) + 1;

test('dedo_parado_1s_em_cima_apaga', () => {
  assert.equal(drive(Array(n(DWELL.ms)).fill(IN)).fired, 1);
});

test('meio_segundo_enche_metade', () => {
  const { progress, fired } = drive(Array(16).fill(IN));
  assert.equal(fired, 0);
  assert.ok(Math.abs(progress - .5) < .06, String(progress));
});

test('passar_rapido_por_cima_nao_apaga', () => {
  const pts = [...Array(10).fill(IN), ...Array(5).fill(OUT), ...Array(10).fill(IN), null, null];
  assert.equal(drive(pts).fired, 0);
});

test('continuar_em_cima_nao_apaga_duas_vezes', () => {
  assert.equal(drive(Array(n(DWELL.ms * 3)).fill(IN)).fired, 1);
});

test('sem_dedo_zera', () => {
  const { progress } = drive([...Array(20).fill(IN), ...Array(6).fill(null)]); // o rastreio pode piscar 1-2 quadros; ~200 ms sem dedo zera
  assert.equal(progress, 0);
});
