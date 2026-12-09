// Rastreio de mãos com o HandLandmarker do MediaPipe (roda no navegador, GPU quando der).
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let fileset = null;
export async function getFileset() { return fileset ??= await FilesetResolver.forVisionTasks(WASM); }

// Devolve { detect(video, nowMs) -> Hand[] } com pontos já espelhados (x = 1 - x).
export async function createHands() {
  const fs = await getFileset();
  const opts = delegate => ({
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO', numHands: 2,
    minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5,
  });
  let lm;
  try { lm = await HandLandmarker.createFromOptions(fs, opts('GPU')); }
  catch { lm = await HandLandmarker.createFromOptions(fs, opts('CPU')); }

  return {
    detect(video, nowMs) {
      const r = lm.detectForVideo(video, nowMs);
      return (r.landmarks || []).map((pts, i) => {
        const h = r.handedness?.[i]?.[0];
        return {
          points: pts.map(p => ({ x: 1 - p.x, y: p.y, z: p.z })),
          handedness: h?.categoryName === 'Left' ? 'Left' : 'Right',
          score: h?.score ?? 0,
        };
      });
    },
  };
}
