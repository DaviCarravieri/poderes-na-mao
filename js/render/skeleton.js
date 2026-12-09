// Raio-x das mãos: 21 pontos e as ligações entre eles.
import * as THREE from 'three';

const CONN = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const MAX = 2;

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.35, '#fff'); r.addColorStop(.5, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createSkeleton(stage, color = 0x38c8ff) {
  const linePos = new Float32Array(MAX * CONN.length * 2 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthTest: false }));

  const ptPos = new Float32Array(MAX * 21 * 3);
  const ptGeo = new THREE.BufferGeometry();
  ptGeo.setAttribute('position', new THREE.BufferAttribute(ptPos, 3));
  const points = new THREE.Points(ptGeo, new THREE.PointsMaterial({ color, size: 11, sizeAttenuation: false, map: dotTexture(), transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));

  const group = new THREE.Group(); group.add(lines, points); group.renderOrder = 5;
  stage.scene.add(group);

  return {
    setVisible(v) { group.visible = v; },
    get visible() { return group.visible; },
    update(hands) {
      const n = Math.min(MAX, hands.length);
      let li = 0, pi = 0;
      for (let h = 0; h < n; h++) {
        const w = hands[h].points.map(p => stage.toScene(p));
        for (const [a, b] of CONN) { linePos.set([w[a].x, w[a].y, 1, w[b].x, w[b].y, 1], li); li += 6; }
        for (const p of w) { ptPos.set([p.x, p.y, 1.1], pi); pi += 3; }
      }
      lineGeo.setDrawRange(0, li / 3); ptGeo.setDrawRange(0, pi / 3);
      lineGeo.attributes.position.needsUpdate = true; ptGeo.attributes.position.needsUpdate = true;
      lineGeo.computeBoundingSphere(); ptGeo.computeBoundingSphere();
    },
  };
}
