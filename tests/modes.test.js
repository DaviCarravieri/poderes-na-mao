import test from 'node:test';
import assert from 'node:assert/strict';
import { createModeSwitcher } from '../js/modes/switcher.js';

function fakes(log) {
  const mk = id => ({ id, name: id, enter() { log.push(id + ':enter'); }, update() {}, exit() { log.push(id + ':exit'); } });
  return [mk('blast'), mk('cordas'), mk('quadrado')];
}

test('comeca_no_blast', () => {
  const sw = createModeSwitcher(fakes([]));
  assert.equal(sw.active.id, 'blast');
});

test('trocar_chama_exit_e_enter_na_ordem', () => {
  const log = [], sw = createModeSwitcher(fakes(log));
  assert.equal(sw.switchTo('cordas'), true);
  assert.deepEqual(log, ['blast:exit', 'cordas:enter']);
  assert.equal(sw.active.id, 'cordas');
});

test('id_desconhecido_nao_troca', () => {
  const sw = createModeSwitcher(fakes([]));
  assert.equal(sw.switchTo('x'), false);
  assert.equal(sw.active.id, 'blast');
});

test('mesmo_id_nao_reinicia', () => {
  const log = [], sw = createModeSwitcher(fakes(log));
  assert.equal(sw.switchTo('blast'), false);
  assert.deepEqual(log, []);
});
