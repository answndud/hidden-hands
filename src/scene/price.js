// 넷째 장면의 방: "0"과 요금판의 뒤. 저녁, 지는 해가 옆 창으로 낮고 붉게 든다.
// 한쪽에는 구르려는 커다란 0, 다른 쪽에는 층마다 한 사람이 지렛대로 요금판을 드는 세 층짜리 다락이 있다.
// 1은 일꾼의 키, 바닥이 y = 0, 글자의 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다. 획과 사람의 자리는 price-letters.js에 있다.
// 세로로 긴 화면에서는 다락 위에 0이 올라가 네 층이 된다(pricestack.js).
import { LAYOUTS, PLACES } from './price-letters.js';
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry } from './shell.js';
import { span, timber } from './timber.js';

const ROOMS = {
    wide: { left: -8.2, right: 8.4, top: 8.95, deep: 4.4 },
    tall: { left: -4.7, right: 5.1, top: 14.9, deep: 4.4 },
  },
  WINDOWS = {
    wide: [{ y0: 0.7, y1: 7.9, z0: 0.95, z1: 4.05 }],
    tall: [
      { y0: 8.7, y1: 14.2, z0: 0.95, z1: 4.05 },
      { y0: 0.6, y1: 7.1, z0: 0.95, z1: 4.05 },
    ],
  },
  PAPERS = {
    wide: { x: 10.6, mid: 0.1, down: 3.2, up: 11.2 },
    tall: { x: 7.4, mid: 0.2, down: 4, up: 17 },
  };
// 여섯 시 사십 분의 해. 지평선에 거의 닿았다
export const SUN = (v => v.map(c => c / Math.hypot(...v)))([0.92, 0.25, 0.32]),
  DECK = { z0: 0.36, z1: 1.95 }; // 다락의 바닥. 벽과의 틈으로 요금판이 오르내린다

export function define(kind) {
  const ROOM = ROOMS[kind],
    windows = WINDOWS[kind],
    wide = kind === 'wide',
    { y0, y1, z0, z1 } = windows[0];
  return {
    kind,
    name: wide ? 'price' : 'pricestack',
    strokes: LAYOUTS[kind].strokes,
    place: PLACES[kind],
    ROOM,
    PAPER: PAPERS[kind],
    SUN,
    LIGHT: {
      sun: [5.4, 2.75, 1.05],
      sky: [2.9, 1.75, 1.6],
      paper: [0.33, 0.31, 0.33],
      fill: [0.25, 0.2, 0.21],
    },
    AIM: wide ? [0, 3.6, 2] : [0, 7, 2],
    SPAN: wide ? [5.6, 9.6] : [7.6, 6], // 그림자를 재는 넓이
    HEART: wide ? [1, 3.4, 2] : [0.3, 9, 2],
    WIDE: [-ROOM.left - 0.1, ROOM.right - 0.1],
    OUT: 0.3,
    BEAM: { color: '#ff9a4a', opacity: 0.09, far: 12 },
    pane: (u, v) => [ROOM.right - 0.05, y0 + v * (y1 - y0), z0 + u * (z1 - z0)],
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
  const s = createShapes(53),
    { r, box, lathe, tube, put } = s,
    ROOM = ROOMS[kind],
    { left, right, top, deep } = ROOM,
    P = PAPERS[kind],
    { strokes } = LAYOUTS[kind],
    tall = kind === 'tall',
    { base, BOARD, LEVER, PLANS, PULLEY, ZERO } = PLACES[kind],
    { face, vary } = carpentry(s, ROOM),
    { floor, roof, side, sash, nail, strut, flat } = timber(s, ROOM, vary),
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
  face(P.mid - P.x, left + 0.03, -P.down, P.up);
  face(right - 0.03, P.mid + P.x, -P.down, P.up);
  face(left, right, top - 0.05, P.up);
  face(left, right, -P.down, -0.34);

  /* ---------- 기둥과 가로대 ---------- */
  const post = (x, a, b, z = 0, w = 0.17, d = 0.2) =>
      box('beam', [w, b - a, d], [x, (a + b) / 2, z + d / 2], { skip: z ? 'du' : 'dub', tint: vary() }),
    rail = (a, b, y, h = 0.1, d = 0.12) => box('beam', [b - a, h, d], [(a + b) / 2, y, d / 2], { skip: 'lrb', tint: vary() });
  rail(left, right, 0.05);
  rail(left, right, top - 0.12, 0.24, 0.24);
  if (tall) rail(left, right, base + 0.05);
  for (const x of [left + 0.25, right - 0.25]) post(x, 0, top);

  /* ---------- 요금판: 층마다 틀 하나. 아래쪽에 값이 오르내리는 창이 뚫려 있다 ---------- */
  const [x0, x1] = span(strokes.p0),
    [w0, w1] = [BOARD.x - BOARD.wide / 2 - 0.02, BOARD.x + BOARD.wide / 2 + 0.02];
  for (let i = 0; i < 3; i++) {
    const { y, h } = strokes[`p${i}`],
      sill = y + BOARD.low - 0.02,
      head = y + BOARD.low + BOARD.row + 0.02;
    flat(x0, x1, head, y + h, 'lru', false);
    flat(w1, x1, y, head, 'lrd', x1 - w1 > 0.9);
    box('ink', [w0 - x0, head - y, 0.3], [(x0 + w0) / 2, (y + head) / 2, 0.15], { skip: 'b', round: 0.012, density: 0.7 });
    box('plank', [w1 - w0, sill - y, 0.15], [(w0 + w1) / 2, (y + sill) / 2, 0.075], { skip: 'b', tint: vary() });
  }

  /* ---------- 다락: 층마다의 바닥, 앞뒤의 기둥, 사다리 ---------- */
  const [d0, d1] = tall ? [left + 0.05, 3.95] : [left + 0.05, -0.5],
    lofts = PLANS.map(p => p.up).filter(Boolean),
    high = Math.max(...lofts);
  for (const y of lofts) {
    const n = 5,
      step = (DECK.z1 - DECK.z0) / n;
    for (let i = 0; i < n; i++)
      for (let x = d0; x < d1 - 0.05;) {
        const w = Math.min(d1 - x, 1.7 + r() * 1.5);
        box('plank', [w - 0.014, 0.06, step - 0.014], [x + w / 2, y - 0.03, DECK.z0 + step * (i + 0.5)], { tint: vary(0.26), skip: w < 0.2 ? 'b' : '' }); // prettier-ignore
        x += w;
      }
    for (const z of [DECK.z0 + 0.05, DECK.z1 - 0.05]) box('beam', [d1 - d0, 0.13, 0.09], [(d0 + d1) / 2, y - 0.125, z], { tint: vary() });
    for (let x = d0 + 0.3; x < d1; x += 1.55) box('beam', [0.08, 0.08, DECK.z1], [x, y - 0.23, DECK.z1 / 2], { skip: 'b', tint: vary(), density: 0.7 }); // prettier-ignore
  }
  // 요금판 옆에 선 기둥과 귀잡이
  const legs = tall ? [left + 0.5, 3.78] : [left + 0.5, d1 - 0.12];
  for (const x of legs) {
    post(x, 0, high - 0.06, DECK.z1 - 0.13, 0.13, 0.13);
    for (const y of lofts) strut([x, y - 0.62, DECK.z1 - 0.07], [x + (x < 0 && x < d0 + 1 ? 0.45 : -0.45), y - 0.17, DECK.z1 - 0.07], 0.08);
  }
  {
    // 층을 잇는 사다리. 0이 있는 쪽 끝에 붙어 있다
    const x = tall ? 4.45 : left + 0.95,
      z = tall ? 1.3 : 2.12,
      up = (tall ? base : high) + (tall ? 0 : 0.55);
    put([x, 0, z], [0, tall ? -Math.PI / 2 : 0, 0], () => {
      for (const k of [-0.2, 0.2]) box('plank', [0.06, up, 0.075], [k, up / 2, 0], { skip: 'd', tint: 0.95, density: 0.7 });
      for (let y = 0.25; y < up - 0.1; y += 0.28) box('plank', [0.37, 0.04, 0.055], [0, y, 0], { skip: 'lr', tint: vary() });
    });
  }
  // 지렛대의 굴대를 받치는 받침
  for (const { up } of PLANS)
    for (const k of [-0.09, 0.09]) {
      box('beam', [0.24, 0.34, 0.07], [LEVER.pivot, up + 0.17, 1 + k], { skip: 'd', tint: vary() });
      nail(LEVER.pivot, up + BOARD.low, 1 + k + 0.036, 0.04);
    }

  /* ---------- 더하기와 빼기를 붙든 기둥. 판은 눌리면 뒤로 나온다 ---------- */
  {
    const { more, less } = strokes,
      [a, b] = span(more),
      floorAt = base,
      up = Math.min(top, more.y + more.h + 0.5);
    for (const x of [a - 0.02, b + 0.02]) post(x, floorAt, tall ? top : up, 0, 0.1, 0.16);
    for (const y of [less.y + less.h + (more.y - less.y - less.h) / 2, more.y + more.h + 0.07]) rail(a - 0.05, b + 0.05, y, 0.1, 0.16);
    if (!tall) rail(a - 0.05, b + 0.05, less.y - 0.06, 0.1, 0.16);
    // 도르래를 단 팔
    box('beam', [0.12, 0.12, PULLEY.z + 0.12], [PULLEY.x, PULLEY.y + 0.24, (PULLEY.z + 0.12) / 2], { skip: 'b', tint: vary() });
    strut([PULLEY.x, PULLEY.y - 0.35, 0.1], [PULLEY.x, PULLEY.y + 0.2, PULLEY.z - 0.12], 0.08);
    box('iron', [0.035, 0.3, 0.05], [PULLEY.x, PULLEY.y + 0.06, PULLEY.z + 0.09], { density: 1.2 });
  }

  /* ---------- 0이 굴러다닌 자국: 바닥에 덧댄 널과, 다 굴러가지 못하게 막는 턱 ---------- */
  box('plank', [ZERO.r * 1.5, 0.02, 0.62], [ZERO.x - 0.35, base + 0.01, 0.33], { skip: 'd', tint: 0.8 });
  box('beam', [0.2, 0.24, 0.6], [ZERO.x + ZERO.r * 0.86, base + 0.12, 0.33], { skip: 'd', tint: vary() });

  /* ---------- 살림: 퇴근할 때 가져갈 외투와 가방, 긴 의자, 물통, 벽시계, 등 ---------- */
  const hx = tall ? 4.1 : 7.55, // 옷걸이는 0 너머의 벽에 있다
    hy = base;
  if (!tall) {
    box('plank', [0.95, 0.09, 0.05], [hx, hy + 1.5, 0.23], { skip: 'b', tint: vary(0.2) });
    for (const [i, cloth] of ['sack', 'cloth'].entries()) {
      const x = hx - 0.2 + i * 0.4;
      tube('iron', t => [x, hy + 1.5 - Math.sin(t * Math.PI) * 0.035, 0.26 + t * 0.07], 0.011, { along: 6, length: 0.12 });
      box(cloth, [0.27, 0.54, 0.1], [x, hy + 1.21, 0.3], {
        round: 0.045,
        rot: [0.06, 0, (i - 0.5) * 0.05],
        tint: 0.8 + i * 0.14,
        density: 1.1,
      });
    }
  }
  const barrel = (x, y, z) =>
    put([x, y, z], [0, 0, 0], () => {
      lathe('plank', [[0, 0], [0.27, 0], [0.33, 0.24], [0.34, 0.4], [0.31, 0.66], [0.27, 0.66], [0.27, 0.6], [0, 0.6]], [0, 0, 0], { around: 26, tint: 0.95 }); // prettier-ignore
      for (const [h, a] of [[0.13, 0.31], [0.52, 0.34]]) lathe('iron', [[a - 0.01, 0], [a + 0.012, 0], [a + 0.012, 0.05], [a - 0.01, 0.05]], [0, h, 0], { around: 26 }); // prettier-ignore
    });
  barrel(tall ? 4.45 : 7.7, hy, tall ? 0.85 : 1.35);
  {
    const [x, z, y] = tall ? [-4.05, 1.1, base] : [6.1, 1.6, 0];
    box('plank', [1.05, 0.06, 0.34], [x, y + 0.3, z], { tint: vary(0.2) });
    for (const k of [-0.42, 0.42]) box('beam', [0.07, 0.27, 0.28], [x + k, y + 0.135, z], { skip: 'd', tint: vary() });
  }
  {
    // 여섯 시 사십 분
    const [x, y] = tall ? [3.95, base + 3.4] : [2.42, 7.95];
    lathe('beam', [[0, 0], [0.34, 0], [0.36, 0.03], [0.33, 0.07], [0.3, 0.07], [0.3, 0.03], [0, 0.03]], [x, y, 0.02], { rot: [Math.PI / 2, 0, 0], around: 34 }); // prettier-ignore
    lathe('enamel', [[0.3, 0.035], [0, 0.035]], [x, y, 0.02], { rot: [Math.PI / 2, 0, 0], around: 34 }); // prettier-ignore
    for (const [a, h, w] of [[-3.49, 0.17, 0.035], [-4.19, 0.25, 0.022]]) box('front', [w, h, 0.012], [x + Math.sin(a) * -h * 0.5, y + Math.cos(a) * h * 0.5, 0.075], { rot: [0, 0, a], density: 0.6 }); // prettier-ignore
  }
  const height = pack(s.patches, ATLAS);
  return { patches: s.patches, height, piles: mesh(s.patches, ATLAS, height) };
}
