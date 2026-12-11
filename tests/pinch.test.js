import test from 'node:test';
import assert from 'node:assert/strict';
import { PINCH, isPinched, pinchPoint, createBuilder, stepBuilder } from '../js/gestures/pinch.js';
import { pinchHand, openHand, ASPECT } from './fixtures.js';

// roda o construtor por n quadros; frame(i) → mãos. Devolve os `done` e o último preview.
function drive(frames, state = createBuilder()) {
  const done = []; let preview = null;
  for (const hands of frames) { const r = stepBuilder(state, hands, ASPECT); state = r.state; preview = r.preview; if (r.done) done.push(r.done); }
  return { state, done, preview };
}
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('pinca_fecha_abaixo_de_on', () => {
  assert.equal(isPinched(pinchHand({ gap: .1 }), ASPECT, false), true);
  assert.equal(isPinched(pinchHand({ gap: .8 }), ASPECT, false), false);
});

test('histerese_nao_pisca', () => {
  const meio = pinchHand({ gap: .42 });
  assert.equal(isPinched(meio, ASPECT, true), true);
  assert.equal(isPinched(meio, ASPECT, false), false);
});

test('mao_aberta_nao_e_pinca', () => {
  assert.equal(isPinched(openHand(), ASPECT, false), false);
});

test('ponto_da_pinca_entre_polegar_e_indicador', () => {
  const h = pinchHand({ gap: .1 }), p = pinchPoint(h);
  assert.ok(Math.abs(p.x - (h.points[4].x + h.points[8].x) / 2) < 1e-9);
});

test('duas_pincas_criam_ao_soltar', () => {
  const both = (x0, x1, gap) => [pinchHand({ cx: x0, side: 'Left', gap }), pinchHand({ cx: x1, side: 'Right', gap })];
  const r = drive([...times(5, i => both(.45 - i * .03, .55 + i * .03, .1)), both(.3, .7, .9)]);
  assert.equal(r.done.length, 1);
  assert.ok(Math.abs(r.done[0].b.x - r.done[0].a.x) > .25, JSON.stringify(r.done[0])); // pinças a .33 e .67 no último quadro em pinça
});

test('uma_mao_arrasta_e_cria', () => {
  const r = drive([...times(8, i => [pinchHand({ cx: .3 + i * .05, gap: .1 })]), [pinchHand({ cx: .65, gap: .9 })]]);
  assert.equal(r.done.length, 1);
  assert.ok(Math.abs(r.done[0].a.x - pinchPoint(pinchHand({ cx: .3 })).x) < .01, 'começa onde a pinça começou');
});

test('segunda_mao_no_meio_vira_duas_maos', () => {
  const one = times(5, i => [pinchHand({ cx: .3 + i * .02, side: 'Left', gap: .1 })]);
  const two = times(5, i => [pinchHand({ cx: .4, side: 'Left', gap: .1 }), pinchHand({ cx: .6 + i * .02, side: 'Right', gap: .1 })]);
  const r = drive([...one, ...two, [pinchHand({ cx: .4, side: 'Left', gap: .9 }), pinchHand({ cx: .7, side: 'Right', gap: .9 })]]);
  assert.equal(r.done.length, 1);
});

test('soltar_uma_das_duas_nao_comeca_outra_corda', () => {
  // soltou só a direita: cria a corda; a esquerda ainda em pinça não começa outra até soltar
  const both = [pinchHand({ cx: .3, side: 'Left', gap: .1 }), pinchHand({ cx: .7, side: 'Right', gap: .1 })];
  const left = [pinchHand({ cx: .3, side: 'Left', gap: .1 }), pinchHand({ cx: .7, side: 'Right', gap: .9 })];
  const r = drive([both, both, ...times(6, () => left), [openHand({ cx: .3, side: 'Left' })]]);
  assert.equal(r.done.length, 1);
});

test('curta_demais_nao_cria', () => {
  const r = drive([...times(4, () => [pinchHand({ cx: .5, gap: .1 })]), [pinchHand({ cx: .5, gap: .9 })]]);
  assert.equal(r.done.length, 0);
  assert.ok(PINCH.minLen > 0);
});

test('mao_some_um_quadro_nao_termina_a_corda', () => {
  // o MediaPipe perde uma das mãos por 2 quadros no meio do movimento: continua a mesma corda
  const both = x => [pinchHand({ cx: .5 - x, side: 'Left', gap: .1 }), pinchHand({ cx: .5 + x, side: 'Right', gap: .1 })];
  const r = drive([both(.05), both(.1), [pinchHand({ cx: .4, side: 'Left', gap: .1 })], [pinchHand({ cx: .38, side: 'Left', gap: .1 })], both(.15), both(.2), [pinchHand({ cx: .3, side: 'Left', gap: .9 }), pinchHand({ cx: .7, side: 'Right', gap: .9 })]]);
  assert.equal(r.done.length, 1);
  assert.ok(Math.abs(r.done[0].b.x - r.done[0].a.x) > .3, 'corda inteira, até o último quadro em pinça: ' + JSON.stringify(r.done[0]));
});

test('mao_sumida_por_muito_tempo_termina_a_corda', () => {
  const both = [pinchHand({ cx: .3, side: 'Left', gap: .1 }), pinchHand({ cx: .7, side: 'Right', gap: .1 })];
  const r = drive([both, both, ...times(10, () => [pinchHand({ cx: .3, side: 'Left', gap: .1 })])]);
  assert.equal(r.done.length, 1);
});
