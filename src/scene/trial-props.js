// 세 번째 장면에서 움직이는 것들: 키의 세 배나 되는 글자판, 커다란 ㅇ을 실은 수레, 장대에 단 체크 표시, 네 사람.
import * as THREE from 'three';
import { fuse } from '../worker/material.js';
import { createBag, createBundle } from './bag.js';
import { createFigure } from './figure.js';
import { drawn } from './surfaces.js';
import { LAYOUTS, TICK } from './trial-letters.js';

const MOST = 14, // 한꺼번에 그리는 글자판과 글자 그림
  THICK = 0.06;

export async function furnishTrial({ T, def, live, own, join, pause }) {
  const { CELLS, CHECK, LADDER, PILE, TRACK, base } = def.place,
    { level } = LAYOUTS[def.kind].strokes;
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

  /* ---------- 글자판. 앞은 검은 판에 흰 글자, 뒤는 널에 먹으로 비쳐 쓴 글자다 ---------- */
  await pause();
  const [w, h] = [CELLS.w - 0.06, CELLS.h - 0.06],
    PX = Math.round(Math.min(448, 400 / Math.max(w / h, 1)) / h), // 길이 1의 점 수
    [cw, ch] = [Math.round(w * PX), Math.round(h * PX)],
    { stretch } = LAYOUTS[def.kind],
    size = LAYOUTS[def.kind].size * PX,
    face = async text => {
      await document.fonts?.load("900 40px 'Pretendard Black'", text).catch(() => {});
    };
  await face('아무말');
  // 그림 한 장의 왼쪽 반은 뒤, 오른쪽 반은 앞이다
  const sheets = Array.from({ length: MOST }, () => {
      const map = drawn(cw * 2, ch, () => {}, { repeat: false });
      return { map, ch: null, used: 0, material: own({ map, roughness: 0.6 }) };
    }),
    write = (c, text, x, color) => {
      c.font = `900 ${size}px 'Pretendard Black', Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = c.measureText('가');
      c.fillStyle = color;
      c.save();
      c.translate(x, ch / 2);
      c.scale(1, stretch);
      c.fillText(text, 0, (up - down) / 2);
      c.restore();
    },
    carve = (sheet, text) => {
      const c = sheet.map.image.getContext('2d'),
        k = text.codePointAt(0) % 7;
      c.setTransform(1, 0, 0, 1, 0, 0);
      // 뒤: 세로 널 넉 장
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ['#c69c6d', '#b98c5f', '#cda679', '#bd9366'][(i + k) % 4];
        c.fillRect((i * cw) / 4, 0, cw / 4 + 1, ch);
      }
      c.globalAlpha = 0.5;
      c.globalCompositeOperation = 'multiply';
      c.drawImage(T.g1.image, k * 24, 0, 340, 760, 0, 0, cw, ch);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.save();
      c.beginPath();
      c.rect(0, 0, cw, ch);
      c.clip();
      c.translate(cw, 0);
      c.scale(-1, 1);
      write(c, text, cw / 2, '#1b1a1c');
      c.restore();
      c.globalAlpha = 0.16;
      c.drawImage(T.g1.image, 60, 0, 340, 760, 0, 0, cw, ch);
      c.globalAlpha = 0.75;
      c.fillStyle = '#3a271a';
      for (let i = 1; i < 4; i++) c.fillRect((i * cw) / 4 - 1, 0, 2, ch);
      c.globalAlpha = 1;
      // 앞
      c.save();
      c.beginPath();
      c.rect(cw, 0, cw, ch);
      c.clip();
      c.fillStyle = '#15171d';
      c.fillRect(cw, 0, cw, ch);
      write(c, text, cw * 1.5, '#f2efe8');
      c.globalAlpha = 0.13;
      c.drawImage(T.g1.image, cw, 0, cw, ch);
      c.restore();
      sheet.ch = text;
      sheet.map.needsUpdate = true;
    };
  let turn = 0;
  // 자리가 모자라면 가장 오래 쓰지 않은 그림을 지우고 새로 쓴다
  const sheetOf = text => {
    let sheet = sheets.find(s => s.ch === text);
    if (!sheet) carve((sheet = sheets.reduce((a, b) => (b.used < a.used ? b : a))), text);
    sheet.used = turn;
    return sheet;
  };
  const plate = new THREE.BoxGeometry(w, h, THICK);
  {
    const { uv, normal: n } = plate.attributes;
    for (let i = 0; i < uv.count; i++) {
      const z = n.getZ(i);
      uv.setXY(i, z > 0.5 ? uv.getX(i) / 2 : z < -0.5 ? 0.5 + uv.getX(i) / 2 : 0.505, Math.abs(z) > 0.5 ? uv.getY(i) : 0.01);
    }
  }
  // 뒤에 덧댄 띠장과 못. 글자판마다 한 벌이고 한 번에 그린다
  const back = new THREE.Group(),
    deep = THICK / 2 + 0.022;
  for (const k of [-1, 1]) {
    block(w - 0.02, 0.11, 0.045, dark, 0, k * (h / 2 - 0.07), deep, back);
    block(0.09, h - 0.24, 0.045, dark, k * (w / 2 - 0.055), 0, deep, back);
    for (const x of [-0.36, -0.12, 0.12, 0.36])
      add(new THREE.SphereGeometry(0.02, 8, 5), brass, x * w, k * (h / 2 - 0.07), deep + 0.024, back);
  }
  fuse(back);
  const slats = back.children.map(m => {
      const i = new THREE.InstancedMesh(m.geometry, m.material, MOST);
      i.castShadow = i.receiveShadow = true;
      i.frustumCulled = false;
      live.add(i);
      return i;
    }),
    plates = Array.from({ length: MOST }, () => {
      const m = add(plate, sheets[0].material);
      m.name = 'plate';
      m.rotation.order = 'YXZ';
      return m;
    });
  live.remove(back);

  // 주인공의 가방. 점심에 남긴 도시락이 들어 있다
  const bag = createBag(live, own({ color: '#8a7a55', map: T.weave, roughness: 1 }), dark);
  bag.position.set((LADDER.x + PILE.x) / 2 - 0.1, base, 2.95);
  createBundle(bag, own({ color: '#b84a3c', map: T.cloth, roughness: 0.9 })).position.set(0.01, 0.12, 0);

  /* ---------- 수레. 굴림대 둘 위에 ㅇ이 얹혀 있어, 밀면 저도 함께 구른다 ---------- */
  await pause();
  const cart = group(),
    bed = group(cart),
    ring = group(cart),
    R = level.t,
    HOLE = level.s,
    WHERE = 0.46 - TRACK.z, // ㅇ의 두께 한가운데. 수레에서 잰 z
    axis = TRACK.y - base;
  for (const z of [-0.19, 0, 0.19]) block(1.5, 0.05, 0.18, wood, 0, 0.23, z, bed);
  for (const x of [-0.62, 0.62]) block(0.07, 0.07, 0.62, dark, x, 0.17, 0, bed);
  // 굴림대와 그것을 받치는 팔
  for (const s of [-1, 1]) {
    const a = 0.42,
      x = s * Math.sin(a) * (R + 0.07),
      y = axis - Math.cos(a) * (R + 0.07),
      roll = new THREE.CylinderGeometry(0.07, 0.07, 0.3, 16);
    roll.rotateX(Math.PI / 2);
    add(roll, iron, x, y, WHERE, bed);
    block(0.08, 0.08, 0.7, dark, x, y - 0.12, WHERE + 0.3, bed);
    block(0.08, Math.max(0.05, y - 0.38), 0.08, dark, x, (y + 0.12) / 2, -0.1, bed);
    // 넘어가지 않게 뒤에서 붙드는 기둥
    const post = block(0.075, axis + 0.05, 0.075, dark, s * 0.6, 0.25 + (axis + 0.05) / 2, -0.24, bed);
    post.rotation.z = s * 0.1;
  }
  block(1.3, 0.09, 0.06, dark, 0, axis + 0.18, -0.29, bed);
  // 미는 손잡이
  for (const z of [-0.21, 0.21]) block(0.04, 0.4, 0.04, dark, 0.2, 0.36, z, bed);
  const grip = new THREE.CylinderGeometry(0.02, 0.02, 0.52, 12);
  grip.rotateX(Math.PI / 2);
  add(grip, wood, 0.2, 0.5, 0, bed);
  fuse(bed);
  // ㅇ: 부채꼴 널을 돌려 붙이고 파란 테를 둘렀다
  {
    const hoop = (points, material) => {
        const g = lathe(points, 72);
        g.rotateX(Math.PI / 2);
        return add(g, material, 0, 0, 0, ring);
      },
      D = 0.09,
      n = 12,
      mid = (R + HOLE) / 2,
      seg = (R - HOLE) / 2 - 0.05;
    for (const [out, q] of [[R, R - 0.05], [HOLE + 0.05, HOLE]]) hoop([[out, -D], [q, -D], [q, D - 0.01], [q + 0.01, D], [out - 0.01, D], [out, D - 0.01], [out, -D]], blue); // prettier-ignore
    hoop(
      [
        [HOLE + 0.02, -D + 0.005],
        [R - 0.02, -D + 0.005],
      ],
      blue,
    ); // 앞에서 보이는 면
    hoop(
      [
        [R - 0.02, 0],
        [HOLE + 0.02, 0],
      ],
      dark,
    );
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) * Math.PI * 2) / n,
        c = (i * Math.PI * 2) / n;
      for (const r of [mid + seg / 2, mid - seg / 2]) {
        const m = block(2 * r * Math.tan(Math.PI / n) - 0.012, seg - 0.012, 0.05, wood, 0, 0, 0, ring);
        m.position.set(Math.cos(a) * r, Math.sin(a) * r, D - 0.035);
        m.rotation.z = a - Math.PI / 2;
      }
      if (i % 2) continue;
      const m = block(0.12, R - HOLE - 0.12, 0.045, dark, 0, 0, 0, ring);
      m.position.set(Math.cos(c) * mid, Math.sin(c) * mid, D + 0.01);
      m.rotation.z = c - Math.PI / 2;
      for (const r of [HOLE + 0.17, mid, R - 0.17]) add(new THREE.SphereGeometry(0.024, 9, 6), brass, Math.cos(c) * r, Math.sin(c) * r, D + 0.034, ring); // prettier-ignore
    }
    fuse(ring);
    ring.name = 'ring';
    ring.position.set(0, axis, WHERE);
  }
  const wheels = [-0.5, 0.5].map(x => {
    const wheel = group(cart),
      g = lathe([[0, -0.022], [0.075, -0.022], [0.082, -0.03], [0.1, -0.03], [0.1, 0.03], [0.082, 0.03], [0.075, 0.022], [0, 0.022]], 22); // prettier-ignore
    g.rotateX(Math.PI / 2);
    for (const z of [-0.2, 0.2]) {
      add(g.clone(), iron, 0, 0, z, wheel);
      for (const a of [0, 1, 2, 3])
        add(new THREE.SphereGeometry(0.013, 8, 6), brass, Math.cos(a * 1.571) * 0.05, Math.sin(a * 1.571) * 0.05, z + 0.024, wheel);
    }
    wheel.position.set(x, 0.135, 0);
    return fuse(wheel);
  });
  cart.position.set(0, base, TRACK.z);

  /* ---------- 장대에 단 체크 표시 ---------- */
  await pause();
  const mast = group(),
    K = CHECK.scale,
    AT = 0.39; // 표시가 오르내리는 z. ㅁ의 아래 획 바로 뒤다
  {
    // 꺾인 띠. 뒤에서는 좌우가 바뀐다
    const [a, b, c] = TICK.points.map(([x, y]) => new THREE.Vector2(-x * K, y * K)),
      half = (TICK.thick * K) / 2,
      side = (p, q) => new THREE.Vector2(-(q.y - p.y), q.x - p.x).normalize(),
      [m, n] = [side(a, b), side(b, c)],
      bend = m.clone().add(n).normalize(),
      reach = half / bend.dot(m),
      to = (p, v, k) => p.clone().addScaledVector(v, k),
      outline = k => new THREE.Shape([to(a, m, half - k), to(b, bend, reach - k), to(c, n, half - k), to(c, n, k - half), to(b, bend, k - reach), to(a, m, k - half)]); // prettier-ignore
    add(new THREE.ExtrudeGeometry(outline(0.012), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }), blue, 0, 0, AT - 0.05, mast); // prettier-ignore
    // 등에 댄 널과 못
    for (const [p, q] of [
      [a, b],
      [b, c],
    ]) {
      const long = p.distanceTo(q) - 0.02,
        g = block(long, half * 1.15, 0.03, wood, (p.x + q.x) / 2, (p.y + q.y) / 2, AT + 0.035, mast);
      g.rotation.z = Math.atan2(q.y - p.y, q.x - p.x);
      for (const t of [0.16, 0.84])
        add(new THREE.SphereGeometry(0.02, 8, 5), brass, p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, AT + 0.052, mast);
    }
    const low = b.y,
      arm = new THREE.CylinderGeometry(0.024, 0.024, CHECK.z - AT, 10);
    arm.rotateX(Math.PI / 2);
    add(arm, iron, 0, low, (CHECK.z + AT) / 2, mast);
    block(Math.abs(b.x) + 0.1, 0.06, 0.05, dark, b.x / 2, low, AT + 0.06, mast);
    const long = CHECK.pole + low + 0.4;
    add(new THREE.CylinderGeometry(0.024, 0.024, long, 12), wood, 0, low - long / 2 + 0.03, CHECK.z, mast);
  }
  fuse(mast);
  mast.name = 'tick';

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
    turn++;
    plates.forEach((m, i) => {
      const t = tiles[i];
      m.visible = !!t;
      if (!t) return;
      m.material = sheetOf(t.ch).material;
      m.position.set(t.x, t.y, t.z);
      m.rotation.set(t.rx, 0, t.rz);
      m.updateMatrix();
      for (const s of slats) s.setMatrixAt(i, m.matrix);
    });
    for (const s of slats) ((s.count = Math.min(MOST, tiles.length)), (s.visible = s.count > 0), (s.instanceMatrix.needsUpdate = true));
    cart.position.x = gang.cart;
    for (const wheel of wheels) wheel.rotation.z = -gang.cart / 0.1;
    ring.rotation.z = -gang.cart / R;
    const jolt = Math.min(0.03, Math.abs(gang.speed) * 0.004) * Math.abs(Math.sin(gang.cart * 21)) + gang.shake * 0.01;
    bed.position.y = jolt;
    ring.position.y = axis + jolt;
    mast.position.set(CHECK.x, gang.plate, 0);
  }
  return { dolls, pose };
}
