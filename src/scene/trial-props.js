// 세 번째 장면에서 움직이는 것들: 활자, 수레와 손잡이, 장대에 단 체크 표시, 네 사람.
import * as THREE from 'three';
import { fuse } from '../worker/material.js';
import { createBag, createBundle } from './bag.js';
import { createFigure } from './figure.js';
import { drawn } from './surfaces.js';
import { CELLS, CHECK, TRACK } from './trial.js';

const GRID = 8, // 활자 그림 한 장에 담는 글자: 8 × 8
  MOST = 60, // 한꺼번에 그리는 활자
  SIDE = 0.45, // 활자의 크기
  THICK = 0.1;

export async function furnishTrial({ T, live, own, join, pause }) {
  const blue = own({ color: '#1f5eff', map: T.chips, roughness: 0.42 }),
    wood = own({ color: '#a98058', map: T.g1, bumpMap: T.g1, bumpScale: 1.2, roughness: 0.65 }),
    dark = own({ color: '#5f4433', map: T.g1, bumpMap: T.g1, bumpScale: 1.4, roughness: 0.65 }),
    iron = own({ color: '#5a5c62', map: T.chips, metalness: 0.7, roughness: 0.5 }),
    brass = own({ color: '#d2a24a', metalness: 1, roughness: 0.28 });
  const add = (geometry, material, x = 0, y = 0, z = 0, to = live) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    to.add(m);
    return m;
  };
  const group = (to = live) => {
    const g = new THREE.Group();
    to.add(g);
    return g;
  };
  const block = (w, h, d, material, x, y, z, to) => {
    const g = new THREE.BoxGeometry(w, h, d),
      { uv, position: p } = g.attributes,
      tall = h > w;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (tall ? p.getX(i) : p.getY(i)) + p.getZ(i) + x, (tall ? p.getY(i) : p.getX(i)) * 0.4 + y);
    return add(g, material, x, y, z, to);
  };
  const lathe = (points, around = 28) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), around); // prettier-ignore

  /* ---------- 활자. 몇 개든 한 번에 그린다 ---------- */
  await pause();
  const S = 1024 / GRID,
    slots = new Map(), // 글자마다 그림의 몇 번째 칸인가
    sheet = drawn(1024, 1024, (c, w) => {
      c.fillStyle = '#f1e7d2';
      c.fillRect(0, 0, w, w);
    }, { repeat: false }), // prettier-ignore
    ink = sheet.image.getContext('2d');
  const carve = (slot, ch) => {
    const x = (slot % GRID) * S,
      y = Math.floor(slot / GRID) * S;
    ink.save();
    ink.beginPath();
    ink.rect(x, y, S, S);
    ink.clip();
    ink.fillStyle = '#f1e7d2';
    ink.fillRect(x, y, S, S);
    ink.globalAlpha = 0.45;
    ink.drawImage(T.g1.image, (slot * 97) % 300, (slot * 53) % 300, 260, 260, x, y, S, S);
    ink.globalAlpha = 1;
    // 앞면에서 바로 읽히는 글자이므로 뒤에서는 좌우가 바뀐다
    ink.translate(x + S / 2, y + S / 2);
    ink.scale(-1, 1);
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.font = `800 ${S * 0.72}px Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
    ink.fillStyle = 'rgb(255 255 255 / 0.8)';
    ink.fillText(ch, 1.5, 6);
    ink.fillStyle = '#1b1e28';
    ink.fillText(ch, 0, 4);
    ink.restore();
    sheet.needsUpdate = true;
  };
  carve(0, '');
  // 자리가 모자라면 지금 쓰지 않는 글자를 지우고 새긴다
  const slotOf = (ch, tiles) => {
    let slot = slots.get(ch);
    if (slot !== undefined) return slot;
    slot = slots.size + 1;
    if (slot >= GRID * GRID) {
      const [old] = [...slots].find(([c]) => !tiles.some(t => t.ch === c));
      slot = slots.get(old);
      slots.delete(old);
    }
    slots.set(ch, slot);
    carve(slot, ch);
    return slot;
  };
  const shape = new THREE.Shape(),
    [h, r] = [SIDE / 2 - 0.012, 0.045];
  shape.moveTo(-h + r, -h);
  shape.lineTo(h - r, -h);
  shape.quadraticCurveTo(h, -h, h, -h + r);
  shape.lineTo(h, h - r);
  shape.quadraticCurveTo(h, h, h - r, h);
  shape.lineTo(-h + r, h);
  shape.quadraticCurveTo(-h, h, -h, h - r);
  shape.lineTo(-h, -h + r);
  shape.quadraticCurveTo(-h, -h, -h + r, -h);
  const body = new THREE.ExtrudeGeometry(shape, { depth: THICK - 0.024, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 4 }); // prettier-ignore
  body.translate(0, 0, -(THICK - 0.024) / 2);
  {
    // 넓은 면에는 글자를, 옆면에는 칸의 빈 귀퉁이를 입힌다
    const { position: p, normal: n, uv } = body.attributes;
    for (let i = 0; i < uv.count; i++) {
      const flat = Math.abs(n.getZ(i)) > 0.9,
        side = Math.sign(n.getZ(i)) || 1;
      uv.setXY(
        i,
        flat ? 0.5 + (p.getX(i) / SIDE) * 0.94 * side : 0.05,
        flat ? 0.5 + (p.getY(i) / SIDE) * 0.94 : 0.05 + (p.getY(i) + h) * 0.05,
      );
    }
  }
  const slot = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  body.setAttribute('slot', slot);
  // 주인공의 가방. 점심에 남긴 도시락이 들어 있다
  const bag = createBag(live, own({ color: '#8a7a55', map: T.weave, roughness: 1 }), dark);
  bag.position.set(-0.5, 0, 1.75);
  createBundle(bag, own({ color: '#b84a3c', map: T.cloth, roughness: 0.9 })).position.set(0.01, 0.12, 0);

  const type = own({ map: sheet, roughness: 0.62 });
  type.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 slot;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + slot) / ${GRID}.0;`);
  };
  type.customProgramCacheKey = () => 'type';
  const pieces = new THREE.InstancedMesh(body, type, MOST),
    one = new THREE.Object3D();
  one.rotation.order = 'YXZ';
  pieces.castShadow = pieces.receiveShadow = true;
  pieces.frustumCulled = false;
  pieces.count = 1; // 처음부터 한 번 그려 두어, 첫 글자를 칠 때 멈추지 않는다
  one.position.set(0, -4, -3);
  one.updateMatrix();
  pieces.setMatrixAt(0, one.matrix);
  live.add(pieces);

  /* ---------- 수레 ---------- */
  await pause();
  const cart = group(),
    bed = group(cart);
  for (const z of [-0.19, 0, 0.19]) block(0.56, 0.045, 0.18, wood, -0.08, 0.2, z, bed);
  for (const x of [-0.3, 0.14]) block(0.05, 0.06, 0.56, dark, x, 0.155, 0, bed);
  // 무거워 보이는 쇠추를 쌓았다
  for (const [r0, y, tall] of [[0.2, 0.225, 0.11], [0.165, 0.34, 0.1], [0.125, 0.445, 0.09]]) add(lathe([[0, 0], [r0 - 0.012, 0], [r0, 0.012], [r0, tall - 0.012], [r0 - 0.012, tall], [0, tall]], 30), iron, -0.12, y, 0.02, bed); // prettier-ignore
  add(new THREE.TorusGeometry(0.045, 0.014, 8, 18), iron, -0.12, 0.575, 0.02, bed);
  // 손잡이 틀: 일꾼은 가로대를 잡는다
  for (const z of [-0.21, 0.21]) {
    const leg = block(0.035, 0.36, 0.035, dark, 0.175, 0.36, z, bed);
    leg.rotation.z = -0.13;
  }
  const grip = new THREE.CylinderGeometry(0.019, 0.019, 0.5, 12);
  grip.rotateX(Math.PI / 2);
  add(grip, wood, 0.2, 0.5, 0, bed);
  // 종이의 틈으로 나가는 파란 손잡이. 앞면에서 보이는 것은 이것뿐이다
  block(0.055, 0.98, 0.055, dark, 0, 0.69, -0.23, bed);
  const arm = new THREE.CylinderGeometry(0.03, 0.03, 0.32, 14);
  arm.rotateX(Math.PI / 2);
  add(arm, iron, 0, TRACK.y, -0.37, bed);
  const knob = lathe(
    [
      [0, 0],
      [0.15, 0],
      [0.17, 0.02],
      [0.17, 0.045],
      [0.15, 0.07],
      [0, 0.075],
    ],
    36,
  );
  knob.rotateX(Math.PI / 2);
  add(knob, blue, 0, TRACK.y, -0.55, bed);
  fuse(bed);
  const wheels = [-0.26, 0.11].map(x => {
    const w = group(cart),
      g = lathe([[0, -0.022], [0.075, -0.022], [0.082, -0.03], [0.1, -0.03], [0.1, 0.03], [0.082, 0.03], [0.075, 0.022], [0, 0.022]], 22); // prettier-ignore
    g.rotateX(Math.PI / 2);
    for (const z of [-0.2, 0.2]) {
      add(g.clone(), iron, 0, 0, z, w);
      for (const a of [0, 1, 2, 3])
        add(new THREE.SphereGeometry(0.013, 8, 6), brass, Math.cos(a * 1.571) * 0.05, Math.sin(a * 1.571) * 0.05, z + 0.024, w);
    }
    w.position.set(x, 0.135, 0);
    return fuse(w);
  });
  cart.position.z = TRACK.z;

  /* ---------- 장대에 단 체크 표시 ---------- */
  await pause();
  const mast = group(),
    face = own({
      color: '#ffffff',
      roughness: 0.5,
      map: drawn(256, 256, (c, w) => {
        c.fillStyle = '#1f5eff';
        c.fillRect(0, 0, w, w);
        c.strokeStyle = '#ffffff';
        c.lineWidth = 30;
        c.lineCap = c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(w * 0.75, w * 0.53);
        c.lineTo(w * 0.57, w * 0.7);
        c.lineTo(w * 0.26, w * 0.32);
        c.stroke();
      }, { repeat: false }),
    }); // prettier-ignore
  add(new THREE.BoxGeometry(CHECK.size, CHECK.size, 0.035), face, 0, 0, 0.075, mast);
  block(CHECK.size + 0.05, 0.035, 0.05, wood, 0, -CHECK.size / 2 - 0.012, 0.075, mast);
  const elbow = new THREE.CylinderGeometry(0.017, 0.017, CHECK.z - 0.07, 10);
  elbow.rotateX(Math.PI / 2);
  add(elbow, iron, 0, -CHECK.size / 2 - 0.03, CHECK.z / 2 + 0.035, mast);
  add(new THREE.CylinderGeometry(0.019, 0.019, 0.5, 12), wood, 0, -CHECK.size / 2 - 0.28, CHECK.z, mast);
  fuse(mast);

  /* ---------- 네 사람 ---------- */
  await pause();
  // 나르는 이와 미는 이는 관제실에서 본 두 사람이다
  const dolls = [
    await createFigure(pause),
    await createFigure(pause, { hat: '#f3efe4', shirt: '#b9c6b4', star: false, patch: false }),
    await createFigure(pause, { hat: '#f08a3c', shirt: '#dccb9a', star: false, patch: false }),
    await createFigure(pause, { hat: '#7f9a78', shirt: '#d8bfa4', star: false, patch: false }),
  ];
  for (const d of dolls) (live.add(d.group), join(d.materials));

  function pose(gang) {
    [gang.hero, gang.porter, gang.pusher, gang.holder].forEach((who, i) => dolls[i].pose(who.body, 0));
    const { tiles } = gang;
    pieces.count = Math.max(1, Math.min(MOST, tiles.length));
    for (let i = 0; i < Math.min(MOST, tiles.length); i++) {
      const t = tiles[i],
        k = slotOf(t.ch, tiles);
      slot.setXY(i, k % GRID, GRID - 1 - Math.floor(k / GRID));
      one.position.set(t.x, t.y, t.z);
      // 바닥에 누운 활자가 서로 겹쳐 깜빡이지 않게 조금씩 띄운다
      if (t.state === 'floor') one.position.y += (i % 9) * 0.004;
      one.rotation.set(t.rx, 0, t.rz);
      one.updateMatrix();
      pieces.setMatrixAt(i, one.matrix);
    }
    if (tiles.length) pieces.instanceMatrix.needsUpdate = slot.needsUpdate = true;
    cart.position.x = gang.cart;
    for (const w of wheels) w.rotation.z = -gang.cart / 0.1;
    const jolt = gang.shake * 0.01;
    bed.position.y = Math.min(0.03, Math.abs(gang.speed) * 0.004) * Math.abs(Math.sin(gang.cart * 21)) + jolt;
    mast.position.set(CHECK.x, gang.plate, 0);
  }
  return { dolls, pose };
}
