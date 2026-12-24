// 첫 장면에서 움직이는 것들: 파란 획의 뒤, 주인공, 받침대로 괴는 막대, 횟수를 적는 판, 가방, 잔에서 오르는 김.
import * as THREE from 'three';
import { fuse } from '../worker/material.js';
import { createBag } from './bag.js';
import { createFigure } from './figure.js';
import { faceAt } from './hero.js';
import { LAYOUTS } from './letters.js';
import { BAG } from './opening.js';
import { crayon, smudge } from './surfaces.js';
import { createTally } from './workshop-props.js';

const { h: HIGH, y: LOW } = LAYOUTS.wide.strokes.bar;

// 파란 가로획. 앞은 매끈한 덩어리고 뒤는 널을 덧댔다. 획의 한가운데가 원점이다. at은 세로 띠장의 자리
export function createBar({ T, live, join }, { w: WIDE, h: HIGH }, at = [-3.1, -1.9, -0.7, 0.7, 1.9, 3.1]) {
  const bar = new THREE.Group(),
    blue = new THREE.MeshStandardMaterial({ color: '#1f5eff', map: T.chips, roughness: 0.42 }),
    batten = new THREE.MeshStandardMaterial({ color: '#8a6647', map: T.g1, bumpMap: T.g1, bumpScale: 1.2, roughness: 0.7 }),
    dark = new THREE.MeshStandardMaterial({ color: '#5f4433', map: T.g1, bumpMap: T.g1, bumpScale: 1.4, roughness: 0.65 }),
    bolt = new THREE.MeshStandardMaterial({ color: '#c99a45', metalness: 1, roughness: 0.3 }),
    spring = new THREE.MeshStandardMaterial({ color: '#b9bcc2', metalness: 0.9, roughness: 0.35 }),
    deep = 1.2, // 밀려 나와도 뒤가 비지 않게 깊다
    part = (geometry, material, x, y, z) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      bar.add(m);
      return m;
    };
  join([blue, batten, dark, bolt, spring]);
  const shape = new THREE.Shape(),
    [x, y] = [WIDE / 2 - 0.015, HIGH / 2 - 0.015];
  shape.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y);
  part(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), blue, 0, 0, -deep - 0.05); // prettier-ignore
  let seed = 0;
  const plank = (material, sx, sy, px, py, z, turn = 0) => {
    const g = new THREE.BoxGeometry(sx, sy, 0.05),
      { uv, position: p } = g.attributes,
      shift = (seed += 0.37);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, sx > sy ? p.getY(i) + shift : p.getX(i) + shift, (sx > sy ? p.getX(i) : p.getY(i)) * 0.4 + shift); // prettier-ignore
    const m = part(g, material, px, py, z);
    m.rotation.z = turn;
    return m;
  };
  // 누인 널 석 장에 세로 띠장을 대고 못을 박았다. 파랑은 테두리에만 남는다
  const row = (HIGH - 0.24) / 3;
  for (const i of [-1, 0, 1]) plank(batten, WIDE - 0.24, row - 0.014, 0, i * row, -0.04);
  for (const px of at) {
    plank(dark, 0.17, HIGH - 0.28, px, 0, -0.012);
    for (const py of [-row, 0, row]) {
      const m = part(new THREE.SphereGeometry(0.03, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), bolt, px, py, 0.012);
      m.rotation.x = Math.PI / 2;
      m.scale.y = 0.6;
    }
  }
  // 끊어진 용수철의 남은 토막
  for (const s of [-1, 1]) {
    const stub = part(new THREE.TorusGeometry(0.11, 0.022, 8, 24, 5.2), spring, s * (WIDE / 2 - 1), 0.02, 0.03);
    stub.rotation.z = s;
    stub.rotation.x = 0.2;
  }
  fuse(bar);
  bar.name = 'bar';
  live.add(bar);
  return bar;
}

export async function furnishOpening({ T, M, live, pause, std, join }) {
  const tally = createTally({ M, std });
  M.drawing = std({ map: crayon() });
  const bar = createBar({ T, live, join }, LAYOUTS.wide.strokes.bar);

  // 주인공의 가방. 아침에는 비어 있고, 하루 동안 채워져 마지막 장면에서 같은 자리에 있다
  const own = o => {
      const m = new THREE.MeshStandardMaterial(o);
      join([m]);
      return m;
    },
    bag = createBag(live, own({ color: '#8a7a55', map: T.weave, roughness: 1 }), own({ color: '#5f4433', map: T.g1, roughness: 0.65 }));
  bag.scale.setScalar(0.82);
  bag.position.set(BAG.x, 0, BAG.z);

  // 자리를 비울 때 대신 괴어 두는 막대. 평소에는 바닥에 누워 있다
  const pole = new THREE.Group(),
    wood = own({ color: '#a57b52', map: T.g1, roughness: 0.75 }),
    stick = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.74, 0.085), wood),
    pad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.13), wood);
  stick.position.y = 0.37;
  pad.position.y = 0.76;
  pole.add(stick, pad);
  for (const m of [stick, pad]) m.castShadow = m.receiveShadow = true;
  live.add(pole);
  const lying = { p: new THREE.Vector3(0.75, 0.05, 1.0), r: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.97, 0, 0.24).normalize()) }, // prettier-ignore
    wedged = { p: new THREE.Vector3(0.44, 0, 0.62), r: new THREE.Quaternion() };
  wedged.r.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-0.06, LOW - 0.02, -0.42).normalize());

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
      const { x, y, tilt } = hero.sway.strokes.bar;
      bar.position.set(-x + Math.sin(clock * 71) * 0.004 * hero.shake, LOW + HIGH / 2 + y, face);
      bar.rotation.z = tilt;
      pole.position.lerpVectors(lying.p, wedged.p, hero.prop);
      pole.position.y += Math.sin(hero.prop * Math.PI) * 0.12;
      pole.quaternion.slerpQuaternions(lying.r, wedged.r, hero.prop);
      doll.pose(hero.body, face);
      tally(hero.chalked);
      const b = hero.bag;
      bag.position.set(b?.x ?? BAG.x, b?.y ?? 0, b?.z ?? BAG.z);
      bag.rotation.set(b?.tilt ?? 0, b?.turn ?? 0.35, 0, 'YXZ');
      steam.forEach((m, i) => {
        const k = (clock * 0.22 + i / 3) % 1;
        m.position.set(5.15 + Math.sin(k * 5 + i * 2) * 0.03, 0.78 + k * 0.34, 0.82);
        m.scale.set(0.5 + k, 0.7 + k * 0.8, 1);
        m.material.opacity = Math.sin(k * Math.PI) * 0.16;
      });
    },
  };
}
