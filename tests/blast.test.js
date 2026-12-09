import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlast, stepBlast, forceFire } from '../js/gestures/blast.js';
import { openHand, pair, run } from './fixtures.js';

const charged = () => run(stepBlast, createBlast(), () => pair(), 1.7);

test('carrega_com_duas_maos_juntas', () => {
  assert.equal(charged().state.phase, 'charged');
});

test('carregando_no_meio_do_caminho', () => {
  const { state } = run(stepBlast, createBlast(), () => pair(), .5);
  assert.equal(state.phase, 'charging');
  assert.ok(state.charge > .2 && state.charge < .5);
});

test('aceno_nao_carrega', () => {
  const { state } = run(stepBlast, createBlast(), t => [openHand({ cx: .5 + .1 * Math.sin(t * 8) })], 3);
  assert.equal(state.charge, 0);
  assert.equal(state.phase, 'idle');
});

test('maos_separadas_nao_carregam', () => {
  const far = () => [openHand({ cx: .3, side: 'Left' }), openHand({ cx: .7, side: 'Right' })];
  assert.equal(run(stepBlast, createBlast(), far, 2).state.charge, 0);
});

test('soltar_dispara', () => {
  const c = charged();
  const { state } = run(stepBlast, c.state, t => pair({ k: .1 * (1 + Math.min(.3, (t - c.t) / .3 * .3)) }), .4, c.t);
  assert.equal(state.phase, 'firing');
  assert.equal(state.charge, 0);
});

test('parado_carregado_nao_dispara', () => {
  const c = charged();
  assert.equal(run(stepBlast, c.state, () => pair(), 1, c.t).state.phase, 'charged');
});

const firing = () => {
  const c = charged();
  return run(stepBlast, c.state, t => pair({ k: .1 * (1 + Math.min(.3, (t - c.t) / .3 * .3)) }), .4, c.t);
};

test('raio_continua_com_oclusao', () => {
  const f = firing();
  assert.equal(run(stepBlast, f.state, () => [], .2, f.t).state.phase, 'firing');
  assert.equal(run(stepBlast, f.state, () => [], .4, f.t).state.phase, 'idle');
});

test('raio_continua_com_uma_mao', () => {
  const f = firing();
  assert.equal(run(stepBlast, f.state, () => [openHand({ cy: .6 })], 1, f.t).state.phase, 'firing');
});

test('abaixar_para', () => {
  const f = firing();
  assert.equal(run(stepBlast, f.state, () => pair({ cy: 1.05 }), .2, f.t).state.phase, 'idle');
});

test('mira_segue_maos', () => {
  const f = firing();
  const { state } = run(stepBlast, f.state, () => pair({ rotY: -1.2 }), 20 / 30, f.t);
  assert.equal(state.phase, 'firing');
  assert.ok(state.aim.x > .5, 'aim.x=' + state.aim.x);
});

test('origem_entre_as_palmas', () => {
  const f = firing();
  const { state } = run(stepBlast, f.state, () => pair({ cx: .4, cy: .6 }), .1, f.t);
  assert.ok(Math.abs(state.origin.x - .4) < .01);
});

test('forceFire_exige_carga_minima', () => {
  assert.equal(forceFire(createBlast()).phase, 'idle');
  const { state } = run(stepBlast, createBlast(), () => pair(), .6);
  assert.equal(forceFire(state).phase, 'firing');
});

test('empurrão dispara mesmo se uma mão some por um quadro', () => {
  const c = charged();
  const { state } = run(stepBlast, c.state, t => {
    const f = Math.round((t - c.t) * 30);
    const hs = pair({ k: .1 * (1 + Math.min(.3, (t - c.t) / .3 * .3)) });
    return f === 4 ? [hs[1]] : hs;
  }, .4, c.t);
  assert.equal(state.phase, 'firing');
});

test('mão some por pouco tempo: carga não cai', () => {
  const c = charged();
  const { state } = run(stepBlast, c.state, () => [openHand()], .2, c.t);
  assert.equal(state.charge, 1);
});

test('mão some por muito tempo: carga cai', () => {
  const c = charged();
  assert.ok(run(stepBlast, c.state, () => [openHand()], .8, c.t).state.charge < 1);
});
