// Palco Three.js: vídeo espelhado em "cover", composição para o sumiço e bloom.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const FRAG = `
uniform sampler2D tVideo, tBg, tMask;
uniform float uVanish, uHasBg, uHasMask, uDim;
uniform vec4 uRects[4];      // quadrados em coordenadas da tela (x0, y0, x1, y1), y para baixo
uniform float uRectHue[4];
uniform int uRectCount;
varying vec2 vUv;
// gira o tom da cor (espaço YIQ)
vec3 hueRot(vec3 c, float a){
  const mat3 toYIQ = mat3(.299, .596, .211, .587, -.274, -.523, .114, -.322, .312);
  const mat3 toRGB = mat3(1., 1., 1., .956, -.272, -1.106, .621, -.647, 1.703);
  vec3 q = toYIQ * c; float h = atan(q.z, q.y) + a, ch = length(q.yz);
  return toRGB * vec3(q.x, ch * cos(h), ch * sin(h));
}
void main(){
  vec2 uv = vec2(1. - vUv.x, vUv.y);              // espelho
  vec3 col = texture2D(tVideo, uv).rgb;
  if (uHasBg > .5) {
    float m = 0.;
    if (uHasMask > .5) {                           // dilata a máscara um pouco: some a borda da pessoa
      vec2 o = vec2(2.5/320., 2.5/180.);
      m = texture2D(tMask, uv).r;
      m = max(m, max(texture2D(tMask, uv + vec2(o.x, 0.)).r, texture2D(tMask, uv - vec2(o.x, 0.)).r));
      m = max(m, max(texture2D(tMask, uv + vec2(0., o.y)).r, texture2D(tMask, uv - vec2(0., o.y)).r));
      m = smoothstep(.2, .6, m);
    }
    col = mix(col, texture2D(tBg, uv).rgb, m * uVanish);
  }
  // Quadrado: dentro fica negativo, e o tom gira conforme o tamanho
  vec2 sp = vec2(vUv.x, 1. - vUv.y);
  float edge = 0.;
  for (int i = 0; i < 4; i++) {
    if (i >= uRectCount) break;
    vec4 r = uRects[i];
    if (sp.x >= r.x && sp.x <= r.z && sp.y >= r.y && sp.y <= r.w) {
      // o vídeo chega em cor linear: inverte em sRGB (como o olho vê), senão o negativo fica lavado
      vec3 srgb = pow(max(col, 0.), vec3(1. / 2.2));
      col = pow(clamp(hueRot(1. - srgb, uRectHue[i] * 6.2832), 0., 1.), vec3(2.2));
      float d = min(min(sp.x - r.x, r.z - sp.x), min(sp.y - r.y, r.w - sp.y));
      edge = max(edge, 1. - smoothstep(.0, .003, d));
    }
  }
  col = mix(clamp(col, 0., 1.), vec3(1.), edge * .8);
  gl_FragColor = vec4(col * uDim, 1.);
  #include <colorspace_fragment>
}`;

export function createStage(canvas, video) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, .5, -.5, -10, 10);

  const tex = new THREE.VideoTexture(video);
  tex.colorSpace = THREE.SRGBColorSpace;
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const uniforms = {
    tVideo: { value: tex }, tBg: { value: blank }, tMask: { value: blank },
    uVanish: { value: 0 }, uHasBg: { value: 0 }, uHasMask: { value: 0 }, uDim: { value: .85 },
    uRects: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uRectHue: { value: [0, 0, 0, 0] }, uRectCount: { value: 0 },
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, depthWrite: false }));
  quad.renderOrder = -1;
  scene.add(quad);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .9, .45, .9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let quality = 'alta', vw = 1, vh = 1;
  function layout() {
    const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight, A = W / H;
    const pr = quality === 'alta' ? Math.min(devicePixelRatio || 1, 2) : quality === 'media' ? 1 : .75;
    renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
    composer.setPixelRatio(pr); composer.setSize(W, H);
    const bs = quality === 'alta' ? 1 : .5;
    bloom.resolution.set(W * bs, H * bs);
    bloom.enabled = quality !== 'leve';
    camera.left = -A / 2; camera.right = A / 2; camera.updateProjectionMatrix();
    const va = (video.videoWidth || 16) / (video.videoHeight || 9);
    if (A > va) { vw = A; vh = A / va; } else { vh = 1; vw = va; } // cover
    quad.scale.set(vw, vh, 1);
  }
  addEventListener('resize', layout);
  video.addEventListener('loadedmetadata', layout);
  video.addEventListener('resize', layout); // celular girou: o vídeo muda de tamanho depois da janela
  layout();

  return {
    scene, camera, renderer,
    // ponto normalizado do vídeo (já espelhado) → mundo
    toScene: p => new THREE.Vector3((p.x - .5) * vw, -(p.y - .5) * vh, 0),
    // tamanho em "altura de vídeo" → mundo
    toSceneLen: l => l * vh,
    // ponto normalizado do vídeo → pixels CSS do canvas (para sobreposições em HTML/SVG)
    toScreen: p => {
      const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight, A = W / H;
      return { x: (((p.x - .5) * vw) / A + .5) * W, y: (.5 + (p.y - .5) * vh) * H };
    },
    // comprimento em alturas de vídeo → pixels CSS
    canvasRect: () => canvas.getBoundingClientRect(),
    toScreenLen: l => l * vh * (canvas.clientHeight || innerHeight),
    get quality() { return quality; },
    setQuality(q) { quality = q; layout(); },
    setBackground(t) { uniforms.tBg.value = t || blank; uniforms.uHasBg.value = t ? 1 : 0; },
    setMask(t) { uniforms.tMask.value = t || blank; uniforms.uHasMask.value = t ? 1 : 0; },
    setVanish(v) { uniforms.uVanish.value = v; },
    setDim(v) { uniforms.uDim.value = v; },
    // até 4 quadrados em negativo: [{ x0, y0, x1, y1, hue }] em coordenadas do vídeo espelhado
    setRects(list) {
      const n = Math.min(4, list.length);
      for (let i = 0; i < n; i++) { const r = list[i]; uniforms.uRects.value[i].set(r.x0, r.y0, r.x1, r.y1); uniforms.uRectHue.value[i] = r.hue || 0; }
      uniforms.uRectCount.value = n;
    },
    render() { composer.render(); },
  };
}
