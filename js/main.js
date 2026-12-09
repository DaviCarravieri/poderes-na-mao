// Liga tudo: câmera → MediaPipe → gestos → Three.js.
import { createHands } from './vision/hands.js';
import { createStage } from './render/stage.js';
import { createSkeleton } from './render/skeleton.js';
import { createPanel } from './ui/panel.js';
import { dedupe } from './gestures/geometry.js';
import { createBlast, stepBlast, forceFire } from './gestures/blast.js';
import { createBeam } from './render/beam.js';
import { createSfx } from './sfx.js';

const DEBUG = new URLSearchParams(location.search).has('debug');
const QUALITIES = ['alta', 'media', 'leve'];
const $ = id => document.getElementById(id);
const video = $('vid'), canvas = $('cv');

const state = { started: false, hands: 0, fps: 0, quality: 'alta', confidence: null, blast: 'idle', charge: 0 };
if (DEBUG) window.__app = { state };

let stage, skeleton, panel, tracker, beam, sfx, blast = createBlast(), lastVideoTime = -1, hands = [], last = performance.now();

async function start() {
  const btn = $('go'), err = $('err');
  btn.disabled = true; err.textContent = ''; btn.textContent = 'Ligando a câmera…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, aspectRatio: 16 / 9, facingMode: 'user' }, audio: false });
    video.srcObject = stream; await video.play();
    sfx = createSfx(); sfx.resume();
    btn.textContent = 'Carregando o modelo de mãos…';
    tracker = await createHands();
    stage = createStage(canvas, video);
    skeleton = createSkeleton(stage);
    beam = createBeam(stage);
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
  const aspect = (video.videoWidth || 16) / (video.videoHeight || 9);
  view = dedupe(view, aspect);
  blast = stepBlast(blast, view, dt, now, aspect);
  state.blast = blast.phase; state.charge = blast.charge;

  state.hands = view.length;
  state.confidence = view.length ? view.reduce((s, h) => s + h.score, 0) / view.length : null;
  skeleton.update(view);
  beam.update(blast, dt, now);
  sfx.update(blast);
  stage.setDim(.85 - .3 * (blast.phase === 'firing' ? 1 : blast.charge));
  panel.update({ fps: state.fps, hands: state.hands, confidence: state.confidence, quality: state.quality, blast: blast.phase, charge: blast.charge });
  stage.render();
  requestAnimationFrame(loop);
}

$('go').addEventListener('click', start);
addEventListener('keydown', e => {
  if (!state.started || e.repeat) return;
  const k = e.key.toLowerCase();
  if (e.code === 'Space') { e.preventDefault(); blast = forceFire(blast); }
  else if (k === 'h') skeleton.setVisible(!skeleton.visible);
  else if (k === 'p') panel.setVisible(!panel.visible);
  else if (k === 'q') { state.quality = QUALITIES[(QUALITIES.indexOf(state.quality) + 1) % 3]; stage.setQuality(state.quality); }
});
