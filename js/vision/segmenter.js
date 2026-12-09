// Recorte da pessoa com o segmentador de selfie do MediaPipe → textura de máscara pequena.
import * as THREE from 'three';
import { ImageSegmenter } from '@mediapipe/tasks-vision';
import { getFileset } from './hands.js';

const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
const MW = 320, MH = 180; // a máscara é reduzida: o shader suaviza a borda

export async function createSegmenter() {
  const fs = await getFileset();
  const opts = delegate => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false });
  // CPU: o modelo é pequeno, e evita um segundo contexto WebGL e a cópia GPU→CPU da máscara
  const seg = await ImageSegmenter.createFromOptions(fs, opts('CPU'));

  const data = new Uint8Array(MW * MH);
  const texture = new THREE.DataTexture(data, MW, MH, THREE.RedFormat, THREE.UnsignedByteType);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.flipY = true;

  return {
    texture,
    // atualiza a máscara a partir do quadro atual; 255 = pessoa
    update(video, nowMs) {
      seg.segmentForVideo(video, nowMs, r => {
        const m = r.confidenceMasks?.[0];
        if (!m) return;
        const src = m.getAsFloat32Array(), w = m.width, h = m.height;
        for (let y = 0; y < MH; y++) {
          const sy = Math.floor(y * h / MH) * w;
          for (let x = 0; x < MW; x++) data[y * MW + x] = src[sy + Math.floor(x * w / MW)] * 255;
        }
        texture.needsUpdate = true;
      });
    },
  };
}
