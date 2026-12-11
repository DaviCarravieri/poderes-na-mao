// Energy Blast em Three.js: bola de energia na carga, feixe (ou clarão frontal) no disparo.
import * as THREE from 'three';

const NOISE = `
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 4; i++){ s += a*n(p); p *= 2.03; a *= .5; } return s; }`;
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;

const ORB = `${NOISE}
uniform float uTime, uPower; uniform vec3 uColor; varying vec2 vUv;
void main(){
  vec2 p = vUv*2.-1.; float r = length(p), a = atan(p.y, p.x);
  float swirl = fbm(vec2(a*2. + uTime*3., r*4. - uTime*5.));
  float core = smoothstep(.45, 0., r);
  float halo = exp(-r*r*5.) * (.55 + .7*swirl);
  float edge = smoothstep(.05, 0., abs(r - .42 - .05*swirl)) * .6;
  vec3 col = uColor*(halo + edge)*1.6 + vec3(1.)*pow(core, 2.)*1.8;
  float alpha = clamp(halo + core + edge, 0., 1.) * smoothstep(1., .7, r);
  gl_FragColor = vec4(col * uPower, alpha * uPower);
}`;

const RAY = `${NOISE}
uniform float uTime, uPower, uLen; uniform vec3 uColor; varying vec2 vUv;
void main(){
  float y = vUv.y*2.-1.;                         // -1..1 através do feixe
  float x = vUv.x * uLen;                         // distância ao longo do feixe
  float wob = (fbm(vec2(x*6. - uTime*14., uTime*2.)) - .5) * .35;
  float d = abs(y + wob*.4);
  float core = exp(-d*d*60.);
  float body = exp(-d*d*7.) * (.6 + .8*fbm(vec2(x*3. - uTime*18., y*3.)));
  float streak = smoothstep(.75, 1., fbm(vec2(x*1.5 - uTime*25., y*9.))) * exp(-d*d*4.);
  float start = smoothstep(0., .04, vUv.x);
  vec3 col = uColor*(body*1.4 + streak*1.2) + vec3(1.)*core*2.2;
  gl_FragColor = vec4(col * uPower * start, clamp(body + core, 0., 1.) * uPower * start);
}`;

const FLASH = `${NOISE}
uniform float uTime, uPower, uAge; uniform vec3 uColor; varying vec2 vUv;
void main(){
  vec2 p = vUv*2.-1.; float r = length(p), a = atan(p.y, p.x);
  float rays = pow(fbm(vec2(a*6., uTime*4. - r*3.)), 2.) * exp(-r*1.6);
  float glow = exp(-r*r*3.5);
  float ring = 0.;
  for(int i = 0; i < 3; i++){ float rr = fract(uAge*.9 + float(i)/3.); ring += smoothstep(.03, 0., abs(r - rr)) * (1.-rr); }
  vec3 col = uColor*(glow*.8 + rays*1.6 + ring*1.1) + vec3(1.)*pow(glow, 6.)*1.3;
  gl_FragColor = vec4(col * uPower, clamp(glow*.7 + rays + ring, 0., 1.) * uPower);
}`;

function mat(frag, color, extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uColor: { value: new THREE.Color(color) }, ...extra },
  });
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createBeam(stage, color = 0x38c8ff) {
  const orb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(ORB, color));
  const rayGeo = new THREE.PlaneGeometry(1, 1); rayGeo.translate(.5, 0, 0);
  const ray = new THREE.Mesh(rayGeo, mat(RAY, color, { uLen: { value: 1 } }));
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(FLASH, color, { uAge: { value: 0 } }));
  for (const [m, z] of [[ray, 2], [flash, 2.1], [orb, 2.2]]) { m.position.z = z; m.renderOrder = 10; m.visible = false; stage.scene.add(m); }

  // faíscas sugadas para a bola durante a carga
  const N = 160, pos = new Float32Array(N * 3), sparks = [];
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sp = new THREE.Points(sGeo, new THREE.PointsMaterial({ color, size: 4, sizeAttenuation: false, transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
  sp.renderOrder = 11; stage.scene.add(sp);

  let firingSince = -1, orbPos = null, shake = 0;
  const cam = stage.camera, camBase = cam.position.clone();

  return {
    // some com tudo na hora (troca de modelo): bola, raio, clarão e faíscas
    clear() {
      for (const m of [orb, ray, flash]) m.visible = false;
      sparks.length = 0; sGeo.setDrawRange(0, 0); orbPos = null; firingSince = -1; shake = 0;
      cam.position.copy(camBase);
    },
    update(b, dt, nowMs) {
      const t = nowMs / 1000;
      for (const m of [orb, ray, flash]) m.material.uniforms.uTime.value = t;
      const target = b.origin ? stage.toScene(b.origin) : null;
      if (target) orbPos = orbPos ? orbPos.lerp(target, Math.min(1, dt * 18)) : target.clone();

      // carga: bola cresce com a carga
      const charging = b.phase === 'charging' || b.phase === 'charged';
      orb.visible = charging && b.charge > .02 && !!orbPos;
      if (orb.visible) {
        const r = stage.toSceneLen(.03 + .09 * b.charge) * (1 + .06 * Math.sin(t * 30) * b.charge);
        orb.position.set(orbPos.x, orbPos.y, 2.2); orb.scale.set(r * 2.4, r * 2.4, 1);
        orb.material.uniforms.uPower.value = .5 + .7 * b.charge;
        if (Math.random() < b.charge * 1.5) {
          const a = Math.random() * Math.PI * 2, d = r * (2 + Math.random() * 3);
          sparks.push({ x: orbPos.x + Math.cos(a) * d, y: orbPos.y + Math.sin(a) * d, life: 1 });
        }
      }

      // disparo
      const firing = b.phase === 'firing' && !!orbPos;
      if (firing && firingSince < 0) { firingSince = t; shake = 1; }
      if (!firing) firingSince = -1;
      const age = firing ? t - firingSince : 0;
      const grow = smooth(0, .25, age);
      const planar = Math.hypot(b.aim.x, b.aim.y), front = Math.abs(b.aim.z);
      const wFront = smooth(.55, .85, front), wSide = 1 - wFront;

      ray.visible = firing && wSide > .02;
      if (ray.visible) {
        const ang = Math.atan2(-b.aim.y, b.aim.x) + (planar < 1e-3 ? 0 : 0);
        const len = 4 * grow, w = stage.toSceneLen(.13) * (1 + .08 * Math.sin(t * 40));
        ray.position.set(orbPos.x, orbPos.y, 2); ray.rotation.z = ang; ray.scale.set(len, w, 1);
        ray.material.uniforms.uLen.value = len; ray.material.uniforms.uPower.value = wSide * (.8 + .4 * grow);
      }
      flash.visible = firing;
      if (flash.visible) {
        const size = stage.toSceneLen(.3) + wFront * .85 * grow;
        flash.position.set(orbPos.x, orbPos.y, 2.1); flash.scale.set(size, size, 1);
        flash.material.uniforms.uAge.value = age; flash.material.uniforms.uPower.value = .35 + .4 * wFront;
      }

      // tremor no começo do disparo
      shake *= Math.exp(-dt * 6);
      const amp = .006 * shake;
      cam.position.set(camBase.x + (Math.random() - .5) * amp * 2, camBase.y + (Math.random() - .5) * amp * 2, camBase.z);

      let n = 0;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.life -= dt * 2.5;
        if (s.life <= 0 || !orbPos) { sparks.splice(i, 1); continue; }
        s.x += (orbPos.x - s.x) * Math.min(1, dt * 7); s.y += (orbPos.y - s.y) * Math.min(1, dt * 7);
        if (n < N) pos.set([s.x, s.y, 2.3], n++ * 3);
      }
      sGeo.setDrawRange(0, n); sGeo.attributes.position.needsUpdate = true; sGeo.computeBoundingSphere();
    },
  };
}
