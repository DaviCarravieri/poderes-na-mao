import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraError } from '../js/ui/errors.js';

const err = name => Object.assign(new Error('x'), { name });
test('câmera negada', () => assert.match(cameraError(err('NotAllowedError')), /bloquead/i));
test('sem webcam', () => assert.match(cameraError(err('NotFoundError')), /Nenhuma webcam/));
test('câmera em uso por outro app', () => assert.match(cameraError(err('NotReadableError')), /em uso/));
test('erro qualquer mostra a mensagem', () => assert.match(cameraError(new Error('falhou X')), /falhou X/));
