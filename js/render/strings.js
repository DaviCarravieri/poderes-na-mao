// Cordas na tela: tubos cromados (matcap: reflexo branco, cor do timbre, borda escura),
// em mistura normal para aparecer em câmera clara. Vibram quando tocados.
import * as THREE from 'three';

const SEG = 24;

export function createStringsView(stage) {
  const group = new THREE.Group(); group.renderOrder = 8; stage.scene.add(group);
  const meshes = new Map(); // id → { body }
  let previewMesh = null;

  const curve = (a, b, amp, phase) => {
    const A = stage.toScene(a), B = stage.toScene(b), dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L, pts = [];
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, off = amp * Math.sin(Math.PI * u) * Math.sin(phase);
      pts.push(new THREE.Vector3(A.x + dx * u + nx * off, A.y + dy * u + ny * off, 1.5));
    }
    return new THREE.CatmullRomCurve3(pts);
  };
  const tube = (c, r) => new THREE.TubeGeometry(c, SEG, r, 12, false);

  // matcap = "foto de uma esfera" com a iluminação pronta: o tubo pega a cor pela normal.
  // Centro branco (reflexo), meio na cor do timbre, borda escura: parece cromo/vidro em qualquer fundo.
  const caps = new Map();
  function matcap(color) {
    if (caps.has(color)) return caps.get(color);
    const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'), c = new THREE.Color(color), hex = k => '#' + c.clone().multiplyScalar(k).getHexString();
    g.fillStyle = hex(.18); g.fillRect(0, 0, S, S);
    const r = g.createRadialGradient(S * .42, S * .36, 0, S / 2, S / 2, S / 2);
    r.addColorStop(0, '#ffffff'); r.addColorStop(.16, '#ffffff'); r.addColorStop(.3, hex(1.15));
    r.addColorStop(.62, hex(1)); r.addColorStop(.86, hex(.45)); r.addColorStop(1, hex(.12));
    g.fillStyle = r; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    caps.set(color, t); return t;
  }

  // sem brilho espalhado: em câmera clara ele vira um retângulo pálido (teste das 00h44)
  function make(color, opacity = 1) {
    const body = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshMatcapMaterial({ matcap: matcap(color), transparent: opacity < 1, opacity, depthTest: false, toneMapped: false }));
    body.renderOrder = 9; group.add(body);
    return { body, parts: [body] };
  }
  function shape(m, a, b, amp, phase) {
    m.body.geometry.dispose(); m.body.geometry = tube(curve(a, b, amp, phase), stage.toSceneLen(.0075));
  }
  function drop(m) { group.remove(...m.parts); for (const x of m.parts) { x.geometry.dispose(); x.material.dispose(); } }

  return {
    setVisible(v) { group.visible = v; },
    // list: [{ id, a, b, color, pluckAt }], preview: { a, b, color } | null
    sync(list, preview, nowMs) {
      const alive = new Set(list.map(s => s.id));
      for (const [id, m] of meshes) if (!alive.has(id)) { drop(m); meshes.delete(id); }
      for (const s of list) {
        let m = meshes.get(s.id);
        const age = s.pluckAt >= 0 ? (nowMs - s.pluckAt) / 1000 : 99;
        const vib = age < .6;
        if (!m) { m = make(s.color); meshes.set(s.id, m); m.still = false; }
        if (vib || !m.still) {
          const amp = vib ? stage.toSceneLen(.025) * Math.exp(-age * 6) : 0;
          shape(m, s.a, s.b, amp, age * 70);
          m.still = !vib;
        }
      }
      if (preview) {
        if (!previewMesh) previewMesh = make(preview.color, .5);
        shape(previewMesh, preview.a, preview.b, 0, 0);
      } else if (previewMesh) { drop(previewMesh); previewMesh = null; }
    },
    clear() { for (const m of meshes.values()) drop(m); meshes.clear(); if (previewMesh) { drop(previewMesh); previewMesh = null; } },
  };
}
