// 주인공의 가방과, 남긴 도시락을 싼 보자기. 여러 장면에 같은 것이 나온다.
import * as THREE from 'three';
import { fuse } from '../worker/material.js';

const put = (geometry, material, x, y, z, to) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  to.add(m);
  return m;
};
// 모서리가 둥근 납작한 통
export function tray(w, h, d) {
  const g = new THREE.Shape(),
    r = 0.028,
    [x, y] = [w / 2, d / 2];
  g.moveTo(-x + r, -y);
  g.lineTo(x - r, -y);
  g.quadraticCurveTo(x, -y, x, -y + r);
  g.lineTo(x, y - r);
  g.quadraticCurveTo(x, y, x - r, y);
  g.lineTo(-x + r, y);
  g.quadraticCurveTo(-x, y, -x, y - r);
  g.lineTo(-x, -y + r);
  g.quadraticCurveTo(-x, -y, -x + r, -y);
  const e = new THREE.ExtrudeGeometry(g, { depth: h, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 6 }); // prettier-ignore
  e.rotateX(-Math.PI / 2);
  return e;
}
export function createBundle(to, cloth) {
  const g = new THREE.Group(),
    points = [[0, 0], [0.11, 0.002], [0.145, 0.03], [0.142, 0.07], [0.09, 0.105], [0.03, 0.118], [0.022, 0.13], [0.03, 0.145], [0, 0.15]]; // prettier-ignore
  to.add(g);
  put(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 28), cloth, 0, 0, 0, g).scale.z = 0.72; // prettier-ignore
  for (const k of [-1, 1]) {
    const ear = put(new THREE.SphereGeometry(0.045, 14, 10), cloth, k * 0.055, 0.155, 0, g);
    ear.scale.set(1, 0.42, 0.3);
    ear.rotation.z = k * 0.5;
  }
  return g;
}
// up이면 손에 들어 끈이 위로 선다
export function createBag(to, canvas, dark, up = false) {
  const g = new THREE.Group();
  to.add(g);
  put(tray(0.36, 0.2, 0.17), canvas, 0, 0, 0, g);
  const flap = put(new THREE.BoxGeometry(0.35, 0.012, 0.18), canvas, 0, 0.27, -0.13, g);
  flap.rotation.x = -1.0;
  for (const k of [-1, 1]) put(new THREE.BoxGeometry(0.03, 0.12, 0.012), dark, k * 0.1, 0.13, 0.093, g);
  const strap = new THREE.CatmullRomCurve3((up ? [[-0.17, 0.17, 0], [-0.13, 0.28, 0], [0, 0.34, 0], [0.13, 0.28, 0], [0.17, 0.17, 0]] : [[-0.17, 0.17, 0], [-0.24, 0.07, 0.07], [-0.2, 0.012, 0.2], [0.02, 0.012, 0.27], [0.21, 0.012, 0.19], [0.24, 0.07, 0.06], [0.17, 0.17, 0]]).map(p => new THREE.Vector3(...p))); // prettier-ignore
  put(new THREE.TubeGeometry(strap, 50, 0.013, 6), dark, 0, 0, 0, g);
  fuse(g);
  if (!up) g.rotation.y = 0.35;
  return g;
}
