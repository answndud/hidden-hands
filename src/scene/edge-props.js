// 화면의 양 끝에서 밀려드는 벽과, 그것을 막는 두 사람의 모양. 한 벌만 만들어 지금 보이는 방으로 옮겨 다닌다.
import * as THREE from 'three';
import { fuse } from '../worker/material.js';
import { DEEP } from './edge.js';
import { createFigure } from './figure.js';

const TALL = 7.5;

export async function createEdgeProps({ T, cut, pause }) {
  const group = new THREE.Group(),
    wood = new THREE.MeshStandardMaterial({ color: '#8a6446', map: T.g1, bumpMap: T.g1, bumpScale: 1.4, roughness: 0.7 }),
    dark = new THREE.MeshStandardMaterial({ color: '#5a4030', map: T.g2, bumpMap: T.g2, bumpScale: 1.2, roughness: 0.75 }),
    materials = [wood, dark];
  group.visible = false;
  // s쪽 끝의 벽. x=0이 안쪽 면이고 바깥으로 자란다
  const walls = [-1, 1].map((s, i) => {
    const front = DEEP[i],
      wall = new THREE.Group(),
      part = (sx, sy, sz, x, y, z, m) => {
        const g = new THREE.BoxGeometry(sx, sy, sz),
          { uv, position: p } = g.attributes;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + p.getZ(i) + x * 1.7, (p.getY(i) + y) * 0.4);
        const box = new THREE.Mesh(g, m);
        box.position.set(s * x, y, z);
        box.castShadow = box.receiveShadow = true;
        wall.add(box);
      };
    part(0.2, TALL, 0.62, 0.1, TALL / 2 - 0.3, front, wood);
    for (let k = 0; k < 8; k++) part(0.44, TALL, 0.08, 0.42 + k * 0.45, TALL / 2 - 0.3, front + 0.1 - (k % 2) * 0.02, dark);
    for (const y of [0.16, 1.5, 3.1]) part(3.6, 0.2, 0.1, 2, y, front + 0.19, wood);
    fuse(wall);
    group.add(wall);
    return wall;
  });
  await pause();
  const dolls = [
    await createFigure(pause, { hat: '#8d6a52', shirt: '#b7a7c9', star: false, patch: false }),
    await createFigure(pause, { hat: '#8c9dad', shirt: '#cfae8e', star: false, patch: false }),
  ];
  for (const d of dolls) (group.add(d.group), materials.push(...d.materials));
  group.traverse(m => m.material && (m.material.clippingPlanes = cut));
  for (const m of materials) m.envMapRotation && (m.envMapRotation.y = Math.PI);
  return {
    group,
    materials,
    // glow는 그 방의 둘레 빛
    pose(edge, glow) {
      group.visible = edge.busy;
      if (!edge.busy) return;
      for (const m of materials) ((m.envMap = glow.env), (m.envMapIntensity = glow.k));
      edge.sides.forEach((who, i) => {
        walls[i].position.x = who.wall;
        dolls[i].pose(who.body, 0);
      });
    },
  };
}
