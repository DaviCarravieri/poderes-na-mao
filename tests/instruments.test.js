import test from 'node:test';
import assert from 'node:assert/strict';
import { TIMBRES, COLORS, LABELS, createInstruments } from '../js/audio/instruments.js';
import { WHEEL } from '../js/gestures/wheel.js';

// AudioContext de mentira: registra quando cada fonte para de tocar
function fakeAC() {
  const stops = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = extra => ({ connect() {}, disconnect() {}, ...extra });
  const src = () => node({ frequency: param(), detune: param(), playbackRate: param(), type: '', buffer: null, loop: false, start() {}, stop(t) { stops.push(t); } });
  return {
    stops, currentTime: 0, sampleRate: 44100, state: 'running', destination: node(),
    createGain: () => node({ gain: param() }),
    createOscillator: src, createBufferSource: src,
    createBiquadFilter: () => node({ frequency: param(), Q: param(), gain: param(), type: '' }),
    createWaveShaper: () => node({ curve: null }),
    createDelay: () => node({ delayTime: param() }),
    createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n), duration: n / 44100 }),
  };
}

test('seis_timbres_novos', () => {
  assert.deepEqual([...TIMBRES].sort(), ['berimbau', 'eletro', 'kalimba', 'pad', 'piano', 'violao']);
  for (const t of TIMBRES) { assert.match(COLORS[t], /^#[0-9a-f]{6}$/); assert.ok(LABELS[t]); }
});

test('a_roda_usa_os_mesmos_timbres', () => {
  assert.deepEqual([...WHEEL.order].sort(), [...TIMBRES].sort());
});

test('cada_timbre_toca_e_dura_pelo_menos_1_5s', () => {
  for (const t of TIMBRES) {
    const ac = fakeAC(); createInstruments(ac, null).play(t, 220, .8);
    assert.ok(ac.stops.length > 0, t + ' não tocou nada');
    assert.ok(Math.max(...ac.stops) >= 1.5, `${t} dura só ${Math.max(...ac.stops)} s`);
  }
});

test('timbre_desconhecido_toca_piano', () => {
  const ac = fakeAC(); createInstruments(ac, null).play('saw', 220, .8);
  assert.ok(ac.stops.length > 0);
});
