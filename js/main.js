// Liga tudo: câmera → MediaPipe → gestos → Three.js.
import { createHands } from './vision/hands.js';
import { createPose } from './vision/pose.js';
import { createStage } from './render/stage.js';
import { createSkeleton } from './render/skeleton.js';
import { createPanel } from './ui/panel.js';
import { dedupe } from './gestures/geometry.js';
import { createBlast, stepBlast, forceFire } from './gestures/blast.js';
import { createBeam } from './render/beam.js';
import { createSfx } from './sfx.js';
import { vanishAt } from './gestures/vanish.js';
import { palmCenter } from './gestures/geometry.js';
import { createSegmenter } from './vision/segmenter.js';
import { createSmoke } from './render/smoke.js';
import * as THREE from 'three';
import { predict, SEAL } from './gestures/seal.js';
import { loadModel, createTrainer } from './ui/train.js';
import { createAutoQuality, LEVELS } from './ui/quality.js';
import { cameraError } from './ui/errors.js';
import { createFrameLog } from './debug/framelog.js';
import { createRecorder } from './debug/recorder.js';

window.__loaded = true;

const DEBUG = new URLSearchParams(location.search).has('debug');
const $ = id => document.getElementById(id);
const video = $('vid'), canvas = $('cv');

const state = { started: false, hands: 0, fps: 0, quality: 'alta', confidence: null, blast: 'idle', charge: 0, hasBg: false, vanish: 0, vanishing: false, gesture: null, sealConf: 0 };
if (DEBUG) window.__app = { state, THREE: null };

const autoQ = createAutoQuality('alta');
let recorder = null, frameLog = null, startedAt = 0, sealModel = null, trainer = null, sealSince = -1;
let stage, skeleton, panel, tracker, beam, sfx, smoke, segmenter = null, vanishT = -1, lastBurst = false, frameNo = 0, blast = createBlast(), lastVideoTime = -1, hands = [], pose = null, body = null, bodyAt = -1, poseAt = -1, poseEvery = 100, last = performance.now();

async function start() {
  const btn = $('go'), err = $('err');
  btn.disabled = true; err.textContent = ''; btn.textContent = 'Ligando a câmera…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, aspectRatio: 16 / 9, facingMode: 'user' }, audio: false });
    video.srcObject = stream; await video.play();
    sfx = createSfx(); sfx.resume();
    btn.textContent = 'Carregando o modelo de mãos…';
    tracker = await createHands();
    createPose().then(p => { pose = p; }, e => console.warn('sem rastreio de corpo: raio sai de frente', e));
    stage = createStage(canvas, video);
    skeleton = createSkeleton(stage);
    beam = createBeam(stage);
    smoke = createSmoke(stage);
    if (DEBUG) Object.assign(window.__app, { stage, THREE });
    $('bar').hidden = false;
    sealModel = await loadModel();
    trainer = createTrainer($('trainer'), () => sealModel, m => { sealModel = m; });
    panel = createPanel($('panel')); panel.setVisible(true);
    $('start').remove();
    recorder = createRecorder(canvas, {
      getLog: () => frameLog.toJSON(),
      onStart: () => { $('rec').classList.add('on'); $('rec').textContent = '■ Parar (0 s)'; },
      onTick: sec => { $('rec').textContent = `■ Parar (${Math.floor(sec)} s)`; },
      onStop: () => { $('rec').classList.remove('on'); $('rec').textContent = '● Gravar'; toast('Baixou o vídeo e o .json: mande os dois para o Claude.'); },
    });
    state.started = true; startedAt = performance.now();
    requestAnimationFrame(loop);
  } catch (e) {
    console.warn(e);
    btn.disabled = false; btn.textContent = 'Tentar de novo';
    err.textContent = cameraError(e);
  }
}

function loop(now) {
  const rawDt = (now - last) / 1000, dt = Math.min(.1, rawDt); last = now;
  state.fps = state.fps ? state.fps * .9 + (1 / Math.max(dt, 1e-3)) * .1 : 1 / Math.max(dt, 1e-3);

  const newFrame = video.readyState >= 2 && video.currentTime !== lastVideoTime;
  if (newFrame) {
    lastVideoTime = video.currentTime;
    try { hands = tracker.detect(video, now); } catch (e) { console.warn(e); }
    // ombros só durante o disparo: é o que diz para onde o braço aponta (fora dele não pesa nada)
    // a cada ~100 ms basta (ombro mexe devagar). Se o PC for lento, espaça mais para não travar o FPS.
    if (pose && blast.phase === 'firing' && now - poseAt >= poseEvery) {
      poseAt = now;
      try {
        const b = pose.detect(video, now), cost = performance.now() - now;
        poseEvery = Math.min(1500, Math.max(100, cost * 8));
        if (b) { body = b; bodyAt = now; }
      } catch (e) { console.warn(e); }
    }
  }
  if (now - bodyAt > Math.max(600, poseEvery * 2)) body = null;
  if (DEBUG && window.__fakeBody !== undefined) body = window.__fakeBody;
  let view = DEBUG && window.__fakeHands ? window.__fakeHands(now) : hands;
  if (now - startedAt > 3000) { // espera o modelo aquecer antes de julgar o FPS
    const q = autoQ.step(DEBUG && window.__app.forceFps || state.fps, Math.min(1, rawDt)); // tempo real: PC lento não pode demorar mais para cair
    if (q) { state.quality = q; stage.setQuality(q); toast(`FPS baixo: qualidade ${q} (tecla Q muda)`); }
  }
  const aspect = (video.videoWidth || 16) / (video.videoHeight || 9);
  view = dedupe(view, aspect);
  frameNo++;
  if (segmenter && state.hasBg && vanishT >= 0 && newFrame) { try { segmenter.update(video, now); } catch (e) { console.warn(e); } }

  if (vanishT >= 0) {
    const v = vanishAt((now - vanishT) / 1000);
    if (v.burst && !lastBurst) {
      const x = view.length ? view.reduce((a, h) => a + palmCenter(h).x, 0) / view.length : .5;
      smoke.burst({ x: .5 + (x - .5) * .5, y: .55 }, .42);
    }
    lastBurst = v.burst;
    state.vanish = state.hasBg ? v.amount : 0;
    if (v.done) { vanishT = -1; state.vanish = 0; }
  }
  state.vanishing = vanishT >= 0;
  stage.setVanish(state.vanish);

  // selo: classificador k-NN
  trainer.update(view, aspect, now);
  const seal = predict(sealModel, view, aspect);
  state.gesture = seal.confidence > 0 ? (seal.label === 'seal' ? 'selo' : 'outro') : null;
  state.sealConf = seal.label === 'seal' ? seal.confidence : 0;
  if (seal.label === 'seal' && seal.confidence >= SEAL.fireConfidence && !trainer.recording && vanishT < 0) {
    if (sealSince < 0) sealSince = now;
    if (now - sealSince >= SEAL.holdMs) { sealSince = -1; triggerVanish(); }
  } else sealSince = -1;

  blast = state.vanish > 0 ? createBlast() : stepBlast(blast, view, dt, now, aspect, body);
  state.blast = blast.phase; state.charge = blast.charge; state.aim = blast.aim;

  state.hands = view.length;
  state.confidence = view.length ? view.reduce((s, h) => s + h.score, 0) / view.length : null;
  skeleton.update(state.vanish > 0 ? [] : view);
  beam.update(blast, dt, now);
  smoke.update(dt);
  sfx.update(blast);
  stage.setDim(.85 - .3 * (blast.phase === 'firing' ? 1 : blast.charge));
  if (recorder?.recording) frameLog.add({ t: now, fps: state.fps, quality: state.quality, hands: view, aspect, blast, body, vanish: state.vanish, gesture: state.gesture, sealConf: state.sealConf });
  panel.update({ fps: state.fps, hands: state.hands, confidence: state.confidence, gesture: state.gesture && (state.gesture + (state.sealConf ? ' ' + Math.round(state.sealConf * 100) + '%' : '')), quality: state.quality, blast: blast.phase, charge: blast.charge });
  stage.render();
  requestAnimationFrame(loop);
}

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600);
}

export function triggerVanish() {
  if (vanishT >= 0) return;
  vanishT = performance.now(); lastBurst = false;
  if (!state.hasBg) toast('Grave o fundo primeiro: aí você some de verdade.');
}

async function captureBackground() {
  const b = $('bg'), c = $('count');
  b.disabled = true;
  const segP = segmenter ? Promise.resolve(segmenter) : createSegmenter().catch(e => { console.warn(e); return null; });
  for (let i = 3; i > 0; i--) { c.textContent = `Saia da frente da câmera… ${i}`; await new Promise(r => setTimeout(r, 1000)); }
  const cv = document.createElement('canvas'); cv.width = video.videoWidth; cv.height = video.videoHeight;
  cv.getContext('2d').drawImage(video, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  stage.setBackground(tex);
  segmenter = await segP;
  if (segmenter) stage.setMask(segmenter.texture);
  state.hasBg = !!segmenter;
  c.textContent = segmenter ? 'Fundo gravado. Pode voltar!' : 'Não deu para carregar o recorte da pessoa.';
  setTimeout(() => { c.textContent = ''; }, 1500);
  b.disabled = false; b.classList.toggle('done', state.hasBg); b.textContent = 'Regravar fundo';
}

$('go').addEventListener('click', start);
$('bg').addEventListener('click', captureBackground);
$('train').addEventListener('click', () => trainer?.toggle());
function toggleRec() {
  if (!recorder) return;
  if (recorder.recording) return recorder.stop();
  if (!recorder.supported) return toast('Este navegador não grava vídeo. Use o Chrome ou o Edge.');
  frameLog = createFrameLog({ ua: navigator.userAgent, w: video.videoWidth, h: video.videoHeight, quality: state.quality, hasBg: state.hasBg, sealSamples: sealModel?.samples.length || 0, inicio: new Date().toString() });
  recorder.start();
}
$('rec').addEventListener('click', toggleRec);
addEventListener('keydown', e => {
  if (!state.started || e.repeat || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (e.code === 'Space') { e.preventDefault(); blast = forceFire(blast); }
  else if (k === 'v') triggerVanish();
  else if (k === 't') trainer.toggle();
  else if (k === 'r') toggleRec();
  else if (k === 'h') skeleton.setVisible(!skeleton.visible);
  else if (k === 'p') panel.setVisible(!panel.visible);
  else if (k === 'q') { state.quality = LEVELS[(LEVELS.indexOf(state.quality) + 1) % 3]; autoQ.set(state.quality); stage.setQuality(state.quality); }
});
