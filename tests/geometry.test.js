import test from 'node:test';
import assert from 'node:assert/strict';
import { palmCenter, handScale, dist, isOpen, palmNormal, dedupe } from '../js/gestures/geometry.js';
import { openHand, fist, ASPECT } from './fixtures.js';

test('isOpen reconhece mão aberta', () => assert.equal(isOpen(openHand()), true));
test('isOpen rejeita punho', () => assert.equal(isOpen(fist()), false));
test('handScale mede pulso até base do médio', () => {
  assert.ok(Math.abs(handScale(openHand({ k: .1 }), ASPECT) - .1) < 1e-6);
});
test('dist corrige a proporção da tela', () => {
  assert.ok(Math.abs(dist({ x: 0, y: 0 }, { x: 9 / 16, y: 0 }, ASPECT) - 1) < 1e-9);
});
test('palmCenter fica entre pulso e dedos', () => {
  const c = palmCenter(openHand({ cx: .5, cy: .7, k: .1 }));
  assert.ok(c.y < .7 && c.y > .6);
});
test('dedupe junta a mesma mão detectada duas vezes', () => {
  const h = openHand();
  assert.equal(dedupe([h, h], ASPECT).length, 1);
});
test('dedupe mantém duas mãos separadas', () => {
  const k = .1, gap = 2 * k / ASPECT;
  const a = openHand({ cx: .5 - gap / 2, side: 'Left', k }), b = openHand({ cx: .5 + gap / 2, side: 'Right', k });
  assert.equal(dedupe([a, b], ASPECT).length, 2);
});
test('palmNormal de mão de frente aponta para a câmera', () => {
  const n = palmNormal(openHand(), ASPECT);
  assert.ok(Math.abs(n.z + 1) < 1e-6, 'z=' + n.z); // MediaPipe: z negativo = perto da câmera
  assert.ok(Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 1e-9);
});
test('palmNormal das duas mãos de frente tem o mesmo sentido', () => {
  const l = palmNormal(openHand({ side: 'Left' }), ASPECT), r = palmNormal(openHand({ side: 'Right' }), ASPECT);
  assert.ok(l.z * r.z > 0);
});

test('palmNormal não depende do rótulo de mão (que o MediaPipe troca)', () => {
  const h = openHand({ rotY: -.6 }), t = { ...h, handedness: 'Left' };
  const a = palmNormal(h, ASPECT), b = palmNormal(t, ASPECT);
  assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9);
});
test('palmNormal de palma virada para a direita da tela tem x positivo', () => {
  assert.ok(palmNormal(openHand({ rotY: -1.2 }), ASPECT).x > .5);
  assert.ok(palmNormal(openHand({ side: 'Left', rotY: -1.2 }), ASPECT).x > .5);
});

import fs from 'node:fs';
test('isOpen considera a proporção da tela (mão real em concha, de lado)', () => {
  const r = JSON.parse(fs.readFileSync(new URL('./real-hand-concha.json', import.meta.url)));
  const hand = { handedness: r.side, score: 1, points: r.pts.map(([x, y, z]) => ({ x, y, z })) };
  assert.equal(isOpen(hand, ASPECT), true);
});
