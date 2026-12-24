// 첫 장면에서 움직이는 것들: 단추의 뒤, 주인공, 횟수를 적는 판, 잔에서 오르는 김.
import * as THREE from 'three';
import { random } from '../util.js';
import { fuse } from '../worker/material.js';
import { createBag } from './bag.js';
import { createFigure } from './figure.js';
import { faceAt } from './hero.js';
import { BAG, BUTTON, PAST } from './opening.js';
import { crayon, drawn, smudge } from './surfaces.js';

// 단추의 뒤. 밤에도 같은 단추다
export function createBack({ T, live, join }) {
  const box = new THREE.Group(),
    blue = new THREE.MeshStandardMaterial({ color: '#1f5eff', map: T.chips, roughness: 0.42 }),
    batten = new THREE.MeshStandardMaterial({ color: '#5f4433', map: T.g1, bumpMap: T.g1, bumpScale: 1.4, roughness: 0.65 }),
    bolt = new THREE.MeshStandardMaterial({ color: '#c99a45', metalness: 1, roughness: 0.3 }),
    spring = new THREE.MeshStandardMaterial({ color: '#b9bcc2', metalness: 0.9, roughness: 0.35 }),
    part = (geometry, material, x, y, z) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      box.add(m);
      return m;
    };
  join([blue, batten, bolt, spring]);
  {
    // 앞면과 같은 둥근 모서리의 파란 덩어리. 앞은 새것처럼 매끈하고 뒤는 널을 덧댔다
    const { w, h } = BUTTON,
      r = 0.2,
      shape = new THREE.Shape(),
      deep = 1.2,
      [x, y] = [w / 2 - 0.02, h / 2 - 0.02];
    shape.moveTo(-x + r, -y);
    shape.lineTo(x - r, -y);
    shape.quadraticCurveTo(x, -y, x, -y + r);
    shape.lineTo(x, y - r);
    shape.quadraticCurveTo(x, y, x - r, y);
    shape.lineTo(-x + r, y);
    shape.quadraticCurveTo(-x, y, -x, y - r);
    shape.lineTo(-x, -y + r);
    shape.quadraticCurveTo(-x, -y, -x + r, -y);
    const body = new THREE.ExtrudeGeometry(shape, {
      depth: deep,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 3,
      curveSegments: 10,
    });
    part(body, blue, 0, h / 2, -deep - 0.06);
    const plank = (sx, sy, px, py, turn = 0) => {
      const g = new THREE.BoxGeometry(sx, sy, 0.05),
        { uv, position: p } = g.attributes;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getY(i) + px, (p.getX(i) + py) * 0.4);
      const m = part(g, batten, px, py, -0.03);
      m.rotation.z = turn;
      return m;
    };
    plank(w - 0.3, h - 0.2, 0, h / 2).position.z = -0.045; // 파랑은 테두리에만 남긴다
    plank(w - 0.3, 0.15, 0, h - 0.17);
    plank(w - 0.3, 0.15, 0, 0.17);
    for (const s of [-1, 1]) plank(0.62, 0.13, s * 1.38, h / 2, (s * Math.PI) / 2).position.z = -0.026;
    plank(1.2, 0.3, 0, h / 2).position.z = -0.012; // 등이 닿는 자리. 닳아서 반들거린다
    for (const [bx, by] of [
      [-1.45, 0.17],
      [1.45, 0.17],
      [-1.45, h - 0.17],
      [1.45, h - 0.17],
      [-0.52, h / 2],
      [0.52, h / 2],
    ]) {
      // prettier-ignore
      const m = part(new THREE.SphereGeometry(0.03, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), bolt, bx, by, 0);
      m.rotation.x = Math.PI / 2;
      m.scale.y = 0.6;
    }
    // 끊어진 용수철의 남은 토막
    for (const s of [-1, 1]) {
      const stub = part(new THREE.TorusGeometry(0.1, 0.02, 8, 24, 5.2), spring, s * 1.12, h / 2, 0.02);
      stub.rotation.z = s;
      stub.rotation.x = 0.2;
    }
    fuse(box);
    box.position.y = BUTTON.y;
  }
  live.add(box);
  return box;
}
// 판에 적힌 횟수
export function createTally({ M, std }) {
  const slate = drawn(1024, 640, () => {}, { repeat: false });
  M.slate = std({ map: slate });
  let written = -1;
  function tally(count) {
    if (count === written) return;
    written = count;
    const c = slate.image.getContext('2d'),
      { width: w, height: h } = slate.image,
      q = random(12);
    c.fillStyle = '#2d3a36';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      c.strokeStyle = `rgb(220 230 224 / ${0.02 + q() * 0.04})`;
      c.lineWidth = 20 + q() * 60;
      c.beginPath();
      const [x, y] = [q() * w, q() * h];
      c.moveTo(x, y);
      c.lineTo(x + (q() - 0.5) * 420, y + (q() - 0.5) * 130);
      c.stroke();
    }
    c.lineCap = 'round';
    const total = Math.min(PAST + count, 5 * 9 * 5),
      cols = 9;
    const mark = (x0, y0, x1, y1, fresh) => {
      for (let k = 0; k < 3; k++) {
        c.strokeStyle = `rgb(246 244 234 / ${fresh ? 0.62 : 0.34})`;
        c.lineWidth = 3 + q() * 4;
        c.beginPath();
        c.moveTo(x0 + (q() - 0.5) * 4, y0 + (q() - 0.5) * 4);
        c.lineTo(x1 + (q() - 0.5) * 4, y1 + (q() - 0.5) * 4);
        c.stroke();
      }
    };
    for (let i = 0; i < total; i++) {
      const group = Math.floor(i / 5),
        x = 54 + (group % cols) * 104 + (q() - 0.5) * 7,
        y = 56 + Math.floor(group / cols) * 114,
        k = i % 5;
      if (k < 4) mark(x + k * 17, y + q() * 7, x + k * 17 + (q() - 0.5) * 8, y + 68, i >= PAST);
      else mark(x - 14, y + 54, x + 66, y + 12, i >= PAST);
    }
    slate.needsUpdate = true;
  }
  return tally;
}

export async function furnishOpening({ T, M, live, pause, std, join }) {
  const tally = createTally({ M, std });
  M.drawing = std({ map: crayon() });
  const box = createBack({ T, live, join });

  // 주인공의 가방. 아침에는 비어 있고, 하루 동안 채워져 마지막 장면에서 같은 자리에 있다
  const own = o => {
      const m = new THREE.MeshStandardMaterial(o);
      join([m]);
      return m;
    },
    bag = createBag(live, own({ color: '#8a7a55', map: T.weave, roughness: 1 }), own({ color: '#5f4433', map: T.g1, roughness: 0.65 }));
  bag.scale.setScalar(0.82);
  bag.position.set(BAG.x, 0, BAG.z);

  await pause();
  const doll = await createFigure(pause);
  live.add(doll.group);
  join(doll.materials);
  // 잔에서 오르는 김
  const steam = [0, 1, 2].map(() => {
    const m = smudge('#ffffff', 0, 0.12, 0.2, { polygonOffset: false });
    live.add(m);
    return m;
  });

  await pause();
  tally(0);
  await pause();

  return {
    dolls: [doll],
    pose(hero, dt, clock) {
      const face = faceAt(hero.depth);
      box.position.z = face;
      box.position.x = Math.sin(clock * 71) * 0.004 * hero.shake;
      doll.pose(hero.body, face);
      tally(hero.chalked);
      const b = hero.bag;
      bag.position.set(b?.x ?? BAG.x, b?.y ?? 0, b?.z ?? BAG.z);
      bag.rotation.set(b?.tilt ?? 0, b?.turn ?? 0.35, 0, 'YXZ');
      steam.forEach((m, i) => {
        const k = (clock * 0.22 + i / 3) % 1;
        m.position.set(3.5 + Math.sin(k * 5 + i * 2) * 0.03, 0.78 + k * 0.34, 0.86);
        m.scale.set(0.5 + k, 0.7 + k * 0.8, 1);
        m.material.opacity = Math.sin(k * Math.PI) * 0.16;
      });
    },
  };
}
