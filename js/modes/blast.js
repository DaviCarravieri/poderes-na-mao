// Modelo "Kamehameha": concha carrega, abrir/empurrar dispara, raio segue os braços.
// Também mora aqui o selo da fumaça (sumir com o fundo gravado), que é poder do mesmo modo.
import * as THREE from 'three';
import { createPose } from '../vision/pose.js';
import { createSegmenter } from '../vision/segmenter.js';
import { createBlast, stepBlast, forceFire } from '../gestures/blast.js';
import { vanishAt } from '../gestures/vanish.js';
import { palmCenter } from '../gestures/geometry.js';
import { predict, SEAL } from '../gestures/seal.js';
import { createBeam } from '../render/beam.js';
import { createSmoke } from '../render/smoke.js';
import { createSfx } from '../sfx.js';
import { loadModel, createTrainer } from '../ui/train.js';

const PHASE = { idle: 'parado', charging: 'carregando', charged: 'carregado!', firing: 'disparando' };

// deps: { state, debug, $ }  (state é o objeto compartilhado que o teste de fumaça lê)
export function createBlastMode({ state, debug, $ }) {
  let ctx, beam, smoke, sfx, trainer, sealModel = null, segmenter = null, pose = null;
  let blast = createBlast(), vanishT = -1, lastBurst = 0, sealSince = -1;
  let body = null, bodyAt = -1, poseAt = -1, poseEvery = 100;
  let ready = false, initP = null;

  function triggerVanish() {
    if (vanishT >= 0) return;
    vanishT = performance.now(); lastBurst = 0;
    if (!state.hasBg) ctx.toast('Grave o fundo primeiro: aí você some de verdade.');
  }

  async function captureBackground() {
    const b = $('bg'), c = $('count'), video = ctx.video;
    b.disabled = true;
    const segP = segmenter ? Promise.resolve(segmenter) : createSegmenter().catch(e => { console.warn(e); return null; });
    for (let i = 3; i > 0; i--) { c.textContent = `Saia da frente da câmera… ${i}`; await new Promise(r => setTimeout(r, 1000)); }
    const cv = document.createElement('canvas'); cv.width = video.videoWidth; cv.height = video.videoHeight;
    cv.getContext('2d').drawImage(video, 0, 0);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    ctx.stage.setBackground(tex);
    segmenter = await segP;
    if (segmenter) ctx.stage.setMask(segmenter.texture);
    state.hasBg = !!segmenter;
    c.textContent = segmenter ? 'Fundo gravado. Pode voltar!' : 'Não deu para carregar o recorte da pessoa.';
    setTimeout(() => { c.textContent = ''; }, 1500);
    b.disabled = false; b.classList.toggle('done', state.hasBg); b.textContent = 'Regravar fundo';
  }

  // primeira entrada: cria efeitos e carrega o que é só deste modelo
  async function init() {
    beam = createBeam(ctx.stage);
    smoke = createSmoke(ctx.stage);
    sfx = createSfx(ctx.ac, ctx.out);
    createPose().then(p => { pose = p; }, e => console.warn('sem rastreio de corpo: raio sai de frente', e));
    sealModel = await loadModel();
    trainer = createTrainer($('trainer'), () => sealModel, m => { sealModel = m; });
    $('bg').addEventListener('click', captureBackground);
    $('train').addEventListener('click', () => trainer.toggle());
    ready = true;
  }

  function reset() {
    blast = createBlast(); vanishT = -1; state.vanish = 0; state.vanishing = false; sealSince = -1;
    state.blast = 'idle'; state.charge = 0;
    if (!ready) return;
    beam.clear(); smoke.clear();
    sfx.update(blast);
    ctx.stage.setVanish(0); ctx.stage.setDim(.85);
  }

  return {
    id: 'blast',
    name: 'Kamehameha',
    get trainerRecording() { return !!trainer?.recording; },
    async enter(c) {
      ctx = c;
      for (const id of ['bg', 'train']) $(id).hidden = false;
      initP ??= init(); // uma vez só, mesmo se voltar ao modelo antes de terminar de carregar
      await initP;
    },
    exit() {
      for (const id of ['bg', 'train']) $(id).hidden = true;
      if (trainer?.open) trainer.toggle();
      reset();
    },
    onKey(k, e) {
      if (e.code === 'Space') { e.preventDefault(); blast = forceFire(blast); return true; }
      if (k === 'v') { triggerVanish(); return true; }
      if (k === 't') { trainer?.toggle(); return true; }
      return false;
    },
    update({ view, dt, now, aspect, newFrame, video }) {
      if (!ready) return;
      // ombros só durante o disparo: é o que diz para onde o braço aponta (fora dele não pesa nada)
      // a cada ~100 ms basta (ombro mexe devagar). Se o PC for lento, espaça mais para não travar o FPS.
      if (newFrame && pose && blast.phase === 'firing' && now - poseAt >= poseEvery) {
        poseAt = now;
        try {
          const b = pose.detect(video, now), cost = performance.now() - now;
          poseEvery = Math.min(1500, Math.max(100, cost * 8));
          if (b) { body = b; bodyAt = now; }
        } catch (e) { console.warn(e); }
      }
      if (now - bodyAt > Math.max(600, poseEvery * 2)) body = null;
      if (debug && window.__fakeBody !== undefined) body = window.__fakeBody;

      if (segmenter && state.hasBg && vanishT >= 0 && newFrame) { try { segmenter.update(video, now); } catch (e) { console.warn(e); } }
      if (vanishT >= 0) {
        const v = vanishAt((now - vanishT) / 1000);
        if (v.bursts > lastBurst) {
          const x = view.length ? view.reduce((a, h) => a + palmCenter(h).x, 0) / view.length : .5;
          smoke.burst({ x: .5 + (x - .5) * .5, y: .55 }, .42);
        }
        lastBurst = v.bursts;
        state.vanish = state.hasBg ? v.amount : 0;
        if (v.done) { vanishT = -1; state.vanish = 0; }
      }
      state.vanishing = vanishT >= 0;
      ctx.stage.setVanish(state.vanish);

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

      beam.update(blast, dt, now);
      smoke.update(dt);
      sfx.update(blast);
      ctx.stage.setDim(.85 - .3 * (blast.phase === 'firing' ? 1 : blast.charge));
    },
    hideSkeleton: () => state.vanish > 0,
    panel: () => ({
      rows: [['Gesto', state.gesture ? state.gesture + (state.sealConf ? ' ' + Math.round(state.sealConf * 100) + '%' : '') : '–'], ['Kamehameha', PHASE[blast.phase] || blast.phase]],
      meter: blast.charge,
    }),
    log: () => ({ blast, body, vanish: state.vanish, gesture: state.gesture, sealConf: state.sealConf }),
    logMeta: () => ({ hasBg: state.hasBg, sealSamples: sealModel?.samples.length || 0 }),
  };
}
