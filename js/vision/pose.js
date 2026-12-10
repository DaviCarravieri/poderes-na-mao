// Rastreio do corpo (PoseLandmarker lite): só os ombros, para saber para onde o braço aponta.
import { PoseLandmarker } from '@mediapipe/tasks-vision';
import { getFileset } from './hands.js';

const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// Devolve { detect(video, nowMs) -> { shoulders: [{x,y},{x,y}] } | null }, espelhado como as mãos.
export async function createPose() {
  const fs = await getFileset();
  const opts = delegate => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: 1 });
  let lm;
  try { lm = await PoseLandmarker.createFromOptions(fs, opts('GPU')); }
  catch { lm = await PoseLandmarker.createFromOptions(fs, opts('CPU')); }
  return {
    detect(video, nowMs) {
      const p = lm.detectForVideo(video, nowMs).landmarks?.[0];
      if (!p) return null;
      const sh = [p[11], p[12]];
      if (sh.some(s => (s.visibility ?? 1) < .5)) return null;
      return { shoulders: sh.map(s => ({ x: 1 - s.x, y: s.y })) };
    },
  };
}
