// Fumaça: partículas macias, cinza-claro, subindo e se abrindo.
import * as THREE from 'three';

const N = 320;
const VERT = `
attribute float aSize, aAlpha, aRot; uniform float uScale;
varying float vAlpha, vRot;
void main(){ vAlpha = aAlpha; vRot = aRot;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  gl_PointSize = aSize * uScale; }`;
const FRAG = `
uniform sampler2D tPuff; varying float vAlpha, vRot;
void main(){
  vec2 p = gl_PointCoord - .5; float c = cos(vRot), s = sin(vRot);
  vec2 uv = vec2(c*p.x - s*p.y, s*p.x + c*p.y) + .5;
  vec4 t = texture2D(tPuff, uv);
  gl_FragColor = vec4(vec3(.86, .88, .9) * t.r, t.a * vAlpha);
}`;

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) { // vários círculos borrados = nuvem irregular
    const x = 64 + (Math.random() - .5) * 50, y = 64 + (Math.random() - .5) * 50, r = 18 + Math.random() * 26;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const v = 200 + Math.random() * 55 | 0;
    grd.addColorStop(0, `rgba(${v},${v},${v},.22)`); grd.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return new THREE.CanvasTexture(c);
}

export function createSmoke(stage) {
  const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N), rot = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute('aRot', new THREE.BufferAttribute(rot, 1));
  const uniforms = { tPuff: { value: puffTexture() }, uScale: { value: 1 } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false }));
  pts.renderOrder = 20; pts.frustumCulled = false; stage.scene.add(pts);
  const ps = [];

  return {
    // some com toda a fumaça na hora (troca de modelo)
    clear() { ps.length = 0; geo.setDrawRange(0, 0); },
    // center: ponto normalizado do vídeo; spread: raio em altura de vídeo
    burst(center, spread = .32) {
      const c = stage.toScene(center), R = stage.toSceneLen(spread);
      for (let i = 0; i < 220; i++) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * R;
        ps.push({ x: c.x + Math.cos(a) * d * .8, y: c.y + Math.sin(a) * d * 1.2, z: 3 + Math.random() * .1,
          vx: Math.cos(a) * (.05 + Math.random() * .25), vy: .08 + Math.random() * .3,
          s: 60 + Math.random() * 120, g: 60 + Math.random() * 120, r: Math.random() * 6, vr: (Math.random() - .5) * 1.5, life: 0, max: 1.3 + Math.random() * .7 });
      }
      while (ps.length > N) ps.shift();
    },
    update(dt) {
      uniforms.uScale.value = stage.renderer.getPixelRatio() * (stage.renderer.domElement.clientHeight / 720);
      let n = 0;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]; p.life += dt;
        if (p.life >= p.max) { ps.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .97; p.vy *= .985; p.r += p.vr * dt;
        const k = p.life / p.max;
        pos.set([p.x, p.y, p.z], n * 3); size[n] = p.s + p.g * k; rot[n] = p.r;
        alpha[n] = Math.min(1, p.life * 8) * (1 - k) * (1 - k); n++;
      }
      geo.setDrawRange(0, n);
      for (const a of ['position', 'aSize', 'aAlpha', 'aRot']) geo.attributes[a].needsUpdate = true;
    },
  };
}
