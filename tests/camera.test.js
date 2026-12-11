import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraConstraints } from '../js/ui/camera.js';

test('retrato_pede_camera_em_pe', () => {
  const c = cameraConstraints({ portrait: true });
  assert.equal(c.facingMode, 'user');
  assert.ok(c.height.ideal > c.width.ideal);
  assert.equal(c.aspectRatio, undefined);
});

test('paisagem_mantem_16_9', () => {
  const c = cameraConstraints({ portrait: false });
  assert.equal(c.width.ideal, 1280); assert.equal(c.height.ideal, 720);
  assert.equal(c.aspectRatio, 16 / 9);
});
