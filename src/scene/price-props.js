// 네 번째 장면에서 움직이는 것들: 요금판 석 장, 사람 수를 적은 바퀴와 추, 화살표, 그림 팻말, 가방, 네 사람.
import * as THREE from 'three';
import { clamp, ease } from '../util.js';
import { fuse } from '../worker/material.js';
import { createBag, createBundle } from './bag.js';
import { createFigure } from './figure.js';
import { BAG, BAR, BOARD, FLAG, PLANS, WHEEL } from './price.js';
import { drawn, star } from './surfaces.js';

const FONT = "Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif",
  STICK = 1.12, // 팻말 자루의 길이. 들면 그림이 헬멧 위로 올라온다
  TURN = (Math.PI * 2) / WHEEL.rows;

// 크레용으로 그린 팻말. 글은 쓰지 않는다
export const PICTURES = [
  // 달과 별: 해가 졌다
  c => {
    c.fillStyle = '#f0b429';
    c.beginPath();
    c.arc(118, 100, 62, 0, 7);
    c.fill();
    c.fillStyle = '#fbf6ea';
    c.beginPath();
    c.arc(148, 84, 54, 0, 7);
    c.fill();
    c.fillStyle = '#f0b429';
    for (const [x, y, s] of [[206, 62, 17], [186, 132, 12], [226, 148, 9]]) (star(c, x, y, s), c.fill()); // prettier-ignore
  },
  // 김이 나는 밥그릇
  c => {
    c.fillStyle = '#fff';
    c.strokeStyle = '#4a3a30';
    c.beginPath();
    c.ellipse(128, 104, 62, 34, 0, Math.PI, 0);
    c.fill();
    c.stroke();
    c.fillStyle = '#d8573f';
    c.beginPath();
    c.moveTo(48, 106);
    c.quadraticCurveTo(58, 176, 104, 180);
    c.lineTo(152, 180);
    c.quadraticCurveTo(198, 176, 208, 106);
    c.closePath();
    c.fill();
    c.stroke();
    for (const x of [98, 128, 158]) {
      c.beginPath();
      c.moveTo(x, 58);
      c.bezierCurveTo(x - 14, 44, x + 14, 34, x, 16);
      c.stroke();
    }
  },
  // 침대
  c => {
    c.strokeStyle = '#4a3a30';
    c.fillStyle = '#7fa7d9';
    c.fillRect(52, 104, 156, 44);
    c.fillStyle = '#fff';
    c.fillRect(58, 84, 52, 30);
    c.strokeRect(58, 84, 52, 30);
    c.strokeRect(52, 104, 156, 44);
    c.beginPath();
    for (const [x, a, b] of [[44, 58, 178], [214, 88, 178]]) (c.moveTo(x, a), c.lineTo(x, b)); // prettier-ignore
    c.stroke();
  },
  // 집. 첫 장면의 벽에 있던 그림과 같은 손이 그렸다
  c => {
    c.strokeStyle = '#4a3a30';
    c.fillStyle = '#f7e2a8';
    c.fillRect(76, 98, 104, 82);
    c.strokeRect(76, 98, 104, 82);
    c.fillStyle = '#d8573f';
    c.beginPath();
    c.moveTo(56, 102);
    c.lineTo(128, 34);
    c.lineTo(200, 102);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#ffc93c';
    c.fillRect(94, 114, 28, 28);
    c.strokeRect(94, 114, 28, 28);
    c.fillStyle = '#8a5a38';
    c.fillRect(138, 126, 27, 54);
    c.strokeRect(138, 126, 27, 54);
  },
];

export async function furnishPrice({ T, live, own, join, pause }) {
  const blue = own({ color: '#1f5eff', map: T.chips, roughness: 0.42 }),
    wood = own({ color: '#a98058', map: T.g1, bumpMap: T.g1, bumpScale: 1.2, roughness: 0.65 }),
    dark = own({ color: '#5f4433', map: T.g1, bumpMap: T.g1, bumpScale: 1.4, roughness: 0.65 }),
    iron = own({ color: '#5a5c62', map: T.chips, metalness: 0.7, roughness: 0.5 }),
    rope = own({ color: '#d0ae78', map: T.yarn, roughness: 0.95 }),
    sack = own({ color: '#b39a6c', map: T.weave, roughness: 1 }),
    canvas = own({ color: '#8a7a55', map: T.weave, roughness: 1 }),
    cloth = own({ color: '#c2473a', map: T.cloth, roughness: 0.95 });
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
  const lathe = (points, around = 28) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), around), // prettier-ignore
    lying = g => (g.rotateZ(Math.PI / 2), g);

  /* ---------- 요금판. 쇠막대와 한 몸이다 ---------- */
  const boards = [],
    tags = [];
  for (const [i, x] of PLANS.entries()) {
    await pause();
    const g = group(),
      tall = BOARD.row * 2,
      write = lines => (c, w, h) => {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = '#efe4cd';
        c.fillRect(0, 0, w, h);
        c.globalAlpha = 0.45;
        c.drawImage(T.g1.image, 0, 0, w, h);
        c.globalAlpha = 1;
        c.fillStyle = 'rgb(60 38 20 / 0.4)';
        c.fillRect(0, h / 2 - 2, w, 4);
        c.translate(w, 0);
        c.scale(-1, 1); // 앞면에서 바로 읽히는 값이므로 뒤에서는 좌우가 바뀐다
        // 앞면에 적힌 값을 글꼴과 자리까지 그대로 옮긴다
        const s = w / BOARD.wide;
        c.textBaseline = 'alphabetic';
        for (const l of lines) {
          c.font = `800 ${l.size * s}px ${FONT}`;
          c.letterSpacing = `${l.gap * s}px`;
          c.fillStyle = l.row ? '#1f5eff' : '#1c1f29';
          c.fillText(l.text, w / 2 + l.x * s, (l.row * BOARD.row + l.y) * s);
        }
      },
      map = drawn(640, 400, write([]), { repeat: false }),
      face = own({ roughness: 0.7, map });
    tags.push({ map, write });
    add(new THREE.BoxGeometry(BOARD.wide - 0.03, tall, 0.05), face, 0, BOARD.y - BOARD.row / 2 - BAR.y, BOARD.z, g);
    // 판에서 막대까지 내려오는 팔
    for (const k of [-1, 1]) {
      block(0.05, 0.95, 0.05, dark, k * 0.62, 0.45, BOARD.z + 0.05, g);
      const arm = block(0.045, 0.045, BAR.z - 0.08, dark, k * 0.62, 0, (BAR.z + 0.08) / 2, g);
      arm.castShadow = true;
    }
    add(lying(new THREE.CylinderGeometry(0.02, 0.02, 1.62, 12)), iron, 0, 0, BAR.z, g);
    // 비쌀수록 추가 많다
    for (const k of [-1, 1])
      for (let n = 0; n <= i; n++) {
        const r = [0.135, 0.12, 0.1][n];
        add(lying(lathe([[0, -0.022], [r - 0.012, -0.022], [r, -0.012], [r, 0.012], [r - 0.012, 0.022], [0, 0.022]], 26)), iron, k * (0.69 + n * 0.05), 0, BAR.z, g); // prettier-ignore
      }
    fuse(g);
    g.position.set(x, BAR.y, 0);
    boards.push(g);
  }

  /* ---------- 사람 수를 적은 바퀴 ---------- */
  await pause();
  const W = WHEEL,
    wheel = group(),
    band = drawn(256, 2048, (c, w, h) => {
      const row = h / W.rows;
      c.fillStyle = '#efe4cd';
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.5;
      c.drawImage(T.g1.image, 0, 0, w, h);
      c.globalAlpha = 1;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 276px ${FONT}`;
      for (let i = 0; i < W.rows; i++) {
        c.fillStyle = 'rgb(60 38 20 / 0.32)';
        for (let k = 0; k < 4; k++) c.fillRect(0, (i + k / 4) * row - 2, w, 4);
        // 붙들고 있는 수가 보는 쪽을 향한다. 앞면에 비치는 수와 늘 같다
        c.save();
        c.translate(w / 2, (i + 0.5) * row);
        c.scale(-0.9, 0.9);
        c.fillStyle = '#1c1f29';
        c.fillText(i, 0, 10);
        c.restore();
      }
    }, { repeat: false }), // prettier-ignore
    face = own({ map: band, roughness: 0.75 });
  {
    const g = new THREE.CylinderGeometry(W.r, W.r, W.wide, 72, 1, true),
      { uv } = g.attributes;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 1 - uv.getY(k), 1 - uv.getX(k));
    g.rotateZ(-Math.PI / 2);
    add(g, face, 0, 0, 0, wheel);
    for (const k of [-1, 1]) {
      const r = W.r;
      add(lying(lathe([[r - 0.1, -0.03], [r + 0.03, -0.03], [r + 0.035, 0], [r + 0.03, 0.03], [r - 0.1, 0.03], [r - 0.1, -0.03]], 72)), dark, (k * W.wide) / 2, 0, 0, wheel); // prettier-ignore
      for (let n = 0; n < 4; n++) {
        const spoke = block(0.06, r * 2 - 0.12, 0.1, wood, (k * W.wide) / 2, 0, 0, wheel);
        spoke.rotation.x = (n * Math.PI) / 4;
      }
      // 잡고 당기는 손잡이
      for (let n = 0; n < W.pegs; n++) {
        const b = W.grip + Math.PI / 6 + (n * Math.PI * 2) / W.pegs,
          peg = add(new THREE.CylinderGeometry(0.017, 0.021, 0.17, 10), wood, k * 0.21, -Math.sin(b) * (r + 0.07), Math.cos(b) * (r + 0.07), wheel); // prettier-ignore
        peg.rotation.x = Math.PI / 2 + b;
      }
    }
    add(lying(new THREE.CylinderGeometry(0.045, 0.045, W.wide + 0.5, 16)), iron, 0, 0, 0, wheel);
    fuse(wheel);
    wheel.position.set(W.x, W.y, W.z);
  }
  // 바퀴를 4 쪽으로 끌어당기는 추
  const weight = group(),
    line = add(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), rope, W.x - W.wide / 2 - 0.36, 0, W.z);
  add(lying(lathe([[0, -0.05], [0.14, -0.05], [0.14, -0.035], [0.1, -0.03], [0.1, 0.03], [0.14, 0.035], [0.14, 0.05], [0, 0.05]], 26)), dark, W.x - W.wide / 2 - 0.36, W.y, W.z); // prettier-ignore
  add(lying(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 12)), iron, W.x - W.wide / 2 - 0.26, W.y, W.z);
  add(lathe([[0, 0], [0.12, 0.01], [0.16, 0.08], [0.14, 0.19], [0.05, 0.26], [0.03, 0.29], [0.05, 0.33], [0, 0.32]], 24), sack, 0, 0, 0, weight); // prettier-ignore
  weight.position.set(W.x - W.wide / 2 - 0.36, 0, W.z + 0.1);

  /* ---------- 월간과 연간을 알리는 화살표 ---------- */
  const flag = group();
  {
    const s = new THREE.Shape();
    for (const [i, [x, y]] of [[0, -0.27], [0.21, -0.02], [0.085, -0.02], [0.085, 0.24], [-0.085, 0.24], [-0.085, -0.02], [-0.21, -0.02]].entries()) i ? s.lineTo(x, y) : s.moveTo(x, y); // prettier-ignore
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
    add(g, blue, 0, 0, 0, flag);
    const pin = new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14);
    pin.rotateX(Math.PI / 2);
    add(pin, iron, 0, 0, 0.05, flag);
    fuse(flag);
    flag.position.set(FLAG.x, FLAG.y, 0.2);
  }
  // 월간과 연간을 고르는 스위치의 등: 홈과 그 안을 미끄러지는 판
  const rail = group(),
    slide = group();
  {
    block(1, 1, 0.05, dark, 0, 0, 0.025, rail);
    for (const k of [-1, 1]) block(1.02, 0.12, 0.13, dark, 0, k * 0.52, 0.065, rail);
    for (const k of [-1, 1]) block(0.02, 1.16, 0.13, dark, k * 0.51, 0, 0.065, rail);
    fuse(rail);
    const pale = own({ color: '#efe4cd', map: T.g1, roughness: 0.7 });
    block(1, 0.86, 0.07, pale, 0, 0, 0.09, slide);
  }
  // 사람을 늘리고 줄이는 단추의 등. 누르면 튀어나온다
  const knobs = ['#more', '#less'].map((id, i) => {
    const g = group(),
      disc = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 32);
    disc.rotateX(Math.PI / 2);
    add(disc, i ? own({ color: '#dfe3ea', map: T.chips, roughness: 0.5 }) : blue, 0, 0, 0.15, g);
    block(0.52, 0.12, 0.06, i ? dark : wood, 0, 0, 0.32, g);
    if (!i) block(0.12, 0.52, 0.06, wood, 0, 0, 0.325, g);
    fuse(g);
    return { id, g };
  });
  // 앞면의 부품이 놓인 자리에 맞춘다. find는 앞면의 부품이, ink는 앞면의 글자가 이 방의 어디인가
  let track = { x: FLAG.x, y: FLAG.y, w: 3.3, h: 0.4 };
  function fit(find, ink) {
    track = find('#term');
    rail.position.set(track.x, track.y, 0);
    rail.scale.set(track.w, track.h, 1);
    slide.position.y = track.y;
    flag.position.set(track.x, track.y, 0.2);
    for (const { id, g } of knobs) {
      const r = find(id);
      g.position.set(r.x, r.y, 0);
      g.scale.set(r.w, r.h, r.h);
    }
    tags.forEach(({ map, write }, i) => {
      const lines = ink(`.plan:nth-of-type(${i + 1}) .cost`).map((l, row) => ({ ...l, row, x: PLANS[i] - l.x, y: BOARD.row / 2 + l.base }));
      write(lines)(map.image.getContext('2d'), map.image.width, map.image.height);
      map.needsUpdate = true;
    });
  }

  /* ---------- 그림 팻말 ---------- */
  const signs = [];
  for (const picture of PICTURES) {
    await pause();
    const g = group(),
      stick = add(new THREE.CylinderGeometry(0.014, 0.016, STICK, 9), wood, 0, STICK / 2, -0.02, g),
      card = own({
        side: THREE.DoubleSide,
        roughness: 0.95,
        map: drawn(256, 205, (c, w, h) => {
          c.fillStyle = '#fbf6ea';
          c.fillRect(0, 0, w, h);
          c.globalAlpha = 0.18;
          c.drawImage(T.g1.image, 0, 0, w, h);
          c.globalAlpha = 1;
          c.lineWidth = 7;
          c.lineCap = c.lineJoin = 'round';
          c.strokeStyle = '#4a3a30';
          picture(c);
          // 크레용의 결
          c.globalCompositeOperation = 'screen';
          c.strokeStyle = 'rgb(251 246 234 / 0.42)';
          c.lineWidth = 1.4;
          for (let i = 0; i < 90; i++) {
            c.beginPath();
            c.moveTo((i * 37) % 300, 0);
            c.lineTo(((i * 37) % 300) - 70, h);
            c.stroke();
          }
        }, { repeat: false }),
      }), // prettier-ignore
      board = add(new THREE.BoxGeometry(0.52, 0.416, 0.014), card, 0, STICK, 0, g);
    signs.push({ g, stick, board });
  }

  /* ---------- 가방과 도시락, 네 사람 ---------- */
  await pause();
  const bag = createBag(live, canvas, dark),
    bundle = createBundle(live, cloth);
  bag.position.set(BAG.x, 0, BAG.z);
  bundle.position.set(BAG.x + 0.01, 0.12, BAG.z);
  const dolls = [
    await createFigure(pause, { hat: '#f3efe4', shirt: '#b9c6b4', star: false, patch: false }),
    await createFigure(pause, { hat: '#7f9a78', shirt: '#d8bfa4', star: false, patch: false }),
    await createFigure(pause, { hat: '#f08a3c', shirt: '#dccb9a', star: false, patch: false }),
    await createFigure(pause),
  ];
  for (const d of dolls) (live.add(d.group), join(d.materials));

  let turned = 0;
  function pose(union, dt) {
    union.all.forEach((who, i) => dolls[i].pose(who.body, 0));
    union.lifters.forEach((who, i) => (boards[i].position.y = BAR.y + BAR.travel * who.h));
    wheel.rotation.x = -union.count * TURN - Math.PI / 6;
    const low = 0.95 - union.count * 0.2;
    weight.position.y = low;
    line.scale.y = W.y - low - 0.3;
    line.position.set(weight.position.x, low + 0.3 + line.scale.y / 2, weight.position.z);
    turned += ((union.annual ? 1 : 0) - turned) * Math.min(1, dt * 11);
    flag.rotation.z = turned * Math.PI;
    // 앞면의 스위치와 같은 폭으로 미끄러진다. 월간이 40%, 연간이 60%
    slide.scale.set(track.w * (0.39 + turned * 0.2), track.h, 1);
    slide.position.x = track.x + track.w * (0.3 - turned * 0.5);
    knobs.forEach(({ g }, i) => (g.position.z = union.push[i] * 0.16));
    union.signs.forEach((s, i) => {
      const { g, stick, board } = signs[i];
      g.position.set(s.x, s.y, s.z);
      g.rotation.set(s.held ? 0 : s.tilt, s.held ? union.all[i].body.now.turn : 0, s.held ? s.tilt : 0);
      if (i < 3) return;
      // 반으로, 또 반으로 접는다
      const f = union.folded,
        a = 1 - ease(clamp(f * 2, 0, 1)) * 0.5,
        b = 1 - ease(clamp(f * 2 - 1, 0, 1)) * 0.5,
        in_ = f >= 2;
      board.scale.set(a, b, 1 / a);
      board.position.y = STICK - Math.min(1, f * 3) * (STICK - 0.02);
      stick.visible = f < 0.34;
      stick.scale.y = 1 - Math.min(1, f * 3) * 0.7;
      stick.position.y = (STICK / 2) * stick.scale.y;
      if (in_) {
        // 가방에서 귀퉁이가 조금 나와 있다
        g.position.set(BAG.x - 0.09, 0.225, BAG.z - 0.045);
        g.rotation.set(-0.12, 0.35, 0.14);
      }
    });
  }
  return { dolls, pose, fit };
}
