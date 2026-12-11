import test from 'node:test';
import assert from 'node:assert/strict';
import { WHEEL, fingersTogether, createWheel, stepWheel } from '../js/gestures/wheel.js';
import { bloomHand, fist, openHand, realFist, curledPinch, ASPECT } from './fixtures.js';

// frames: [{ at: ms, hands }] → último estado e o que foi escolhido
function drive(frames, state = createWheel()) {
  const chosen = [];
  for (const f of frames) { const r = stepWheel(state, f.hands, ASPECT, f.at); state = r.state; if (r.closed) chosen.push(r.chosen ?? 'nada'); }
  return { state, chosen };
}
const seq = (from, n, step, f) => Array.from({ length: n }, (_, i) => ({ at: from + i * step, hands: f(i) }));
const abrir = (t0 = 0) => [...seq(t0, 5, 33, () => [bloomHand()]), ...seq(t0 + 165, 5, 33, () => [bloomHand({ together: false })])];

test('cinco_dedos_juntos', () => {
  assert.equal(fingersTogether(bloomHand(), ASPECT), true);
  assert.equal(fingersTogether(openHand(), ASPECT), false);
});

test('punho_nao_conta_como_dedos_juntos', () => {
  assert.equal(fingersTogether(fist(), ASPECT), false);
});

test('juntar_e_abrir_abre_a_roda', () => {
  const { state } = drive(abrir());
  assert.equal(state.phase, 'open');
  assert.ok(Math.abs(state.center.x - .5) < .05);
});

test('abrir_devagar_demais_nao_abre', () => {
  const { state } = drive([...seq(0, 5, 33, () => [bloomHand()]), ...seq(165 + WHEEL.openMs, 5, 33, () => [bloomHand({ together: false })])]);
  assert.notEqual(state.phase, 'open');
});

test('palma_para_cima_escolhe_saw', () => {
  const { state } = drive([...abrir(), ...seq(400, 6, 33, () => [bloomHand({ together: false, cy: .5 })])]);
  assert.equal(WHEEL.order[state.sector], 'saw');
});

test('palma_para_baixo_a_direita_escolhe_marimba', () => {
  const { state } = drive([...abrir(), ...seq(400, 6, 33, () => [bloomHand({ together: false, cx: .5 + .0866 / ASPECT, cy: .65 })])]);
  assert.equal(WHEEL.order[state.sector], 'marimba');
});

test('zona_morta_nao_escolhe', () => {
  const { state } = drive([...abrir(), ...seq(400, 6, 33, () => [bloomHand({ together: false, cy: .61 })])]);
  assert.equal(state.sector, null);
});

test('juntar_de_novo_fecha_e_devolve_o_setor', () => {
  const r = drive([...abrir(), ...seq(400, 6, 33, () => [bloomHand({ together: false, cy: .5 })]), ...seq(600, 3, 33, () => [bloomHand({ cy: .5 })])]);
  assert.equal(r.state.phase, 'closed');
  assert.deepEqual(r.chosen, ['saw']);
});

test('depois_de_escolher_abrir_a_mao_nao_reabre', () => {
  const r = drive([...abrir(), ...seq(400, 6, 33, () => [bloomHand({ together: false, cy: .5 })]), ...seq(600, 3, 33, () => [bloomHand({ cy: .5 })]), ...seq(700, 5, 33, () => [bloomHand({ together: false, cy: .5 })])]);
  assert.equal(r.state.phase, 'closed');
});

test('mao_longe_da_roda_fecha_sem_escolher', () => {
  // abriu sem querer e a pessoa foi fazer outra coisa longe dali: fecha sozinha
  const r = drive([...abrir(), ...seq(400, 40, 33, () => [bloomHand({ together: false, cx: .9, cy: .3 })])]);
  assert.equal(r.state.phase, 'closed');
  assert.deepEqual(r.chosen, ['nada']);
});

test('punho_de_verdade_nao_conta_como_dedos_juntos', () => {
  assert.equal(fingersTogether(realFist(), ASPECT), false);
});

test('pinca_com_dedos_enrolados_nao_conta_como_dedos_juntos', () => {
  assert.equal(fingersTogether(curledPinch(), ASPECT), false);
});
