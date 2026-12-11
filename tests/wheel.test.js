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
// segura os dedos juntos 1,1 s (bolinha enche) e abre a mesma mão; termina em ~1300 ms
const abrir = (t0 = 0) => [...seq(t0, 34, 33, () => [bloomHand()]), ...seq(t0 + 1130, 5, 33, () => [bloomHand({ together: false })])];
const O = 1300; // fim de abrir()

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
  const { state } = drive([...seq(0, 34, 33, () => [bloomHand()]), ...seq(1130 + WHEEL.readyMs, 5, 33, () => [bloomHand({ together: false })])]);
  assert.notEqual(state.phase, 'open');
});

test('palma_para_cima_escolhe_eletro', () => {
  const { state } = drive([...abrir(), ...seq(O + 100, 6, 33, () => [bloomHand({ together: false, cy: .5 })])]);
  assert.equal(WHEEL.order[state.sector], 'eletro');
});

test('palma_para_baixo_a_direita_escolhe_piano', () => {
  const { state } = drive([...abrir(), ...seq(O + 100, 6, 33, () => [bloomHand({ together: false, cx: .5 + .0866 / ASPECT, cy: .65 })])]);
  assert.equal(WHEEL.order[state.sector], 'piano');
});

test('zona_morta_nao_escolhe', () => {
  const { state } = drive([...abrir(), ...seq(O + 100, 6, 33, () => [bloomHand({ together: false, cy: .61 })])]);
  assert.equal(state.sector, null);
});

test('juntar_de_novo_fecha_e_devolve_o_setor', () => {
  const r = drive([...abrir(), ...seq(O + 100, 6, 33, () => [bloomHand({ together: false, cy: .5 })]), ...seq(O + 300, 3, 33, () => [bloomHand({ cy: .5 })])]);
  assert.equal(r.state.phase, 'closed');
  assert.deepEqual(r.chosen, ['eletro']);
});

test('depois_de_escolher_abrir_a_mao_nao_reabre', () => {
  const r = drive([...abrir(), ...seq(O + 100, 6, 33, () => [bloomHand({ together: false, cy: .5 })]), ...seq(O + 300, 3, 33, () => [bloomHand({ cy: .5 })]), ...seq(O + 400, 5, 33, () => [bloomHand({ together: false, cy: .5 })])]);
  assert.equal(r.state.phase, 'closed');
});

test('mao_longe_da_roda_fecha_sem_escolher', () => {
  // abriu sem querer e a pessoa foi fazer outra coisa longe dali: fecha sozinha
  const r = drive([...abrir(), ...seq(O + 100, 40, 33, () => [bloomHand({ together: false, cx: .9, cy: .3 })])]);
  assert.equal(r.state.phase, 'closed');
  assert.deepEqual(r.chosen, ['nada']);
});

test('punho_de_verdade_nao_conta_como_dedos_juntos', () => {
  assert.equal(fingersTogether(realFist(), ASPECT), false);
});

test('pinca_com_dedos_enrolados_nao_conta_como_dedos_juntos', () => {
  assert.equal(fingersTogether(curledPinch(), ASPECT), false);
});

test('segurar_meio_segundo_enche_metade_da_bolinha', () => {
  const { state } = drive(seq(0, 16, 33, () => [bloomHand()]));
  assert.equal(state.phase, 'charging');
  assert.ok(Math.abs(state.progress - .5) < .06, String(state.progress));
});

test('juntar_rapido_e_abrir_nao_abre', () => {
  // o bug das 00h44: um quadro de dedos juntos já armava
  const { state } = drive([...seq(0, 5, 33, () => [bloomHand()]), ...seq(165, 5, 33, () => [bloomHand({ together: false })])]);
  assert.notEqual(state.phase, 'open');
});

test('soltar_antes_de_encher_zera', () => {
  const { state } = drive([...seq(0, 20, 33, () => [bloomHand()]), ...seq(660, 6, 33, () => [openHand()]), ...seq(860, 10, 33, () => [bloomHand()])]);
  assert.equal(state.phase, 'charging');
  assert.ok(state.progress < .4, String(state.progress));
});

test('carregada_fica_pronta', () => {
  const { state } = drive(seq(0, 34, 33, () => [bloomHand()]));
  assert.equal(state.phase, 'ready');
  assert.equal(state.progress, 1);
});

test('outra_mao_aberta_nao_abre_a_roda', () => {
  // uma mão carrega em (.5,.6) e depois fecha em punho; direita aberta longe, em (.85,.4)
  const far = () => bloomHand({ together: false, cx: .85, cy: .4 });
  const { state } = drive([...seq(0, 34, 33, () => [bloomHand(), far()]), ...seq(1130, 5, 33, () => [realFist({ cx: .5, cy: .6 }), far()])]);
  assert.notEqual(state.phase, 'open');
});
