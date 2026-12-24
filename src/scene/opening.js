// 첫 장면의 방: 큰 글자 "무인"의 뒤. 앞은 매끈한 획이고, 뒤는 각목과 못과 버팀목으로 짠 무대 장치다.
// 1은 일꾼의 키, 바닥이 y = 0, "무"의 가로획 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다. 획의 자리는 letters.js에 있다.
// 세로로 긴 화면에서는 글자를 위아래로 쌓으므로 방도 두 층이고, "인"은 아래층에 서 있다(stack.js).
import { LAYOUTS, UNDER } from './letters.js';
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry } from './shell.js';

export const BAG = { x: 2.35, z: 1.55 }, // 주인공이 가방을 내려놓는 자리
  BOARD = { x: -5.12, y: 1.06, w: 1.35, h: 0.84, z: 0.4 }, // 몇 번 눌렸는지 적는 판. 넓은 방에서는 ㄴ의 뒤에 걸려 있다
  PAST = 151, // 우리가 오기 전에 이미 이만큼 눌렸다
  DRAWING = { x: 4.42, y: 1.6, w: 0.94, h: 0.7 },
  DEEP = 0.3; // 획의 두께. 종이에서 뒤로 나온 만큼

// 아침 해는 오른쪽 벽의 높은 창으로 낮게 든다
const SUN = (v => v.map(c => c / Math.hypot(...v)))([0.88, 0.36, 0.27]),
  ROOMS = {
    wide: { left: -12, right: 7.5, top: 8.9, deep: 4.4, low: 0 },
    tall: { left: -6.6, right: 7.5, top: 7.6, deep: 4.4, low: -7 },
  },
  // 창: 아래와 위(y), 안과 밖(z)
  WINDOWS = {
    wide: [{ y0: 1.9, y1: 8.1, z0: 1.1, z1: 4.05 }],
    tall: [
      { y0: 1.9, y1: 6.9, z0: 1.1, z1: 4.05 },
      { y0: -5.6, y1: -0.9, z0: 1.1, z1: 4.05 },
    ],
  },
  PAPERS = {
    wide: { x: 11.5, mid: -3.2, down: 6, up: 13 },
    tall: { x: 8, mid: 0.5, down: 11, up: 11.5 },
  };

export function define(kind) {
  const ROOM = ROOMS[kind],
    windows = WINDOWS[kind],
    { y0, y1, z0, z1 } = windows[0];
  return {
    kind,
    strokes: LAYOUTS[kind].strokes,
    name: kind === 'wide' ? 'opening' : 'stack',
    ROOM,
    PAPER: PAPERS[kind],
    SUN,
    // 아침. 값은 겉면의 색에 그대로 곱하는 밝기다
    LIGHT: {
      sun: [4.4, 3.65, 2.75],
      sky: [1.7, 2.1, 2.7], // 창밖의 하늘
      paper: [0.27, 0.285, 0.305], // 흰 앞면이 종이로 스며드는 빛
      fill: [0.15, 0.14, 0.14], // 보는 쪽에서 드는 희미한 빛
    },
    AIM: kind === 'wide' ? [-2.3, 4, 2] : [0.4, 0.2, 2], // 해가 겨누는 자리
    SPAN: kind === 'wide' ? [5.4, 8.4] : [4.6, 9.6],
    HEART: [0.4, 0.9, 1.6], // 둘레의 빛을 담는 자리
    WIDE: [-ROOM.left - 0.1, ROOM.right - 0.1], // 뒤에서는 방의 양 끝까지 보인다
    OUT: 0.3, // 파란 획의 뒤가 종이에서 나온 두께
    BEAM: { color: '#ffd9a0', opacity: 0.075, far: 13 },
    pane: (u, v) => [ROOM.right - 0.05, y0 + u * (y1 - y0), z0 + v * (z1 - z0)],
    // 창 밖의 하늘이 보이는가. 빛을 구울 때 쓴다
    sky(ox, oy, oz, dx, dy, dz) {
      const wall = ROOM.right + 0.14;
      if (dx <= 0 || ox >= wall) return 0;
      const t = (wall - ox) / dx,
        y = oy + dy * t,
        z = oz + dz * t;
      return windows.some(w => y > w.y0 && y < w.y1 && z > w.z0 && z < w.z1) ? t : 0;
    },
    buildRoom: () => assemble(kind),
  };
}
export const { name, ROOM, PAPER, LIGHT, AIM, SPAN, HEART, WIDE, OUT, BEAM, pane, sky, buildRoom } = define('wide');
export { SUN };

function assemble(kind) {
  const s = createShapes(7),
    { r, box, lathe, tube, put, part } = s,
    ROOM = ROOMS[kind],
    PAPER = PAPERS[kind],
    { left, right, top, deep, low } = ROOM,
    wide = right - left,
    mid = (left + right) / 2,
    tall = kind === 'tall',
    { face, vary } = carpentry(s, ROOM);

  /* ---------- 껍데기 ---------- */
  box('paper', [PAPER.x * 2, PAPER.up + PAPER.down, 0.02], [PAPER.mid, (PAPER.up - PAPER.down) / 2, -0.01], { skip: 'lrdub', round: 0, fit: true, density: 0.4 }); // prettier-ignore
  const floor = y => {
    for (let x = left; x < right - 0.01;) {
      const w = Math.min(0.36 + r() * 0.14, right - x);
      box('floor', [w - 0.014, 0.1, deep], [x + w / 2, y - 0.05 - r() * 0.007, deep / 2], { skip: 'db', tint: vary(0.34), round: 0.012, density: 0.9 }); // prettier-ignore
      x += w;
    }
    box('dark', [wide, 0.05, deep], [mid, y - 0.14, deep / 2], { skip: 'dblrf', density: 0.3 });
    box('beam', [wide, 0.3, 0.16], [mid, y - 0.2, deep - 0.06], { skip: 'dblr' });
  };
  // 천장과 들보
  const roof = y => {
    box('dark', [wide, 0.1, deep], [mid, y + 0.05, deep / 2], { skip: 'lrbu', density: 0.4, tint: 2.2 });
    for (let x = left + 0.9; x < right; x += 1.62) box('beam', [0.17, 0.26, deep - 0.25], [x, y - 0.13, deep / 2 + 0.12], { skip: 'u', density: 0.5, tint: vary() }); // prettier-ignore
  };
  floor(0);
  roof(top);
  box('beam', [wide, 0.3, 0.24], [mid, top - 0.38, 2.4], { skip: 'lr', density: 0.6 });
  if (low) {
    floor(low);
    // 위층 바닥의 밑. 장선이 드러나 있다
    box('dark', [wide, 0.04, deep], [mid, -0.2, deep / 2], { skip: 'lrbuf', density: 0.4, tint: 2.2 });
    for (let x = left + 0.9; x < right; x += 1.62) box('beam', [0.15, 0.16, deep - 0.2], [x, -0.28, deep / 2], { skip: 'u', density: 0.5, tint: vary() }); // prettier-ignore
  }

  /* 옆벽. 오른쪽에는 천장까지 닿는 창이 있다 */
  const side = (x, a, b, c, d) => {
    if (b - a < 0.02) return;
    const n = Math.max(1, Math.round((b - a) / 0.46));
    for (let i = 0; i < n; i++) {
      const h = (b - a) / n;
      box('wall', [0.12, h - 0.012, d - c], [x, a + h * (i + 0.5), (c + d) / 2], { tint: vary(0.22), skip: x < 0 ? 'ldub' : 'rdub', density: 0.7 }); // prettier-ignore
    }
  };
  side(left - 0.06, low, top, 0, deep);
  let from = low;
  for (const W of WINDOWS[kind].toSorted((a, b) => a.y0 - b.y0)) {
    const x = right + 0.06,
      zc = (W.z0 + W.z1) / 2,
      yc = (W.y0 + W.y1) / 2,
      tallness = W.y1 - W.y0;
    side(x, from, W.y0, 0, deep);
    side(x, W.y0, W.y1, 0, W.z0);
    side(x, W.y0, W.y1, W.z1, deep);
    from = W.y1;
    for (const y of [W.y0, W.y1]) box('beam', [0.26, 0.12, W.z1 - W.z0 + 0.24], [right + 0.02, y, zc], { tint: 0.95 });
    for (const z of [W.z0, W.z1]) box('beam', [0.22, tallness, 0.1], [right + 0.02, yc, z], { skip: 'du' });
    for (const k of [0.36, 0.7]) box('beam', [0.07, tallness, 0.06], [right + 0.05, yc, W.z0 + (W.z1 - W.z0) * k], { skip: 'du' });
    for (let y = W.y0 + 1.25; y < W.y1 - 0.4; y += 1.25) box('beam', [0.07, 0.06, W.z1 - W.z0], [right + 0.05, y, zc], { skip: 'bf' });
  }
  side(right + 0.06, from, top, 0, deep);

  /* 방의 바깥. 인형극 무대처럼 어두운 널로 막는다 */
  const [pl, pr] = [PAPER.mid - PAPER.x, PAPER.mid + PAPER.x];
  face(pl, left + 0.03, -PAPER.down, PAPER.up);
  face(right - 0.03, pr, -PAPER.down, PAPER.up);
  face(left, right, top - 0.05, PAPER.up);
  face(left, right, -PAPER.down, low - 0.34);

  /* 기둥. 획과 획의 사이로 지나간다 */
  const D = 0.2,
    post = (x, a, b, w = 0.17) => box('beam', [w, b - a, D], [x, (a + b) / 2, D / 2], { skip: 'dub', tint: vary() }),
    rail = (a, b, y, h = 0.1, d = 0.12) => box('beam', [b - a, h, d], [(a + b) / 2, y, d / 2], { skip: 'lrb', tint: vary() });
  for (const x of [-3.8, 3.72]) post(x, 0, top, 0.18);
  for (const x of tall ? [-6.3, 7.3] : [-11.5, 7.3]) post(x, low, top);
  rail(left, right, top - 0.12, 0.24, 0.24);
  rail(-3.7, -0.75, 0.05);
  rail(0.75, right, 0.05);
  rail(3.8, right, 3.1, 0.13, 0.15);
  if (tall) {
    rail(left, -3.9, 0.05);
    rail(left, -3.9, 3.1, 0.13, 0.15);
    rail(left, right, low + 0.05);
    rail(left, right, -0.42, 0.14, 0.2);
    for (const x of [-3.8, 3.72]) post(x, low, -0.4, 0.18);
  } else rail(left, -11, 0.05);

  /* ---------- 큰 글자의 뒤 ---------- */
  const { strokes } = LAYOUTS[kind],
    nail = (x, y, z, size = 0.026) => lathe('brass', [[size, 0], [size, 0.008], [size * 0.55, 0.018], [0, 0.02]], [x, y, z], { rot: [Math.PI / 2, 0, 0], around: 8, density: 0.6 }), // prettier-ignore
    // 두 점을 잇는 각목
    strut = (a, b, w = 0.12, material = 'beam', d = w) => {
      const v = b.map((c, i) => c - a[i]),
        l = Math.hypot(...v);
      box(material, [w, l, d], a.map((c, i) => c + v[i] / 2), { rot: [Math.acos(v[1] / l), Math.atan2(v[0], v[2]), 0], tint: vary(0.24), density: 0.8 }); // prettier-ignore
    },
    F = 0.035, // 앞판의 두께
    // 앞판 한 장: 검게 칠한 테두리 안에 각목으로 틀을 짜고 가새를 댔다. rims는 테두리가 있는 변
    flat = (x0, x1, y0, y1, rims = 'lrdu', brace = true) => {
      const [w, h, cx, cy] = [x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2],
        E = 0.05,
        up = h > w;
      box('ply', [w, h, F], [cx, cy, F / 2 + 0.002], { skip: 'lrdub', round: 0, tint: vary(0.12), density: 0.7 });
      const rim = (material, sx, sy, x, y) => box(material, [sx, sy, DEEP], [x, y, DEEP / 2], { skip: 'b', round: 0.012, density: 0.8 });
      if (rims.includes('l')) rim('ink', E, h, x0 + E / 2, cy);
      if (rims.includes('r')) rim('ink', E, h, x1 - E / 2, cy);
      if (rims.includes('d')) rim('ink', w, E, cx, y0 + E / 2);
      if (rims.includes('u')) rim('ink', w, E, cx, y1 - E / 2);
      // 긴 쪽으로 두 줄, 그 사이를 가로지르는 살
      const B = 0.11,
        z = 0.14,
        a = up ? [x0 + 0.13, x1 - 0.13] : [y0 + 0.13, y1 - 0.13],
        [p, q] = up ? [y0 + 0.05, y1 - 0.05] : [x0 + 0.05, x1 - 0.05],
        n = Math.max(1, Math.round((q - p) / 1.25)),
        at = i => p + 0.08 + ((q - p - 0.16) * i) / n;
      for (const k of a) box('plank', up ? [B, q - p, 0.12] : [q - p, B, 0.12], up ? [k, cy, z] : [cx, k, z], { skip: 'b', tint: vary(0.24), density: 0.8 }); // prettier-ignore
      for (let i = 0; i <= n; i++) {
        const t = at(i);
        box('plank', up ? [w - 0.12, B, 0.1] : [B, h - 0.12, 0.1], up ? [cx, t, z + 0.045] : [t, cy, z + 0.045], { skip: 'b', tint: vary(0.3), density: 0.8 }); // prettier-ignore
        for (const k of a) nail(...(up ? [k, t] : [t, k]), z + 0.094);
        if (!brace || i === n || (i % 2 && n > 2)) continue;
        const [m, o] = [at(i) + 0.09, at(i + 1) - 0.09],
          [c, d] = i % 4 ? [a[1], a[0]] : a;
        strut(up ? [c, m, 0.1] : [m, c, 0.1], up ? [d, o, 0.1] : [o, d, 0.1], 0.09, 'plank', 0.05);
      }
    },
    // 방의 x는 앞면과 반대다
    span = ({ x, y, w, h }) => [-x - w / 2, -x + w / 2, y, y + h];

  // 다리: 앞판뿐이고, 받치던 기둥은 부러졌다. 그 자리에 사람이 서 있다
  {
    const [x0, x1, a, b] = span(strokes.leg);
    part('leg', () => {
      box('ply', [x1 - x0, b - a, F], [0, (a + b) / 2, F / 2 + 0.002], { skip: 'lrdub', round: 0, tint: 0.95 });
      for (const k of [-1, 1]) {
        box('ink', [0.05, b - a, 0.2], [k * (x1 - 0.025), (a + b) / 2, 0.1], { skip: 'bd', round: 0.012 });
        box('plank', [0.1, b - a, 0.07], [k * (x1 - 0.11), (a + b) / 2, 0.07], { skip: 'bd', tint: vary(0.2) });
      }
    });
    box('beam', [0.3, 0.12, 0.2], [0.02, 0.06, 0.14], { skip: 'd' });
    for (const [x, h, a2] of [[-0.09, 0.15, 0.12], [-0.02, 0.23, -0.05], [0.06, 0.12, 0.08], [0.12, 0.19, -0.14]]) box('plank', [0.055, h, 0.09], [x, 0.1 + h / 2, 0.14], { rot: [0, 0, a2], tint: 1.1, skip: 'd' }); // prettier-ignore
  }
  // ㅁ: 네 토막을 이어 붙인 큰 틀
  {
    const { t, s: st } = strokes.mieum,
      [x0, x1, y0, y1] = span(strokes.mieum);
    part('mieum', () => {
      flat(x0, x1, y0, y0 + t, 'lrd');
      flat(x0, x1, y1 - t, y1, 'lru');
      flat(x0, x0 + st, y0 + t, y1 - t, 'lr');
      flat(x1 - st, x1, y0 + t, y1 - t, 'lr');
      // 구멍의 위아래 테두리
      for (const y of [y0 + t - 0.025, y1 - t + 0.025]) box('ink', [x1 - x0 - st * 2, 0.05, DEEP], [0, y, DEEP / 2], { skip: 'b', round: 0.012 }); // prettier-ignore
      // 귀를 붙든 쇠붙이
      for (const x of [x0 + st / 2, x1 - st / 2])
        for (const y of [y0 + t, y1 - t]) {
          box('iron', [0.09, 0.62, 0.025], [x, y, 0.25], { skip: 'b', density: 1.2 });
          for (const k of [-0.22, 0.22]) nail(x, y + k, 0.262, 0.022);
        }
      // 이 두 토막으로 파란 획을 딛고 서 있다. 그래서 획을 받치는 사람이 ㅁ까지 받친다
      const gap = y0 - UNDER - strokes.bar.h;
      for (const x of [-2.05, 2.05]) {
        box('beam', [0.34, gap, 0.2], [x, y0 - gap / 2, 0.14], { skip: 'b', tint: 1.1 });
        box('iron', [0.44, 0.06, 0.24], [x, y0 - 0.03, 0.14], { skip: 'b' });
      }
    });
    // 천장에서 내린 줄. 넘어지지 않게 붙들 뿐 들어 올리지는 못해 느슨하다
    for (const k of [-1, 1]) {
      const x = k * 1.75;
      box('iron', [0.16, 0.1, 0.1], [x, y1 + 0.03, 0.16]);
      tube('rope', t2 => [x + Math.sin(t2 * Math.PI) * 0.1 * k, y1 + 0.06 + t2 * (top - y1 - 0.1), 0.16 + t2 * 0.5], 0.02, { along: 12, length: 1.4 }); // prettier-ignore
    }
  }
  // ㅇ: 부채꼴 널을 돌려 붙인 바퀴
  {
    const { x, y, w, t } = strokes.ieung,
      R = w / 2,
      q = R - t,
      [cx, cy] = [-x, y + R],
      turned = { rot: [Math.PI / 2, 0, 0], around: 64 };
    part('ieung', () => {
      lathe('ply', [[R, 0], [q, 0]], [cx, cy, F], { ...turned, density: 0.7 }); // prettier-ignore
      lathe('ink', [[R, 0], [R, DEEP - 0.01], [R - 0.01, DEEP], [R - 0.05, DEEP], [R - 0.055, F]], [cx, cy, 0], turned); // prettier-ignore
      lathe('ink', [[q + 0.055, F], [q + 0.05, DEEP], [q + 0.01, DEEP], [q, DEEP - 0.01], [q, 0]], [cx, cy, 0], turned); // prettier-ignore
      const n = 14,
        seg = (rad, a, l, b) => box('plank', [l, b, 0.12], [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 0.14], { rot: [0, 0, a + Math.PI / 2], skip: 'b', tint: vary(0.26), density: 0.8 }); // prettier-ignore
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) * Math.PI * 2) / n,
          c = (i * Math.PI * 2) / n,
          half = Math.tan(Math.PI / n) * 2;
        seg(R - 0.17, a, (R - 0.17) * half, 0.11);
        seg(q + 0.19, a, (q + 0.16) * half, 0.11);
        box('plank', [t - 0.12, 0.12, 0.1], [cx + Math.cos(c) * (q + t / 2), cy + Math.sin(c) * (q + t / 2), 0.185], { rot: [0, 0, c], skip: 'b', tint: vary(0.3), density: 0.8 }); // prettier-ignore
        for (const rad of [R - 0.17, q + 0.19]) nail(cx + Math.cos(c) * rad, cy + Math.sin(c) * rad, 0.234);
      }
    });
  }
  // ㅣ와 ㄴ
  {
    const [x0, x1, y0, y1] = span(strokes.i);
    part('i', () => flat(x0, x1, y0, y1));
    const { t, s: st } = strokes.nieun,
      [a, b, c, d] = span(strokes.nieun);
    part('nieun', () => {
      flat(a, b, c, c + t, 'lrd');
      flat(b - st, b, c + t, d, 'lru', false);
      box('ink', [b - a - st, 0.05, DEEP], [(a + b - st) / 2, c + t - 0.025, DEEP / 2], { skip: 'b', round: 0.012 });
    });
    // ㅣ는 ㄴ 위에 괴어 놓은 토막에 얹혀 있다
    for (const k of [-0.36, 0.36]) box('beam', [0.2, y0 - c - t, 0.22], [(x0 + x1) / 2 + k, (y0 + c + t) / 2, 0.15], { skip: 'b', tint: vary() }); // prettier-ignore
    /* 버팀목: 획의 등에서 바닥으로 비스듬히. 발치를 모래주머니로 눌러 두었다 */
    const sack = (x, y, z, ry) => lathe('sack', [[0, -0.15], [0.12, -0.145], [0.26, -0.1], [0.31, 0], [0.26, 0.1], [0.12, 0.145], [0, 0.15]], [x, y, z], { rot: [0, ry, 0], squash: 0.62, tint: vary(0.2), density: 0.8, around: 20 }); // prettier-ignore
    const rake = (x, y, foot, z) => {
      strut([foot, low + 0.02, z], [x, y, 0.28], 0.15);
      strut([foot + (x - foot) * 0.42, low + (y - low) * 0.42, z + (0.28 - z) * 0.42], [x, low + 0.35, 0.3], 0.09, 'plank', 0.06);
      box('iron', [0.3, 0.2, 0.05], [x, y, 0.27], { density: 1.2 });
      box('plank', [0.4, 0.07, 0.62], [foot, low + 0.035, z - 0.05], { skip: 'd', tint: 0.8 });
      sack(foot - 0.02, low + 0.2, z + 0.1, 0.4 + foot);
    };
    const xi = (x0 + x1) / 2,
      o = strokes.ieung,
      cx = -o.x;
    rake(xi, y0 + (y1 - y0) * 0.6, xi - (tall ? 0.6 : 0.5), 2.3);
    // ㅇ을 떠받친 두 갈래 버팀목
    const yo = o.y + 0.05;
    for (const k of [-0.75, 0.75]) strut([cx - 0.1, low + (yo - low) * 0.42, 0.72], [cx + k, yo + (tall ? 0.14 : 0.1), 0.24], 0.13);
    strut([cx - 0.1, low, 0.95], [cx - 0.1, low + (yo - low) * 0.46, 0.7], 0.17);
    sack(cx - 0.15, low + 0.15, 1.1, 0.2);
    // 줄은 도르래를 넘어가 모래주머니에 매였다
    const roofY = tall ? -0.36 : top,
      oy = o.y + o.h;
    if (!tall) {
      tube('rope', t2 => [cx + 0.6, oy - 0.1 + t2 * (roofY - oy - 0.2), 0.2 + t2 * 0.7], 0.02, { along: 4, length: 1.6 });
      tube('rope', t2 => [-8.95, 3.6 + t2 * 5, 0.95], 0.02, { along: 2, length: 5 });
      for (const x of [cx + 0.6, -8.95]) lathe('iron', [[0.05, -0.05], [0.2, -0.05], [0.16, 0], [0.2, 0.05], [0.05, 0.05]], [x, top - 0.42, 0.95], { rot: [Math.PI / 2, 0, 0] }); // prettier-ignore
      tube('rope', t2 => [cx + 0.6 + (-8.95 - cx - 0.6) * t2, top - 0.22, 0.95], 0.02, { along: 2, length: 3 });
      lathe('sack', [[0, 0], [0.2, 0.03], [0.27, 0.2], [0.24, 0.45], [0.08, 0.62], [0.05, 0.68], [0.09, 0.74]], [-8.95, 2.95, 0.95], { density: 0.9, around: 20 }); // prettier-ignore
    }
  }

  /* ---------- 오른쪽: 이 일꾼의 자리. 작업대, 보온병, 잔, 도시락, 벽의 그림 ---------- */
  const bx = 5.35,
    bz = 0.62;
  for (let i = 0; i < 3; i++) box('plank', [2.05, 0.07, 0.29], [bx, 0.6, bz - 0.3 + i * 0.3], { tint: vary(0.24) });
  for (const [x, z] of [[-0.9, -0.34], [0.9, -0.34], [-0.9, 0.34], [0.9, 0.34]]) box('beam', [0.1, 0.57, 0.1], [bx + x, 0.285, bz + z], { skip: 'du' }); // prettier-ignore
  box('beam', [1.8, 0.08, 0.06], [bx, 0.2, bz + 0.34]);
  box('plank', [1.86, 0.04, 0.7], [bx, 0.2, bz], { tint: 0.8 });
  lathe('steel', [[0, 0], [0.085, 0], [0.09, 0.02], [0.09, 0.29], [0.075, 0.325], [0.062, 0.33]], [bx + 0.05, 0.635, bz - 0.12], { density: 1.3 }); // prettier-ignore
  lathe('red', [[0.066, 0.33], [0.072, 0.335], [0.072, 0.42], [0.06, 0.435], [0, 0.435]], [bx + 0.05, 0.635, bz - 0.12], { density: 1.3 }); // prettier-ignore
  lathe('enamel', [[0, 0], [0.058, 0], [0.065, 0.012], [0.068, 0.115], [0.072, 0.12], [0.064, 0.118], [0.06, 0.02], [0, 0.018]], [bx - 0.2, 0.635, bz + 0.2], { density: 1.6 }); // prettier-ignore
  lathe('tea', [[0.062, 0.088], [0, 0.0885]], [bx - 0.2, 0.635, bz + 0.2], { around: 16 }); // prettier-ignore
  tube('enamel', t => [bx - 0.134 + Math.sin(t * Math.PI) * 0.045, 0.665 + t * 0.065, bz + 0.2], 0.009, { along: 10, length: 0.2 });
  // 보자기로 싼 도시락
  lathe('cloth', [[0, 0], [0.19, 0.005], [0.235, 0.05], [0.235, 0.15], [0.19, 0.205], [0.08, 0.235], [0.045, 0.255], [0.04, 0.275]], [bx - 0.62, 0.635, bz + 0.05], { squash: 0.74, density: 1.3 }); // prettier-ignore
  for (const k of [-1, 1]) tube('cloth', t => [bx - 0.62 + k * (0.01 + t * 0.15), 0.9 + Math.sin(t * 2.6) * 0.055, bz + 0.05 + t * 0.03], t => 0.012 + Math.sin(t * 3) * 0.032, { along: 12, length: 0.25, density: 1.2 }); // prettier-ignore
  box('drawing', [DRAWING.w, DRAWING.h, 0.006], [DRAWING.x, DRAWING.y, 0.05], { rot: [-0.05, 0, 0.045], skip: 'lrdub', fit: true, round: 0, density: 1.6 }); // prettier-ignore
  // 아래 선반의 연장통
  box('red', [0.62, 0.22, 0.3], [bx - 0.4, 0.33, bz + 0.02], { round: 0.02 });
  tube('iron', t => [bx - 0.62 + t * 0.44, 0.44 + Math.sin(t * Math.PI) * 0.08, bz + 0.02], 0.012, { along: 12, length: 0.5 });

  /* ---------- 왼쪽: 눌린 횟수를 적는 판 ---------- */
  const { x: gx, y: gy, w: gw, h: gh, z: gz } = BOARD;
  if (tall) for (const k of [-0.5, 0.5]) box('beam', [0.1, 1.7, gz - 0.02], [gx + k, 0.85, (gz - 0.02) / 2], { skip: 'db' });
  box('slate', [gw, gh, 0.02], [gx, gy, gz], { fit: true, skip: 'lrdub', round: 0, density: 1.3 });
  for (const k of [-1, 1]) {
    box('plank', [gw + 0.14, 0.07, 0.06], [gx, gy + (k * (gh + 0.07)) / 2, gz + 0.01], { tint: 0.85 });
    box('plank', [0.07, gh, 0.06], [gx + (k * (gw + 0.07)) / 2, gy, gz + 0.01], { tint: 0.85, skip: 'du' });
  }
  box('plank', [gw * 0.6, 0.025, 0.09], [gx, gy - gh / 2 - 0.03, gz + 0.07], { tint: 0.8 });
  box('chalk', [0.075, 0.018, 0.018], [gx + 0.12, gy - gh / 2 - 0.008, gz + 0.07], { rot: [0, 0.4, 0] });

  /* ---------- 바닥: 부러진 기둥의 윗토막, 끊어진 용수철, 상자 ---------- */
  put([-1.75, 0.1, 2.15], [0, 0.35, 0], () => {
    box('beam', [0.95, 0.19, 0.19], [0, 0, 0]);
    for (const [y, z, l] of [[0.05, 0.04, 0.2], [-0.04, 0.05, 0.12], [0.03, -0.05, 0.15], [-0.05, -0.04, 0.24]]) box('plank', [l, 0.055, 0.06], [0.45 + l / 2, y, z], { rot: [0, z * 2, y * 2], tint: 1.1 }); // prettier-ignore
  });
  // 이 용수철도 끊어져서, 밀려 나온 획을 사람이 대신 밀어 넣는다
  const spring = (at, turns, rad, gap, end) => t => {
    const a = t * turns * Math.PI * 2;
    return [
      at[0] + t * turns * gap * end[0] + Math.cos(a) * rad * -end[1],
      at[1] + Math.sin(a) * rad,
      at[2] + t * turns * gap * end[1] + Math.cos(a) * rad * end[0],
    ];
  };
  tube('steel', spring([-3.35, 0.2, 2.5], 5.4, 0.18, 0.12, [0.95, 0.31]), 0.026, { along: 120, around: 8, length: 5, density: 0.5 });
  const crate = (x, y, z, size, ry) =>
    put([x, y, z], [0, ry, 0], () => {
      const t = 0.045,
        h = size / 2;
      for (let i = 0; i < 4; i++)
        for (const [ax, az, rot] of [[0, h - t / 2, 0], [h - t / 2, 0, Math.PI / 2], [-h + t / 2, 0, -Math.PI / 2]]) box('plank', [size - t * 2, size / 4 - 0.018, t], [ax, size * (i + 0.5) * 0.25, az], { rot: [0, rot, 0], tint: vary(0.3), skip: 'blr' }); // prettier-ignore
      for (const kx of [-1, 1]) box('plank', [0.085, size, 0.085], [kx * (h - 0.03), h, h - 0.03], { tint: 0.8, skip: 'd' });
      box('plank', [size + 0.02, 0.04, size + 0.02], [0, size + 0.02, 0], { tint: vary() });
    });
  if (tall) crate(5.6, low, 0.9, 1.1, -0.1);
  else {
    crate(-11.35, 0, 2.4, 0.95, 0.12);
    crate(-11.4, 0.99, 2.35, 0.66, -0.25);
  }

  /* 위: 그림 위에 걸린, 아침이라 꺼 둔 작업등 */
  const [lx, ly, lz] = [5.1, 3.0, 1.2];
  lathe('enamel', [[0.3, 0], [0.31, 0.012], [0.22, 0.1], [0.09, 0.17], [0.06, 0.26], [0, 0.27]], [lx, ly, lz], { around: 36, tint: [0.16, 0.27, 0.24] }); // prettier-ignore
  lathe('enamel', [[0, 0.16], [0.085, 0.155], [0.215, 0.09], [0.3, 0]], [lx, ly, lz], { around: 36 }); // prettier-ignore
  lathe('bulb', [[0, -0.02], [0.04, -0.01], [0.055, 0.03], [0.045, 0.08], [0.025, 0.12]], [lx, ly, lz], { around: 14 }); // prettier-ignore
  tube('iron', t => [lx, ly + 0.26 + t * (top - ly - 0.3), lz], 0.01, { along: 2, length: 2 });

  // 앉아 본 적 없는 걸상
  put([3.55, 0, 2.7], [0, 0.5, 0], () => {
    lathe('plank', [[0, 0.4], [0.2, 0.4], [0.22, 0.415], [0.22, 0.445], [0.2, 0.46], [0, 0.46]], [0, 0, 0], { tint: 1.05 }); // prettier-ignore
    for (const a of [0, 1, 2]) {
      const t = (a * Math.PI * 2) / 3;
      tube('beam', k => [Math.cos(t) * (0.2 - k * 0.09), k * 0.41, Math.sin(t) * (0.2 - k * 0.09)], 0.022, { along: 2, length: 0.4 });
    }
  });
  // 사다리는 천장의 어두운 구멍으로 이어진다
  put([5.62, 0, 1.75], [-0.17, -Math.PI / 2 + 0.25, 0], () => {
    for (const k of [-0.25, 0.25]) box('beam', [0.075, top + 0.2, 0.1], [k, top / 2, 0], { skip: 'd' });
    for (let y = 0.35; y < top - 0.1; y += 0.42) box('plank', [0.46, 0.05, 0.07], [0, y, 0], { skip: 'lr' });
  });

  const height = pack(s.patches, ATLAS),
    of = id => mesh(s.patches.filter(p => p.part === id), ATLAS, height); // prettier-ignore
  return {
    patches: s.patches,
    height,
    piles: of(null),
    parts: Object.fromEntries([...new Set(s.patches.map(p => p.part).filter(Boolean))].map(id => [id, of(id)])),
  };
}
