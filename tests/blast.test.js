import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlast, stepBlast, forceFire } from '../js/gestures/blast.js';
import { openHand, fist, pair, run } from './fixtures.js';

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

// corpo visto de frente: ombros em y=.45, largura .1 (≈ .18 com o aspecto)
const corpo = (cx = .5) => ({ shoulders: [{ x: cx - .05, y: .45 }, { x: cx + .05, y: .45 }] });
const comCorpo = body => (s, h, dt, t, a) => stepBlast(s, h, dt, t, a, body);

test('bracos_para_a_direita_raio_para_a_direita', () => {
  // corpo à esquerda, mãos esticadas para a direita na altura do peito
  const f = firing();
  const { state } = run(comCorpo(corpo(.3)), f.state, () => pair({ cx: .6, cy: .5 }), 20 / 30, f.t);
  assert.equal(state.phase, 'firing');
  assert.ok(state.aim.x > .8 && Math.abs(state.aim.y) < .3, JSON.stringify(state.aim));
});

test('bracos_para_a_esquerda_raio_para_a_esquerda', () => {
  const f = firing();
  const { state } = run(comCorpo(corpo(.7)), f.state, () => pair({ cx: .4, cy: .5 }), 20 / 30, f.t);
  assert.ok(state.aim.x < -.8 && Math.abs(state.aim.y) < .3, JSON.stringify(state.aim));
});

test('maos_na_frente_do_peito_raio_de_frente', () => {
  const f = firing();
  const { state } = run(comCorpo(corpo(.5)), f.state, () => pair({ cx: .5, cy: .5 }), 20 / 30, f.t);
  assert.ok(Math.abs(state.aim.z) > .9, JSON.stringify(state.aim));
});

test('mexer_as_maos_sem_ver_o_corpo_nao_vira_o_raio', () => {
  // o bug da 2ª gravação: subir as mãos ao disparar fazia o raio ir para cima na diagonal
  const f = firing();
  const { state } = run(stepBlast, f.state, () => pair({ cx: .6, cy: .45 }), 20 / 30, f.t);
  assert.ok(Math.abs(state.aim.z) > .9, JSON.stringify(state.aim));
});

test('quadro_real_bracos_para_a_direita', async () => {
  const { readFile } = await import('node:fs/promises');
  const real = JSON.parse(await readFile(new URL('./real-bracos-direita.json', import.meta.url)));
  const f = firing();
  const { state } = run(comCorpo(real.body), f.state, () => real.hands, 20 / 30, f.t);
  assert.ok(state.aim.x > .8 && Math.abs(state.aim.y) < .35, JSON.stringify(state.aim));
});

test('empurrar_no_lugar_e_frontal', () => {
  const f = firing();
  assert.ok(Math.abs(f.state.aim.z) > .9, JSON.stringify(f.state.aim));
});

test('abrir_a_concha_dispara', () => {
  // carregado, as palmas se afastam (abrir as mãos): dispara em vez de descarregar
  const c = charged();
  const { state } = run(stepBlast, c.state, t => {
    const k = .1, gap = .6 + Math.min(2, (t - c.t) / .25 * 2); // abre em 0,25 s
    return [openHand({ cx: .5 - gap * k / (16 / 9), side: 'Left', k }), openHand({ cx: .5 + gap * k / (16 / 9), side: 'Right', k })];
  }, .4, c.t);
  assert.equal(state.phase, 'firing');
});

test('separar_devagar_sem_carga_nao_dispara', () => {
  const { state } = run(stepBlast, createBlast(), () => [openHand({ cx: .3, side: 'Left' }), openHand({ cx: .7 })], 1);
  assert.equal(state.phase, 'idle');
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
  // (uma mão sozinha no lugar da concha agora segura a carga: ver mao_some_na_concha_e_a_carga_continua)
  const c = charged();
  assert.ok(run(stepBlast, c.state, () => [], .8, c.t).state.charge < 1);
});

// 3ª rodada (gravações das 19h58/19h59): na concha a mão de baixo some ou parece fechada
const off = .6 * .1 / (16 / 9);
test('concha_com_a_mao_de_baixo_fechada_carrega', () => {
  const { state } = run(stepBlast, createBlast(), () => [openHand({ cx: .5 - off, side: 'Left' }), fist({ cx: .5 + off, cy: .75, side: 'Right' })], 1.7);
  assert.equal(state.phase, 'charged');
});

test('duas_maos_fechadas_nao_carregam', () => {
  // o selo (dedos/punho) não pode virar carga do Energy Blast
  const { state } = run(stepBlast, createBlast(), () => [fist({ cx: .5 - off, side: 'Left' }), fist({ cx: .5 + off, side: 'Right' })], 2);
  assert.equal(state.charge, 0);
});

test('mao_some_na_concha_e_a_carga_continua', () => {
  // juntou as mãos, o MediaPipe perdeu uma (uma cobre a outra): continua carregando
  const s = run(stepBlast, createBlast(), () => pair(), .5);
  const { state } = run(stepBlast, s.state, () => [openHand({ cx: .5 - off, side: 'Left' })], 1.3, s.t);
  assert.equal(state.phase, 'charged');
});

test('mao_sozinha_longe_da_concha_nao_segura_a_carga', () => {
  const s = run(stepBlast, createBlast(), () => pair(), .5);
  const { state } = run(stepBlast, s.state, () => [openHand({ cx: .85, side: 'Left' })], 1.3, s.t);
  assert.equal(state.phase, 'idle');
});

test('disparando_a_mao_esticada_manda_na_mira', () => {
  // corpo à esquerda, uma mão esticada para a direita e a outra caída perto do corpo
  const f = firing();
  const body = { shoulders: [{ x: .17, y: .55 }, { x: .27, y: .55 }] };
  const { state } = run((s, h, dt, t, a) => stepBlast(s, h, dt, t, a, body), f.state,
    () => [openHand({ cx: .5, cy: .5, side: 'Left' }), openHand({ cx: .32, cy: .78, side: 'Right' })], 20 / 30, f.t);
  assert.ok(state.aim.x > .8, JSON.stringify(state.aim));
  assert.ok(Math.abs(state.origin.x - .5) < .03, 'origem na mão esticada: ' + JSON.stringify(state.origin));
});
