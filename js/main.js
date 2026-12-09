// Liga tudo: câmera → MediaPipe → gestos → Three.js.
import { createHands } from './vision/hands.js';
import { createStage } from './render/stage.js';
import { createSkeleton } from './render/skeleton.js';
import { createPanel } from './ui/panel.js';
import { dedupe } from './gestures/geometry.js';

const DEBUG = new URLSearchParams(location.search).has('debug');
const QUALITIES = ['alta', 'media', 'leve'];
const $ = id => document.getElementById(id);
const video = $('vid'), canvas = $('cv');

const state = { started: false, hands: 0, fps: 0, quality: 'alta', confidence: null };
if (DEBUG) window.__app = { state };

let stage, skeleton, panel, tracker, lastVideoTime = -1, hands = [], last = performance.now();

async function start() {
  const btn = $('go'), err = $('err');
  btn.disabled = true; err.textContent = ''; btn.textContent = 'Ligando a câmera…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, aspectRatio: 16 / 9, facingMode: 'user' }, audio: false });
    video.srcObject = stream; await video.play();
    btn.textContent = 'Carregando o modelo de mãos…';
    tracker = await createHands();
    stage = createStage(canvas, video);
    skeleton = createSkeleton(stage);
    panel = createPanel($('panel')); panel.setVisible(true);
    $('start').remove();
    state.started = true;
    requestAnimationFrame(loop);
  } catch (e) {
    console.warn(e);
    btn.disabled = false; btn.textContent = 'Tentar de novo';
    err.textContent = e?.name === 'NotAllowedError' ? 'Câmera bloqueada: libere no cadeado da barra de endereço e tente de novo.'
      : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? 'Nenhuma webcam encontrada.'
      : 'Algo deu errado: ' + (e?.message || e);
  }
}

function loop(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  state.fps = state.fps ? state.fps * .9 + (1 / Math.max(dt, 1e-3)) * .1 : 1 / Math.max(dt, 1e-3);

  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try { hands = tracker.detect(video, now); } catch (e) { console.warn(e); }
  }
  let view = DEBUG && window.__fakeHands ? window.__fakeHands(now) : hands;
  view = dedupe(view, (video.videoWidth || 16) / (video.videoHeight || 9));

  state.hands = view.length;
  state.confidence = view.length ? view.reduce((s, h) => s + h.score, 0) / view.length : null;
  skeleton.update(view);
  panel.update({ fps: state.fps, hands: state.hands, confidence: state.confidence, quality: state.quality });
  stage.render();
  requestAnimationFrame(loop);
}

$('go').addEventListener('click', start);
addEventListener('keydown', e => {
  if (!state.started || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'h') skeleton.setVisible(!skeleton.visible);
  else if (k === 'p') panel.setVisible(!panel.visible);
  else if (k === 'q') { state.quality = QUALITIES[(QUALITIES.indexOf(state.quality) + 1) % 3]; stage.setQuality(state.quality); }
});
