// 세 번째 장면의 방: 직접 써 보는 자리의 뒤. 오후, 옆 창으로 낮은 볕이 길게 든다. 위에는 활자를 끼우는 발판, 아래에는 수레의 길.
// 1은 일꾼의 키, 바닥이 y = 0, 앞면의 판 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다. 앞면의 왼쪽은 여기서 +x다.
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry, PAPER } from './shell.js';

export const ROOM = { left: -6.4, right: 6.2, top: 6.7, deep: 4.4 },
  // 앞면(scene.css의 .trial)과 같은 자리를 쓴다
  CELLS = { count: 10, first: 4.14, gap: 0.62, size: 0.54, y: 2.39 }, // 글자 칸. first는 첫 칸의 x
  DECK = { x0: -2.95, x1: 4.8, y: 1.76, z: 1.0 }, // 활자를 끼우는 발판
  CHEST = { x: -2.6, z: 0.5, h: 0.3 }, // 활자 상자
  PILE = { x: -3.45, y: 0.2, z: 1.35 }, // 떨어지면 받아 주는 자루 더미
  LADDER = { x: -1.2, foot: 1.42, top: 1.08 },
  TRACK = { zero: 4.1, full: -1.3, y: 1.12, z: 0.6 }, // 앞면의 0과 100이 놓이는 x
  START = 70,
  CHECK = { x: -2.3, y: 1.2, rest: 0.72, size: 0.42, z: 0.28 }; // 체크 표시를 드는 자리
export const cellAt = i => CELLS.first - i * CELLS.gap,
  cartAt = value => TRACK.zero + (TRACK.full - TRACK.zero) * (value / 100),
  slope = y => LADDER.foot + (LADDER.top - LADDER.foot) * (y / DECK.y); // 사다리의 높이 y에서 z

// 오후 두 시 반의 해. 옆 벽의 큰 창으로 낮게 든다
export const SUN = (v => v.map(c => c / Math.hypot(...v)))([0.83, 0.47, 0.2]),
  WINDOW = { y0: 0.75, y1: 6.25, z0: 0.95, z1: 4.05 };

export const name = 'trial',
  LIGHT = {
    sun: [4.7, 3.75, 2.55],
    sky: [2.7, 2.75, 2.9],
    paper: [0.45, 0.425, 0.385],
    fill: [0.3, 0.27, 0.245],
  },
  AIM = [-0.1, 2.2, 2.0],
  SPAN = 7.2,
  SHADE = {
    axis: 'x',
    at: ROOM.right + 0.3,
    walls: [[-9, WINDOW.y0, -9, 14], [WINDOW.y1, 16, -9, 14], [WINDOW.y0, WINDOW.y1, -9, WINDOW.z0], [WINDOW.y0, WINDOW.y1, WINDOW.z1, 14]],
  }, // prettier-ignore
  HEART = [0.6, 1.1, 1.9],
  OUT = 0.1,
  BEAM = { color: '#ffd394', opacity: 0.085, far: 8.5 },
  pane = (u, v) => [ROOM.right, WINDOW.y0 + v * (WINDOW.y1 - WINDOW.y0), WINDOW.z0 + u * (WINDOW.z1 - WINDOW.z0)],
  sky = (ox, oy, oz, dx, dy, dz) => {
    if (dx <= 0 || ox >= ROOM.right) return 0;
    const t = (ROOM.right + 0.14 - ox) / dx,
      y = oy + dy * t,
      z = oz + dz * t;
    return y > WINDOW.y0 && y < WINDOW.y1 && z > WINDOW.z0 && z < WINDOW.z1 ? t : 0;
  };

export function buildRoom() {
  const s = createShapes(37),
    { r, box, lathe, tube, put } = s,
    { left, right, top, deep } = ROOM,
    wide = right - left,
    mid = (left + right) / 2,
    { face, planks, vary } = carpentry(s, ROOM);
  planks();

  /* 기둥과 가로대 */
  const D = 0.12,
    post = (x, from, to, w = 0.16) => box('beam', [w, to - from, D], [x, (from + to) / 2, D / 2], { skip: 'dub', tint: vary() }),
    rail = (from, to, y, h = 0.12, d = 0.1) => box('beam', [to - from, h, d], [(from + to) / 2, y, d / 2], { skip: 'lrb', tint: vary() });
  for (const x of [-5.2, -2.95, 4.95]) post(x, 0, top);
  post(1.0, 3.1, top);
  rail(left, right, 0.05, 0.1, 0.12);
  rail(left, right, top - 0.12, 0.24, 0.24);
  rail(-2.95, 4.95, 3.12, 0.18, 0.18);
  rail(left, right, 4.95, 0.13, 0.13);
  rail(left, -2.95, 2.3);

  /* 활자를 끼우는 홈: 위아래의 턱과 칸막이 */
  const { size, gap, count, y: middle } = CELLS,
    row = [cellAt(count - 1) - gap / 2, cellAt(0) + gap / 2],
    long = row[1] - row[0];
  box('beam', [long + 0.1, 0.07, 0.2], [(row[0] + row[1]) / 2, middle - size / 2 - 0.04, 0.1], { skip: 'b', tint: 1.2 });
  box('beam', [long + 0.1, 0.07, 0.13], [(row[0] + row[1]) / 2, middle + size / 2 + 0.05, 0.065], { skip: 'b', tint: 1.2 });
  for (let i = 0; i <= count; i++) box('beam', [0.04, size + 0.06, 0.12], [row[1] - i * gap, middle, 0.06], { skip: 'bdu', tint: vary() });

  /* 발판 */
  const K = DECK,
    deck = K.x1 - K.x0,
    n = 3;
  for (let i = 0; i < n; i++) {
    let x = K.x0;
    while (x < K.x1 - 0.05) {
      const w = Math.min(K.x1 - x, 1.7 + r() * 1.1),
        d = (K.z - 0.14) / n;
      box('plank', [w - 0.012, 0.06, d - 0.014], [x + w / 2, K.y - 0.03, 0.14 + d * (i + 0.5)], { tint: vary(0.26) });
      x += w;
    }
  }
  box('beam', [deck, 0.13, 0.08], [(K.x0 + K.x1) / 2, K.y - 0.125, K.z - 0.05], { tint: vary() });
  box('beam', [deck, 0.13, 0.08], [(K.x0 + K.x1) / 2, K.y - 0.125, 0.2], { tint: vary() });
  for (const x of [K.x0 + 0.06, 1.55, K.x1 - 0.06]) {
    box('beam', [0.11, K.y - 0.06, 0.11], [x, (K.y - 0.06) / 2, K.z - 0.05], { skip: 'du', tint: vary() });
    box('beam', [0.1, 0.1, K.z - 0.2], [x, K.y - 0.24, K.z / 2 + 0.06], { tint: vary() });
  }
  for (const [x, k] of [[K.x0 + 0.06, 1], [1.55, -1], [1.55, 1], [K.x1 - 0.06, -1]]) box('beam', [0.065, 0.62, 0.065], [x + k * 0.23, K.y - 0.4, K.z - 0.05], { rot: [0, 0, k * -0.8], tint: vary() }); // prettier-ignore

  /* 사다리 */
  {
    const tall = K.y + 0.2,
      lean = Math.atan2(LADDER.foot - LADDER.top, K.y);
    put([LADDER.x, 0, LADDER.foot], [-lean, 0, 0], () => {
      const h = tall / Math.cos(lean);
      for (const k of [-0.19, 0.19]) box('plank', [0.055, h, 0.07], [k, h / 2, 0], { skip: 'd', tint: 0.95 });
      for (let y = 0.22; y < K.y + 0.05; y += 0.25) box('plank', [0.36, 0.04, 0.05], [0, y, 0], { skip: 'lr', tint: vary() });
    });
  }

  /* 수레의 길: 바닥의 쇠줄과, 종이에 난 긴 틈 */
  const T = TRACK,
    from = T.full - 0.35,
    to = T.zero + 0.35;
  for (const z of [T.z - 0.2, T.z + 0.2]) box('iron', [to - from, 0.035, 0.035], [(from + to) / 2, 0.018, z], { skip: 'd', density: 1.2 });
  for (let x = from + 0.2; x < to; x += 0.46) box('beam', [0.12, 0.025, 0.62], [x, 0.012, T.z], { skip: 'd', tint: vary(0.3) });
  for (const x of [from, to]) {
    box('beam', [0.14, 0.4, 0.5], [x, 0.2, T.z], { skip: 'd', tint: vary() });
    box('sack', [0.07, 0.24, 0.42], [x + (x < 0 ? 0.1 : -0.1), 0.22, T.z], { round: 0.03 });
  }
  for (const k of [-1, 1]) box('beam', [to - from - 0.1, 0.05, 0.05], [(from + to) / 2, T.y + k * 0.075, 0.025], { skip: 'b', tint: 1.15 });

  /* 체크 표시가 올라오는 창 */
  const C = CHECK,
    half = C.size / 2 + 0.05;
  for (const k of [-1, 1]) {
    box('beam', [C.size + 0.16, 0.05, 0.06], [C.x, C.y + k * half, 0.03], { skip: 'b', tint: 1.15 });
    box('beam', [0.05, C.size + 0.06, 0.06], [C.x + k * half, C.y, 0.03], { skip: 'b', tint: 1.15 });
  }

  /* 활자 상자 */
  const crate = (x, y, z, [w, h, d], ry, open) =>
    put([x, y, z], [0, ry, 0], () => {
      const rows = Math.max(1, Math.round(h / 0.15)),
        t = 0.03;
      for (let i = 0; i < rows; i++) {
        const o = { tint: vary(0.3) },
          high = h / rows - 0.012,
          up = (h * (i + 0.5)) / rows;
        box('plank', [w, high, t], [0, up, d / 2 - t / 2], o);
        if (open) box('plank', [w, high, t], [0, up, -d / 2 + t / 2], o);
        for (const k of [-1, 1]) box('plank', [t, high, d - t * 2], [k * (w / 2 - t / 2), up, 0], { ...o, skip: 'fb' });
      }
      if (!open)
        for (let i = 0; i < 3; i++) box('plank', [w + 0.02, 0.028, d / 3 - 0.01], [0, h + 0.012, (i - 1) * (d / 3)], { tint: vary(0.3) });
    });
  const tile = (x, y, z, rot, w = 0.4) => box('enamel', [w, w, 0.09], [x, y, z], { rot, tint: vary(0.1), density: 1.1 });
  crate(CHEST.x, K.y, CHEST.z, [0.56, CHEST.h, 0.5], 0, true);
  for (let i = 0; i < 5; i++) tile(CHEST.x - 0.17 + i * 0.085, K.y + 0.2 + (i % 2) * 0.03, CHEST.z, [0, Math.PI / 2 + (r() - 0.5) * 0.2, (r() - 0.5) * 0.3], 0.34); // prettier-ignore

  /* 떨어지면 받아 주는 자루 더미 */
  const sack = (x, y, z, size, turn) =>
    put([x, y, z], [0, turn, 0], () => {
      lathe('sack', [[0, 0], [0.24, 0.005], [0.31, 0.06], [0.32, 0.12], [0.27, 0.19], [0.12, 0.225], [0.05, 0.24], [0.075, 0.29], [0.03, 0.285], [0, 0.26]].map(([a, b]) => [a * size, b * size]), [0, 0, 0], { rot: [0.08, 0, -0.07], around: 26, tint: vary(0.2) }); // prettier-ignore
      lathe('rope', [[0.045, 0.232], [0.062, 0.238], [0.062, 0.25], [0.045, 0.256]].map(([a, b]) => [a * size, b * size]), [0, 0, 0], { rot: [0.08, 0, -0.07], around: 14 }); // prettier-ignore
    });
  for (const [x, y, z, size, turn] of [[-3.75, 0, 1.15, 1.1, 0.4], [-3.18, 0, 1.12, 1, 2.1], [-3.5, 0, 1.66, 1.05, 4], [-4.15, 0, 1.6, 0.9, 1], [-4.1, 0.17, 1.12, 0.8, 5]]) sack(x, y, z, size, turn); // prettier-ignore

  /* 창이 난 오른쪽 벽과, 막힌 왼쪽 벽 */
  const N = WINDOW,
    slab = (x, y0, y1, z0, z1) => {
      const rows = Math.max(1, Math.round((y1 - y0) / 0.42));
      for (let i = 0; i < rows; i++) box('wall', [0.12, (y1 - y0) / rows - 0.012, z1 - z0], [x, y0 + ((y1 - y0) / rows) * (i + 0.5), (z0 + z1) / 2], { tint: vary(0.22), skip: x < 0 ? 'ldub' : 'rdub' }); // prettier-ignore
    };
  slab(left - 0.06, 0, top, 0, deep);
  box('dark', [0.1, top + 0.4, deep], [left - 0.2, top / 2, deep / 2], { skip: 'dub', density: 0.3 });
  slab(right + 0.06, 0, N.y0, 0, deep);
  slab(right + 0.06, N.y1, top, 0, deep);
  slab(right + 0.06, N.y0, N.y1, 0, N.z0);
  slab(right + 0.06, N.y0, N.y1, N.z1, deep);
  for (const y of [N.y0, N.y1]) box('beam', [0.2, 0.1, N.z1 - N.z0 + 0.2], [right + 0.02, y, (N.z0 + N.z1) / 2], { tint: vary() });
  for (const z of [N.z0, N.z1]) box('beam', [0.2, N.y1 - N.y0, 0.1], [right + 0.02, (N.y0 + N.y1) / 2, z], { tint: vary() });
  for (const y of [2.5, 4.3]) box('beam', [0.08, 0.055, N.z1 - N.z0], [right + 0.04, y, (N.z0 + N.z1) / 2], { tint: vary() });
  box('beam', [0.08, N.y1 - N.y0, 0.055], [right + 0.04, (N.y0 + N.y1) / 2, (N.z0 + N.z1) / 2], { tint: vary() });
  // 창턱의 화분
  lathe('red', [[0, 0], [0.09, 0], [0.12, 0.17], [0.135, 0.17], [0.135, 0.21], [0.11, 0.21], [0.1, 0.17], [0, 0.17]], [right - 0.12, N.y0 + 0.05, 1.5], {}); // prettier-ignore

  /* 천장과 방의 바깥 */
  box('dark', [wide, 0.1, deep], [mid, top + 0.05, deep / 2], { skip: 'lrb', density: 0.5, tint: 2.2 });
  for (const x of [-4.6, -2.1, 0.4, 2.9, 5.2]) box('beam', [0.17, 0.26, deep - 0.25], [x, top - 0.13, deep / 2 + 0.12], { skip: 'u', density: 0.6, tint: vary() }); // prettier-ignore
  face(-PAPER.x, left + 0.03, -PAPER.down, PAPER.up);
  face(right - 0.03, PAPER.x, -PAPER.down, PAPER.up);
  face(left, right, top + 0.02, PAPER.up);
  face(left, right, -PAPER.down, -0.34);

  /* 살림: 활자 선반, 쌓아 둔 상자, 바닥에 흩어진 활자 */
  put([-5.35, 0, 0.42], [0, 0, 0], () => {
    for (const x of [-0.72, 0.72]) box('beam', [0.07, 2.05, 0.4], [x, 1.02, 0], { skip: 'd', tint: vary() });
    for (const y of [0.35, 0.95, 1.55]) {
      box('plank', [1.4, 0.05, 0.4], [0, y, 0], { tint: vary(0.2) });
      for (let x = -0.58; x < 0.5;) {
        const w = 0.075 + r() * 0.03;
        if (r() < 0.82)
          box('enamel', [w - 0.01, 0.36, 0.3], [x, y + 0.21, 0.02], {
            rot: [0, 0, r() < 0.15 ? -0.16 : 0],
            tint: vary(0.14),
            density: 0.8,
          });
        x += w + (r() < 0.12 ? 0.12 : 0);
      }
    }
  });
  crate(5.55, 0, 0.62, [0.95, 0.72, 0.75], -0.06);
  crate(5.6, 0.76, 0.58, [0.62, 0.48, 0.52], 0.2);
  crate(3.5, 0, 2.55, [0.72, 0.36, 0.5], -0.24, true);
  for (let i = 0; i < 4; i++) tile(3.32 + i * 0.12, 0.24, 2.56, [0, 1.3, 0.1 - i * 0.06], 0.32);
  tile(2.55, 0.05, 2.9, [-Math.PI / 2, 0, 0.5]);
  tile(-0.7, 0.05, 3.0, [-Math.PI / 2, 0, -0.3]);
  // 벽에 건 망치들과 등
  for (const [i, h] of [0.4, 0.5].entries()) {
    box('plank', [0.045, h, 0.04], [-3.5 - i * 0.3, 2.95 - h / 2, 0.06], { tint: vary(0.3) });
    box('iron', [0.18, 0.08, 0.06], [-3.5 - i * 0.3, 2.95, 0.065], { density: 1.4 });
  }
  box('beam', [0.8, 0.07, 0.07], [-3.65, 3.08, 0.05], { skip: 'b' });
  tube('iron', t => [1.6, 5.9 + t * 0.8, 1.7], 0.01, { along: 3, length: 0.8 });
  lathe('steel', [[0.03, 0.16], [0.06, 0.13], [0.3, 0], [0.31, -0.01], [0.29, 0], [0.05, 0.11], [0, 0.12]], [1.6, 5.75, 1.7], {}); // prettier-ignore
  lathe('bulb', [[0, -0.07], [0.05, -0.05], [0.065, 0], [0.04, 0.06], [0, 0.08]], [1.6, 5.79, 1.7], {}); // prettier-ignore

  const height = pack(s.patches, ATLAS);
  return { patches: s.patches, height, piles: mesh(s.patches, ATLAS, height) };
}
