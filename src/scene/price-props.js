// 네 번째 장면에서 움직이는 것들: 구르는 0과 추, 지렛대에 달린 요금판 석 장, 더하기와 빼기, 월간과 연간, 그림 팻말, 가방, 네 사람.
import * as THREE from 'three';
import { clamp, ease } from '../util.js';
import { fuse } from '../worker/material.js';
import { createBag, createBundle } from './bag.js';
import { createFigure } from './figure.js';
import { COSTS, LAYOUTS, rollOf } from './price-letters.js';
import { drawn, star } from './surfaces.js';

const STICK = 1.02, // 팻말 자루의 길이. 들면 그림이 헬멧 위로 올라온다
  THICK = 0.5; // 0의 두께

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

export async function furnishPrice({ T, def, live, own, join, pause }) {
  const { BAG, BOARD, LEVER, PLANS, PULLEY, ZERO, base } = def.place,
    { strokes, size } = LAYOUTS[def.kind];
  const blue = own({ color: '#1f5eff', map: T.chips, roughness: 0.42 }),
    ink = own({ color: '#1a1c22', map: T.chips, roughness: 0.55 }),
    wood = own({ color: '#a98058', map: T.g1, bumpMap: T.g1, bumpScale: 1.2, roughness: 0.65 }),
    dark = own({ color: '#5f4433', map: T.g1, bumpMap: T.g1, bumpScale: 1.4, roughness: 0.65 }),
    iron = own({ color: '#5a5c62', map: T.chips, metalness: 0.7, roughness: 0.5 }),
    brass = own({ color: '#d2a24a', metalness: 1, roughness: 0.28 }),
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
    knob = (x, y, z, to, r = 0.022) => add(new THREE.SphereGeometry(r, 8, 5), brass, x, y, z, to);

  /* ---------- 0: 널을 이어 붙인 커다란 틀. 밑이 둥글어서 구른다. 한가운데가 원점이다 ---------- */
  await pause();
  const zero = group();
  {
    const { w, h, t } = strokes.zero,
      R = w / 2,
      far = h / 2 - R, // 한가운데에서 둥근 머리의 한가운데까지
      loop = (path, r) => {
        path.moveTo(r, -far);
        path.lineTo(r, far);
        path.absarc(0, far, r, 0, Math.PI, false);
        path.lineTo(-r, -far);
        path.absarc(0, -far, r, Math.PI, Math.PI * 2, false);
        return path;
      },
      band = (out, into, z0, z1, material) => {
        const shape = loop(new THREE.Shape(), out);
        shape.holes.push(loop(new THREE.Shape(), into));
        return add(new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 40 }), material, 0, 0, z0, zero);
      },
      E = 0.055,
      hole = R - t,
      z = 0.16;
    band(R, hole, 0.01, 0.05, ink); // 앞면
    band(R, R - E, 0.05, THICK, ink);
    band(hole + E, hole, 0.05, THICK, ink);
    band(R - E, hole + E, 0.05, 0.1, dark);
    const two = (t - E * 2) / 2 - 0.012;
    // 곧은 옆구리: 널 두 줄
    for (const s of [-1, 1])
      for (const k of [0, 1]) block(two, far * 2 - 0.02, 0.07, k ? wood : wood, s * (hole + E + two / 2 + k * (two + 0.016)), 0, z, zero);
    // 둥근 머리와 밑: 부채꼴 널
    const n = 8;
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) * Math.PI) / n;
        for (const k of [0, 1]) {
          // 사다리꼴로 켠 널이라 이음매가 벌어지지 않는다
          const r0 = hole + E + k * (two + 0.016),
            r1 = r0 + two,
            half = r => r * Math.tan(Math.PI / n / 2) - 0.006,
            shape = new THREE.Shape();
          shape.moveTo(-half(r0), r0);
          shape.lineTo(half(r0), r0);
          shape.lineTo(half(r1), r1);
          shape.lineTo(-half(r1), r1);
          const m = add(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false }), wood, 0, s * far, z - 0.035, zero);
          m.rotation.z = a - Math.PI / 2 + (s < 0 ? Math.PI : 0);
        }
      }
    // 가로지르는 띠장과 못
    const mid = (R + hole) / 2,
      rib = (x, y, turn) => {
        const g = block(0.15, t - 0.13, 0.1, dark, x, y, z + 0.07, zero);
        g.rotation.z = turn;
        for (const k of [-1, 0, 1]) knob(x - Math.sin(turn) * k * (t / 2 - 0.2), y + Math.cos(turn) * k * (t / 2 - 0.2), z + 0.125, zero);
      };
    for (const s of [-1, 1]) {
      for (const y of [-1, 0, 1]) rib(s * mid, y * far, Math.PI / 2);
      for (const a of [0.25, 0.5, 0.75]) rib(Math.cos(a * Math.PI) * mid, s * (far + Math.sin(a * Math.PI) * mid), s * (a - 0.5) * Math.PI);
      // 옆구리의 가새
      const g = block(0.09, Math.hypot(far - 0.3, t - 0.4), 0.06, dark, s * mid, far / 2, z + 0.06, zero);
      g.rotation.z = s * Math.atan2(t - 0.4, far - 0.3);
      const q = block(0.09, Math.hypot(far - 0.3, t - 0.4), 0.06, dark, s * mid, -far / 2, z + 0.06, zero);
      q.rotation.z = -s * Math.atan2(t - 0.4, far - 0.3);
    }
    // 추에 맨 고리
    add(new THREE.TorusGeometry(0.075, 0.018, 8, 18), iron, 0, h / 2 - 0.2, THICK + 0.02, zero);
    fuse(zero);
    zero.name = 'zero';
  }
  // 0을 사람 수만큼 기울이는 추. 머리에 맨 줄이 도르래를 넘어간다
  const weight = group(),
    lines = [0, 1].map(() => add(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), rope)),
    wheel = group();
  {
    const g = lathe([[0, -0.04], [0.15, -0.04], [0.15, -0.026], [0.11, -0.02], [0.11, 0.02], [0.15, 0.026], [0.15, 0.04], [0, 0.04]], 26); // prettier-ignore
    g.rotateX(Math.PI / 2);
    add(g, dark, 0, 0, 0, wheel);
    knob(0, 0, 0.045, wheel, 0.03);
    fuse(wheel);
    wheel.position.set(PULLEY.x, PULLEY.y, PULLEY.z);
    add(lathe([[0, 0], [0.17, 0.01], [0.23, 0.1], [0.21, 0.27], [0.08, 0.38], [0.04, 0.42], [0.07, 0.48], [0, 0.46]], 24), sack, 0, -0.44, 0, weight); // prettier-ignore
    fuse(weight);
  }
  const string = (m, a, b) => {
    const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)),
      l = d.length();
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    m.scale.y = l;
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return l;
  };

  /* ---------- 요금판. 굴대에 꿴 지렛대의 끝에 달려, 사람이 반쯤 든 만큼의 두 배를 오르내린다 ---------- */
  await document.fonts?.load("900 40px 'Pretendard Black'", '0123456789,원').catch(() => {});
  const boards = [],
    levers = [];
  for (const [i, { up }] of PLANS.entries()) {
    await pause();
    const g = group(),
      row = BOARD.row,
      z = 0.215 + i * 0.024, // 위층의 판이 아래층의 판과 엇갈려 지나간다
      [cw, ch] = [900, Math.round((900 / BOARD.wide) * row * 2)],
      map = drawn(cw, ch, (c, w, h) => {
          const k = w / BOARD.wide;
          c.fillStyle = '#e2cfa8';
          c.fillRect(0, 0, w, h);
          c.globalAlpha = 0.5;
          c.drawImage(T.g1.image, 0, 0, w, h);
          c.globalAlpha = 1;
          c.fillStyle = 'rgb(60 38 20 / 0.45)';
          for (let n = 1; n < 4; n++) c.fillRect(0, (h * n) / 4 - 1.5, w, 3);
          // 앞면에 적힌 값이 뒤에서는 좌우가 바뀌어 비친다
          c.translate(w, 0);
          c.scale(-1, 1);
          c.font = `900 ${size * k}px 'Pretendard Black', Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
          c.letterSpacing = `${0.01 * size * k}px`;
          c.textAlign = 'right';
          c.textBaseline = 'alphabetic';
          c.fillStyle = '#1b1a1c';
          const { fontBoundingBoxAscent: a, fontBoundingBoxDescent: d } = c.measureText('가');
          COSTS[i].forEach((text, n) => c.fillText(text, w - 0.06 * k, (n + 0.5) * row * k + (a - d) / 2));
        }, { repeat: false }), // prettier-ignore
      panel = add(new THREE.BoxGeometry(BOARD.wide - 0.04, row * 2 - 0.01, 0.022), own({ map, roughness: 0.7 }), 0, 0, z, g);
    // 판에서 지렛대까지 내려오는 팔
    const y = BOARD.low; // 판의 한가운데는 창의 아랫변이고, 굴대의 높이와 같다
    for (const k of [-0.16, 0.16]) block(0.07, 0.07, 1 - z, dark, k, 0, (1 + z) / 2, g);
    block(0.44, 0.1, 0.05, dark, 0, 0, z + 0.035, g);
    fuse(g);
    g.name = 'board';
    g.position.set(LEVER.pin, up + y, 0);
    boards.push(g);

    const lever = group(),
      long = LEVER.long;
    block(long + 0.62, 0.075, 0.085, wood, -long / 2 - 0.05, 0, 0, lever);
    // 손으로 잡는 자리는 천으로 감았다
    for (const k of [-0.2, 0.2]) block(0.13, 0.086, 0.096, sack, -long / 2 + k, 0, 0, lever);
    // 비쌀수록 쇠가 많이 달렸다
    for (let n = 0; n <= i; n++) {
      const r = 0.2 - n * 0.02,
        d = lathe([[0, -0.024], [r - 0.014, -0.024], [r, -0.012], [r, 0.012], [r - 0.014, 0.024], [0, 0.024]], 26); // prettier-ignore
      d.rotateX(Math.PI / 2);
      add(d, iron, -long, 0.02, 0.085 + n * 0.055, lever);
    }
    add(new THREE.SphereGeometry(0.035, 8, 5), iron, 0, 0, 0.05, lever);
    fuse(lever);
    lever.position.set(LEVER.pivot, up + y, 1);
    levers.push(lever);
  }

  /* ---------- 더하기와 빼기의 등. 누르면 뒤로 튀어나온다 ---------- */
  await pause();
  const slab = (stroke, to) => {
    const { w, h } = stroke,
      E = 0.055,
      deep = 0.3;
    block(w - 0.02, h - 0.02, 0.035, dark, 0, 0, 0.02, to);
    for (const k of [-1, 1]) {
      block(w, E, deep, blue, 0, k * (h / 2 - E / 2), deep / 2, to);
      block(E, h, deep, blue, k * (w / 2 - E / 2), 0, deep / 2, to);
    }
    return to;
  };
  const keys = ['more', 'less'].map((id, i) => {
    const { x, y, w, h } = strokes[id],
      g = slab(strokes[id], group()),
      n = 4;
    for (let k = 0; k < n; k++) block((w - 0.14) / n - 0.014, h - 0.14, 0.05, wood, (k - (n - 1) / 2) * ((w - 0.14) / n), 0, 0.065, g);
    for (const k of [-1, 1]) block(w - 0.14, 0.14, 0.06, dark, 0, k * (h / 2 - 0.3), 0.12, g);
    // 앞면의 더하기와 빼기가 있는 자리에 덧댄 토막
    block(1.12, 0.27, 0.08, dark, 0, 0, 0.13, g);
    if (!i) block(0.27, 1.12, 0.08, dark, 0, 0, 0.128, g);
    for (const [a, b] of [[-0.42, 0], [0.42, 0], ...(i ? [] : [[0, 0.42], [0, -0.42]])]) knob(a, b, 0.175, g, 0.028); // prettier-ignore
    fuse(g);
    g.position.set(-x, y + h / 2, 0);
    return g;
  });

  /* ---------- 월간과 연간: 파란 홈 안을 미끄러지는 흰 판 ---------- */
  const { term } = strokes,
    rail = slab(term, group()),
    slide = group();
  for (const k of [-1, 1]) block(term.w - 0.1, 0.05, 0.08, wood, 0, k * (term.h / 2 - 0.12), 0.08, rail);
  fuse(rail);
  rail.position.set(-term.x, term.y + term.h / 2, 0);
  block(1, term.h - 0.3, 0.06, own({ color: '#e9dfc9', map: T.g1, roughness: 0.7 }), 0, 0, 0.12, slide);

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
  bag.position.set(BAG.x, base, BAG.z);
  bundle.position.set(BAG.x + 0.01, base + 0.12, BAG.z);
  const dolls = [
    await createFigure(pause, { hat: '#f3efe4', shirt: '#b9c6b4', star: false, patch: false }),
    await createFigure(pause, { hat: '#7f9a78', shirt: '#d8bfa4', star: false, patch: false }),
    await createFigure(pause, { hat: '#f08a3c', shirt: '#dccb9a', star: false, patch: false }),
    await createFigure(pause),
  ];
  for (const d of dolls) (live.add(d.group), join(d.materials));

  let turned = 0;
  function pose(union, dt) {
    const kind = def.kind;
    union.all.forEach((who, i) => dolls[i].pose(who.body, 0));
    union.lifters.forEach((who, i) => {
      const rise = BOARD.row * who.h;
      boards[i].position.y = PLANS[i].up + BOARD.low + rise;
      levers[i].rotation.z = -Math.atan2(rise, LEVER.long);
    });
    // 뒤에서는 좌우가 바뀌므로 옮긴 쪽도 도는 쪽도 반대다
    const { x, y, tilt } = rollOf(kind, union.count),
      { h } = strokes.zero;
    zero.position.set(ZERO.x - x, base + h / 2 + y, 0);
    zero.rotation.z = tilt;
    const top = h / 2 - 0.2,
      hook = [zero.position.x - Math.sin(tilt) * top, zero.position.y + Math.cos(tilt) * top - 0.06, THICK + 0.02],
      over = [PULLEY.x, PULLEY.y + 0.12, PULLEY.z],
      l = string(lines[0], hook, over),
      down = PULLEY.y - 0.55 - (ZERO.x - PULLEY.x - l) - union.push[0] * 0.12;
    string(lines[1], [PULLEY.x - 0.12, PULLEY.y, PULLEY.z], [PULLEY.x - 0.12, down, PULLEY.z]);
    weight.position.set(PULLEY.x - 0.12, down, PULLEY.z);
    wheel.rotation.z = -l / 0.12;
    turned += ((union.annual ? 1 : 0) - turned) * Math.min(1, dt * 11);
    if (!dt) turned = union.annual ? 1 : 0;
    // 앞면의 흰 판과 같은 폭으로 미끄러진다. 월간이 40%, 연간이 60%
    slide.scale.x = term.w * (0.4 + turned * 0.2) - 0.12;
    slide.position.set(-term.x + term.w * (0.3 - turned * 0.5), term.y + term.h / 2 + 0.065, 0);
    keys.forEach((g, i) => (g.position.z = union.push[i] * 0.16));
    union.signs.forEach((s, i) => {
      const { g, stick, board } = signs[i];
      g.position.set(s.x, s.y + union.all[i].body.up, s.z);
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
        g.position.set(BAG.x - 0.09, base + 0.225, BAG.z - 0.045);
        g.rotation.set(-0.12, 0.35, 0.14);
      }
    });
  }
  return { dolls, pose };
}
