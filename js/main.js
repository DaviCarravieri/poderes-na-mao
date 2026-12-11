// Liga tudo: câmera → MediaPipe → modelo ativo → Three.js.
// Cada modelo (Kamehameha, Cordas, Quadrado) mora em js/modes/ e implementa { id, name, enter, update, exit }.
import * as THREE from 'three';
import { createHands } from './vision/hands.js';
import { createStage } from './render/stage.js';
import { createSkeleton } from './render/skeleton.js';
import { createPanel } from './ui/panel.js';
import { dedupe } from './gestures/geometry.js';
import { createAutoQuality, LEVELS } from './ui/quality.js';
import { cameraError } from './ui/errors.js';
import { createFrameLog } from './debug/framelog.js';
import { createRecorder } from './debug/recorder.js';
import { cameraConstraints } from './ui/camera.js';
import { createModeSwitcher } from './modes/switcher.js';
import { createBlastMode } from './modes/blast.js';
import { createCordasMode } from './modes/cordas.js';
import { createQuadradoMode } from './modes/quadrado.js';

window.__loaded = true;

const DEBUG = new URLSearchParams(location.search).has('debug');
const $ = id => document.getElementById(id);
const video = $('vid'), canvas = $('cv');

const state = { started: false, mode: 'blast', hands: 0, fps: 0, quality: 'alta', confidence: null, blast: 'idle', charge: 0, hasBg: false, vanish: 0, vanishing: false, gesture: null, sealConf: 0 };
if (DEBUG) window.__app = { state, THREE: null };

const modes = createModeSwitcher([
  createBlastMode({ state, debug: DEBUG, $ }),
  createCordasMode({ state, $ }),
  createQuadradoMode({ state, $ }),
], 'blast');

const autoQ = createAutoQuality('alta');
let recorder = null, frameLog = null, startedAt = 0, ac = null, out = null;
let stage, skeleton, panel, tracker, lastVideoTime = -1, hands = [], last = performance.now();

function audio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return [null, null];
  const a = new Ctx(), o = a.createGain(); o.gain.value = 1; o.connect(a.destination);
  a.resume?.();
  return [a, o];
}

async function start() {
  const btn = $('go'), err = $('err');
  btn.disabled = true; err.textContent = ''; btn.textContent = 'Ligando a câmera…';
  try {
    const portrait = matchMedia('(orientation: portrait)').matches;
    const stream = await navigator.mediaDevices.getUserMedia({ video: cameraConstraints({ portrait }), audio: false });
    video.srcObject = stream; await video.play();
    [ac, out] = audio(); // criado no clique: o navegador só libera som depois de um toque
    btn.textContent = 'Carregando o modelo de mãos…';
    tracker = await createHands();
    stage = createStage(canvas, video);
    skeleton = createSkeleton(stage);
    if (DEBUG) Object.assign(window.__app, { stage, THREE });
    $('bar').hidden = false; $('top').hidden = false;
    panel = createPanel($('panel')); panel.setVisible(!portrait); // no celular em pé o painel cobriria o vídeo: tecla/aba P abre
    $('start').remove();
    recorder = createRecorder(canvas, {
      getLog: () => frameLog.toJSON(),
      onStart: () => { $('rec').classList.add('on'); $('rec').textContent = '■ Parar (0 s)'; },
      onTick: sec => { $('rec').textContent = `■ Parar (${Math.floor(sec)} s)`; },
      onStop: () => { $('rec').classList.remove('on'); $('rec').textContent = '● Gravar'; toast('Baixou o vídeo e o .json: mande os dois para o Claude.'); },
    });
    modes.start({ stage, video, ac, out, toast, bar: $('bar') });
    const wanted = location.hash.slice(1);
    if (wanted) chooseMode(wanted); else renderMenu();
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
  }
  let view = DEBUG && window.__fakeHands ? window.__fakeHands(now) : hands;
  if (now - startedAt > 3000) { // espera o modelo aquecer antes de julgar o FPS
    const q = autoQ.step(DEBUG && window.__app.forceFps || state.fps, Math.min(1, rawDt)); // tempo real: PC lento não pode demorar mais para cair
    if (q) { state.quality = q; stage.setQuality(q); toast(`FPS baixo: qualidade ${q} (tecla Q muda)`); }
  }
  const aspect = (video.videoWidth || 16) / (video.videoHeight || 9);
  view = dedupe(view, aspect);

  const mode = modes.active;
  mode.update({ view, dt, now, aspect, newFrame, video, state });

  state.hands = view.length;
  state.confidence = view.length ? view.reduce((s, h) => s + h.score, 0) / view.length : null;
  skeleton.update(mode.hideSkeleton?.() ? [] : view);
  if (recorder?.recording) frameLog.add({ t: now, fps: state.fps, quality: state.quality, hands: view, aspect, mode: mode.id, ...(mode.log?.() || {}) });
  const p = mode.panel?.() || {};
  panel.update({ fps: state.fps, hands: state.hands, confidence: state.confidence, quality: state.quality, model: mode.name, rows: p.rows || [], meter: p.meter ?? null });
  stage.render();
  requestAnimationFrame(loop);
}

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600);
}

// menu "Modelos"
function chooseMode(id) {
  if (modes.switchTo(id)) toast(`Modelo: ${modes.active.name}`);
  state.mode = modes.active.id;
  history.replaceState(null, '', modes.active.id === 'blast' ? location.pathname + location.search : '#' + modes.active.id);
  renderMenu();
}
function renderMenu() {
  const menu = $('models');
  menu.replaceChildren(...modes.modes.map(m => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.mode = m.id; b.textContent = m.name;
    b.setAttribute('aria-pressed', String(m === modes.active));
    b.addEventListener('click', () => { chooseMode(m.id); menu.hidden = true; });
    return b;
  }));
  document.body.dataset.mode = modes.active.id;
}
$('models-btn').addEventListener('click', () => { const m = $('models'); m.hidden = !m.hidden; });
addEventListener('click', e => { if (!e.target.closest('#top')) $('models').hidden = true; });

$('panel-btn').addEventListener('click', () => panel?.setVisible(!panel.visible));
$('go').addEventListener('click', start);
function toggleRec() {
  if (!recorder) return;
  if (recorder.recording) return recorder.stop();
  if (!recorder.supported) return toast('Este navegador não grava vídeo. Use o Chrome ou o Edge.');
  frameLog = createFrameLog({ ua: navigator.userAgent, w: video.videoWidth, h: video.videoHeight, quality: state.quality, mode: modes.active.id, ...(modes.active.logMeta?.() || {}), inicio: new Date().toString() });
  recorder.start();
}
$('rec').addEventListener('click', toggleRec);
addEventListener('keydown', e => {
  if (!state.started || e.repeat || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (modes.active.onKey?.(k, e)) return;
  if (k === 'r') toggleRec();
  else if (k === 'h') skeleton.setVisible(!skeleton.visible);
  else if (k === 'p') panel.setVisible(!panel.visible);
  else if (k === 'q') { state.quality = LEVELS[(LEVELS.indexOf(state.quality) + 1) % 3]; autoQ.set(state.quality); stage.setQuality(state.quality); }
});
