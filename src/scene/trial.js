// 셋째 장면의 방: 방문자가 친 말의 뒤. 오후 두 시 반, 오른쪽 창으로 낮은 볕이 길게 든다.
// 위에는 글자판을 끼우는 발판, 아래에는 커다란 ㅇ을 실은 수레의 길과, 가운데가 뚫린 파란 ㅁ이 있다.
// 1은 일꾼의 키, 바닥이 y = 0, 글자의 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다. 획과 사람의 자리는 trial-letters.js에 있다.
// 세로로 긴 화면에서는 두 층이다: 위층에 글자와 수레, 아래층에 ㅁ(typestack.js).
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry } from './shell.js';
import { span, timber } from './timber.js';
import { LAYOUTS, PLACES } from './trial-letters.js';

const ROOMS = {
    wide: { left: -8.3, right: 9.7, top: 8.95, deep: 4.6 },
    tall: { left: -5, right: 5.6, top: 14.6, deep: 4.6 },
  },
  WINDOWS = {
    wide: [{ y0: 1.1, y1: 8.4, z0: 1.05, z1: 4.2 }],
    tall: [
      { y0: 8.1, y1: 14, z0: 1.05, z1: 4.2 },
      { y0: 0.7, y1: 6.5, z0: 1.05, z1: 4.2 },
    ],
  },
  PAPERS = {
    wide: { x: 10.6, mid: 0.7, down: 3.2, up: 11.2 },
    tall: { x: 7.4, mid: 0.3, down: 4, up: 17 },
  };
// 해는 1204의 반대쪽으로 넘어와 낮게 든다
export const SUN = (v => v.map(c => c / Math.hypot(...v)))([0.83, 0.45, 0.22]);

export function define(kind) {
  const ROOM = ROOMS[kind],
    windows = WINDOWS[kind],
    wide = kind === 'wide',
    { y0, y1, z0, z1 } = windows[0];
  return {
    kind,
    name: wide ? 'trial' : 'typestack',
    strokes: LAYOUTS[kind].strokes,
    place: PLACES[kind],
    ROOM,
    PAPER: PAPERS[kind],
    SUN,
    LIGHT: {
      sun: [4.5, 3.6, 2.5],
      sky: wide ? [2.5, 2.6, 2.75] : [3, 3.1, 3.3],
      paper: [0.36, 0.345, 0.32],
      fill: [0.26, 0.24, 0.22],
    },
    AIM: wide ? [0.4, 3.4, 2] : [0, 7, 2],
    SPAN: wide ? [6, 9.8] : [4.6, 9.8], // 그림자를 재는 넓이
    HEART: wide ? [1.5, 3.6, 2.2] : [0.6, 9.4, 2.2],
    WIDE: [-ROOM.left - 0.1, ROOM.right - 0.1],
    OUT: 0.3,
    BEAM: { color: '#ffd9a0', opacity: 0.08, far: 12 },
    pane: (u, v) => [ROOM.right - 0.05, y0 + v * (y1 - y0), z0 + u * (z1 - z0)],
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
export const { name, ROOM, LIGHT, sky, buildRoom } = define('wide');

function assemble(kind) {
  const s = createShapes(37),
    { r, box, lathe, tube, put } = s,
    ROOM = ROOMS[kind],
    { left, right, top, deep } = ROOM,
    P = PAPERS[kind],
    { strokes } = LAYOUTS[kind],
    tall = kind === 'tall',
    { base, CELLS, CHECK, DECK, LADDER, PILE, STACK, TRACK } = PLACES[kind],
    { face, vary } = carpentry(s, ROOM),
    { floor, roof, side, sash, nail, strut, flat, frame } = timber(s, ROOM, vary),
    mid = (left + right) / 2;

  /* ---------- 껍데기 ---------- */
  box('paper', [P.x * 2, P.up + P.down, 0.02], [P.mid, (P.up - P.down) / 2, -0.01], { skip: 'lrdub', round: 0, fit: true, density: 0.4 });
  floor(0);
  roof(top);
  if (tall) {
    floor(base);
    box('dark', [right - left, 0.04, deep], [mid, base - 0.2, deep / 2], { skip: 'lrbuf', density: 0.4, tint: 2.2 });
    for (let x = left + 0.7; x < right; x += 1.62) box('beam', [0.15, 0.16, deep - 0.2], [x, base - 0.28, deep / 2], { skip: 'u', density: 0.5, tint: vary() }); // prettier-ignore
  }
  side(left - 0.06, 0, top, 0, deep);
  let from = 0;
  for (const W of [...WINDOWS[kind]].sort((a, b) => a.y0 - b.y0)) {
    const x = right + 0.06;
    side(x, from, W.y0, 0, deep);
    side(x, W.y0, W.y1, 0, W.z0);
    side(x, W.y0, W.y1, W.z1, deep);
    from = W.y1;
    sash(W);
  }
  side(right + 0.06, from, top, 0, deep);
  /* 방의 바깥. 인형극 무대처럼 어두운 널로 막는다 */
  face(P.mid - P.x, left + 0.03, -P.down, P.up);
  face(right - 0.03, P.mid + P.x, -P.down, P.up);
  face(left, right, top - 0.05, P.up);
  face(left, right, -P.down, -0.34);

  /* ---------- 기둥과 가로대 ---------- */
  const post = (x, a, b, w = 0.17, d = 0.2) => box('beam', [w, b - a, d], [x, (a + b) / 2, d / 2], { skip: 'dub', tint: vary() }),
    rail = (a, b, y, h = 0.1, d = 0.12) => box('beam', [b - a, h, d], [(a + b) / 2, y, d / 2], { skip: 'lrb', tint: vary() });
  rail(left, right, 0.05);
  rail(left, right, top - 0.12, 0.24, 0.24);
  if (tall) {
    rail(left, right, base + 0.05);
    for (const x of [left + 0.25, right - 0.25]) post(x, 0, top);
    for (const x of [-3.8, 3.8]) post(x, 0, base - 0.2);
    rail(-3.8, 3.8, 5.75, 0.14, 0.18);
  } else for (const x of [left + 0.25, -2.2, right - 0.25]) post(x, 0, x === -2.2 ? DECK.y - 0.1 : top);

  /* ---------- 글자 칸: 위아래의 턱과 칸 사이의 기둥 ---------- */
  const row = [CELLS.first - (CELLS.count - 0.5) * CELLS.gap, CELLS.first + CELLS.gap / 2],
    low = CELLS.y - CELLS.h / 2,
    high = CELLS.y + CELLS.h / 2;
  box('beam', [row[1] - row[0] + 0.1, 0.08, 0.19], [(row[0] + row[1]) / 2, low - 0.05, 0.095], { skip: 'b', tint: 1.15 });
  box('beam', [row[1] - row[0] + 0.1, 0.12, 0.17], [(row[0] + row[1]) / 2, high + 0.08, 0.085], { skip: 'b', tint: 1.15 });
  for (let i = 0; i <= CELLS.count; i++) {
    const x = row[1] - i * CELLS.gap;
    post(x, low, top, 0.1, 0.15);
    // 글자판을 붙드는 걸쇠
    for (const y of [low + CELLS.h * 0.2, high - CELLS.h * 0.2]) {
      box('iron', [0.26, 0.06, 0.03], [x, y, 0.175], { density: 1.3 });
      nail(x, y, 0.19, 0.022);
    }
  }

  /* ---------- 발판. 벽과의 사이에 글자판이 지나다니는 틈이 있다 ---------- */
  const K = DECK,
    n = 3,
    depth = (K.z - K.z0) / n;
  for (let i = 0; i < n; i++)
    for (let x = K.x0; x < K.x1 - 0.05;) {
      const w = Math.min(K.x1 - x, 1.9 + r() * 1.3);
      box('plank', [w - 0.014, 0.06, depth - 0.014], [x + w / 2, K.y - 0.03, K.z0 + depth * (i + 0.5)], { tint: vary(0.26) });
      x += w;
    }
  for (const z of [K.z0 + 0.06, K.z - 0.06]) box('beam', [K.x1 - K.x0, 0.12, 0.08], [(K.x0 + K.x1) / 2, K.y - 0.12, z], { tint: vary() });
  {
    // 벽에서 나온 팔과 버팀목. ㅇ이 그 밑으로 지나간다
    const ring = TRACK.y + strokes.level.t,
      down = Math.min(0.86, K.y - ring - 0.04),
      count = tall ? 4 : 6;
    for (let i = 0; i <= count; i++) {
      const x = K.x0 + 0.12 + ((K.x1 - K.x0 - 0.24) * i) / count;
      box('beam', [0.1, 0.1, K.z - 0.04], [x, K.y - 0.23, K.z / 2], { skip: 'b', tint: vary() });
      strut([x, K.y - down, 0.1], [x, K.y - 0.24, K.z - 0.14], 0.085);
    }
    // 끝은 천장에 매달았다
    const hook = Math.min(top, K.y + 5);
    for (const x of [K.x0 + 0.07, K.x1 - 0.07]) tube('rope', t => [x, K.y - 0.2 + t * (hook - K.y + 0.2), K.z - 0.05], 0.021, { along: 2, length: 4 }); // prettier-ignore
  }
  /* 사다리 */
  {
    const rise = K.y - base,
      lean = Math.atan2(LADDER.foot - LADDER.top, rise),
      l = (rise + 0.2) / Math.cos(lean);
    put([LADDER.x, base, LADDER.foot], [-lean, 0, 0], () => {
      for (const k of [-0.2, 0.2]) box('plank', [0.06, l, 0.075], [k, l / 2, 0], { skip: 'd', tint: 0.95, density: 0.8 });
      for (let y = 0.25; y < l - 0.1; y += 0.28) box('plank', [0.37, 0.04, 0.055], [0, y, 0], { skip: 'lr', tint: vary() });
    });
  }

  /* ---------- 세워 둔 글자판. 아직 아무것도 적히지 않았다 ---------- */
  for (let i = 0; i < 3; i++)
    put([STACK.x + (i - 1) * 0.07, base, 0.07 + i * 0.055], [0, 0, (i - 1) * 0.012], () => {
      box('ink', [CELLS.w - 0.04, CELLS.h - 0.04, 0.035], [0, CELLS.h / 2, 0], { skip: 'd', round: 0.008, density: 0.5 });
      box('ply', [CELLS.w - 0.14, CELLS.h - 0.14, 0.012], [0, CELLS.h / 2, 0.02], { skip: 'b', round: 0, density: 0.5, tint: vary(0.2) });
    });

  /* ---------- ㅡ: 긴 널. 그 앞으로 수레가 ㅇ을 싣고 지나간다 ---------- */
  {
    const [a, b, c, d] = span(strokes.level);
    flat(a, b, c, d, 'lrdu', false);
    for (let i = 0; i < 4; i++)
      box('beam', [0.13, c - base, 0.16], [a + 0.5 + ((b - a - 1) * i) / 3, (base + c) / 2, 0.08], { skip: 'dub', tint: vary() });
  }
  const T = TRACK,
    [x0, x1] = [T.full - 0.62, T.zero + 0.62];
  for (const z of [T.z - 0.2, T.z + 0.2])
    box('iron', [x1 - x0, 0.035, 0.035], [(x0 + x1) / 2, base + 0.018, z], { skip: 'd', density: 1.2 });
  for (let x = x0 + 0.2; x < x1; x += 0.5) box('beam', [0.12, 0.025, 0.62], [x, base + 0.012, T.z], { skip: 'd', tint: vary(0.3) });
  for (const x of [x0, x1]) {
    box('beam', [0.14, 0.4, 0.5], [x, base + 0.2, T.z], { skip: 'd', tint: vary() });
    box('sack', [0.07, 0.24, 0.42], [x + (x === x0 ? 0.1 : -0.1), base + 0.22, T.z], { round: 0.03 });
  }

  /* ---------- ㅁ: 파란 틀. 가운데가 뚫려 있어 체크 표시가 올라온다 ---------- */
  frame(strokes.human, 'blue');
  for (const k of [-1, 1]) strut([CHECK.x + k * (strokes.human.w / 2 - 0.4), strokes.human.t * 1.6, 0.2], [CHECK.x + k * (strokes.human.w / 2 - 0.2), 0.04, 1.15], 0.12); // prettier-ignore
  lathe('iron', [[0.03, 0.012], [0.075, 0.014], [0.08, 0.004], [0.08, 0]], [CHECK.x, CHECK.ground, CHECK.z], { density: 1.6 }); // prettier-ignore

  /* ---------- 떨어지면 받아 주는 자루 더미 ---------- */
  const sack = (x, y, z, size, turn) =>
    put([x, y, z], [0, turn, 0], () => {
      lathe('sack', [[0, 0], [0.24, 0.005], [0.31, 0.06], [0.32, 0.12], [0.27, 0.19], [0.12, 0.225], [0.05, 0.24], [0.075, 0.29], [0.03, 0.285], [0, 0.26]].map(([a, b]) => [a * size, b * size]), [0, 0, 0], { rot: [0.08, 0, -0.07], around: 26, tint: vary(0.2) }); // prettier-ignore
      lathe('rope', [[0.045, 0.232], [0.062, 0.238], [0.062, 0.25], [0.045, 0.256]].map(([a, b]) => [a * size, b * size]), [0, 0, 0], { rot: [0.08, 0, -0.07], around: 14 }); // prettier-ignore
    });
  for (const [x, y, z, size, turn] of [[0.3, 0, -0.65, 1.1, 0.4], [-0.27, 0, -0.63, 1, 2.1], [0.05, 0, -0.06, 1.05, 4], [0.62, 0, 0, 0.95, 1], [0.6, 0.17, -0.5, 0.8, 5], [0.42, 0, 0.55, 0.9, 2.6]]) sack(PILE.x + x, base + y, PILE.z + z, size, turn); // prettier-ignore

  /* ---------- 살림: 상자, 칠 통과 붓, 글자의 본 ---------- */
  const crate = (x, y, z, [w, h, d], ry) =>
    put([x, y, z], [0, ry, 0], () => {
      const rows = Math.max(1, Math.round(h / 0.15)),
        t = 0.035;
      for (let i = 0; i < rows; i++) {
        const o = { tint: vary(0.3) },
          hi = h / rows - 0.014,
          at = (h * (i + 0.5)) / rows;
        box('plank', [w, hi, t], [0, at, d / 2 - t / 2], { ...o, skip: 'b' });
        for (const k of [-1, 1]) box('plank', [t, hi, d - t * 2], [k * (w / 2 - t / 2), at, 0], { ...o, skip: 'fb' });
      }
      for (let i = 0; i < 3; i++) box('plank', [w + 0.02, 0.028, d / 3 - 0.01], [0, h + 0.012, (i - 1) * (d / 3)], { tint: vary(0.3) });
    });
  const pot = (x, y, z, paint) => {
    lathe('steel', [[0, 0], [0.13, 0], [0.135, 0.2], [0.142, 0.205], [0.128, 0.2], [0.125, 0.16]], [x, y, z], {}); // prettier-ignore
    lathe(
      paint,
      [
        [0.125, 0.165],
        [0, 0.168],
      ],
      [x, y, z],
      { density: 1.4 },
    );
  };
  const bench = (x, y, z) => {
    crate(x, y, z, [0.8, 0.44, 0.5], 0.05);
    pot(x - 0.2, y + 0.47, z, 'ink');
    pot(x + 0.14, y + 0.47, z + 0.05, 'enamel');
    box('plank', [0.42, 0.025, 0.04], [x - 0.02, y + 0.69, z + 0.1], { rot: [0, 0.5, 0.05], tint: 1.1 });
  };
  if (tall) {
    crate(-4.35, base, 0.75, [0.85, 0.7, 0.75], 0.08);
    crate(-4.35, 0, 0.8, [0.95, 0.8, 0.8], -0.06);
    crate(-4.3, 0.84, 0.76, [0.6, 0.46, 0.55], 0.16);
    bench(4.5, 0, 0.8);
  } else {
    crate(-7.75, 0, 1.5, [0.85, 0.72, 0.75], 0.08);
    crate(-7.75, 0.76, 1.46, [0.6, 0.46, 0.52], -0.14);
    bench(-2.2, 0, 0.62);
  }

  const height = pack(s.patches, ATLAS);
  return { patches: s.patches, height, piles: mesh(s.patches, ATLAS, height) };
}
