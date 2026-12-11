// Cordas na tela: tubos brilhantes na cor do timbre, que vibram quando tocados.
import * as THREE from 'three';

const SEG = 24;

export function createStringsView(stage) {
  const group = new THREE.Group(); group.renderOrder = 8; stage.scene.add(group);
  const meshes = new Map(); // id → { core, glow }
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
  const tube = (c, r) => new THREE.TubeGeometry(c, SEG, r, 6, false);
  const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, blending: THREE.AdditiveBlending });

  function make(color, opacity = 1) {
    const core = new THREE.Mesh(new THREE.BufferGeometry(), mat(0xffffff, .9 * opacity));
    const glow = new THREE.Mesh(new THREE.BufferGeometry(), mat(color, .55 * opacity));
    core.renderOrder = glow.renderOrder = 8; group.add(glow, core);
    return { core, glow };
  }
  function shape(m, c) {
    const r = stage.toSceneLen(.004);
    m.core.geometry.dispose(); m.core.geometry = tube(c, r);
    m.glow.geometry.dispose(); m.glow.geometry = tube(c, r * 3.2);
  }
  function drop(m) { group.remove(m.core, m.glow); m.core.geometry.dispose(); m.glow.geometry.dispose(); m.core.material.dispose(); m.glow.material.dispose(); }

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
          shape(m, curve(s.a, s.b, amp, age * 70));
          m.still = !vib;
        }
        m.glow.material.opacity = .55 + (vib ? .35 * Math.exp(-age * 4) : 0);
      }
      if (preview) {
        if (!previewMesh) previewMesh = make(preview.color, .5);
        shape(previewMesh, curve(preview.a, preview.b, 0, 0));
      } else if (previewMesh) { drop(previewMesh); previewMesh = null; }
    },
    clear() { for (const m of meshes.values()) drop(m); meshes.clear(); if (previewMesh) { drop(previewMesh); previewMesh = null; } },
  };
}
