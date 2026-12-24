// 두 번째 장면의 방: 큰 글자 "1204"의 뒤. 앞의 매끈한 숫자판과 막대를 세 사람이 손으로 넘기고 당긴다. 겨울 한낮, 왼쪽 창으로 볕이 든다.
// 1은 일꾼의 키, 바닥이 y = 0, 글자의 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다. 획의 자리는 product-letters.js에 있다.
// 세로로 긴 화면에서는 두 층이다: 아래층에서 막대를 당기고, 위층에서 도장을 찍고, 숫자판은 그 위에서 넘긴다(countstack.js).
import { DAYS, LAYOUTS, MOST } from './product-letters.js';
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry } from './shell.js';
import { span, timber } from './timber.js';

export const HINGE = 0.1; // 숫자판이 매달린 굴대의 z

// 사람이 서고 물건이 놓이는 자리. today는 오늘 막대, table은 접수대, crank는 손잡이의 한가운데다
function spots({ today, wide, table, up, slot, crank }) {
  const rope = today + wide / 2 + 0.19;
  return {
    TODAY: { x: today, wide, start: 1.45 },
    ROPE: { x: rope, z: 0.95, top: 2.72 }, // 주인공 앞으로 내려오는 줄
    SPOT: { x: rope + 0.16, z: 0.95 }, // 줄을 당기는 자리
    CLEAT: { x: rope + 0.81, y: 0.36, z: 0.86 }, // 줄을 묶어 두는 말뚝
    SEAT: { x: rope - 0.67, y: 0.16, z: 1.42 }, // 걸터앉는 상자
    BAG: { x: rope - 1.17, z: 1.5 },
    // 접수: up은 그 층의 바닥
    SLOT: { x: table - 0.04, y: up + slot }, // 주문서가 떨어지는 구멍
    TABLE: { x: table, y: up + 0.42, z: 0.52, up },
    BELL: { x: table - 1.06, y: up + 1.62, z: 0.5 },
    BASKET: { x: table - 1.19, z: 1.25 },
    CRANK: { x: crank[0], y: crank[1], z: 0.95, r: 0.12 },
    LOFT: { x: crank[0] - 0.49, y: crank[1] - 0.48, z: 0.95 }, // 숫자를 넘기는 이가 선 자리
  };
}
export const PLACES = {
    wide: spots({ today: -1.89, wide: 1.22, table: -4.96, up: 0, slot: 1.72, crank: [-2.86, 5.2] }),
    tall: spots({ today: -3.07, wide: 0.86, table: -1.5, up: 3.3, slot: 1.72, crank: [-3.86, 11.65] }),
  },
  ROOMS = {
    wide: { left: -8.7, right: 8.3, top: 8.95, deep: 4.4 },
    tall: { left: -5.3, right: 5.4, top: 14.4, deep: 4.4 },
  },
  WINDOWS = {
    wide: [{ y0: 1.7, y1: 8.5, z0: 1.05, z1: 4.05 }],
    tall: [
      { y0: 0.55, y1: 2.75, z0: 1.05, z1: 4.05 },
      { y0: 4.1, y1: 8.3, z0: 1.05, z1: 4.05 },
      { y0: 9.6, y1: 13.9, z0: 1.05, z1: 4.05 },
    ],
  },
  PAPERS = {
    wide: { x: 10.5, mid: -0.2, down: 3.2, up: 11.2 },
    tall: { x: 7.4, mid: 0, down: 4, up: 17 },
  },
  UP = 3.3; // 위층의 바닥
export const SUN = (v => v.map(c => c / Math.hypot(...v)))([-0.82, 0.5, 0.22]);

export function define(kind) {
  const ROOM = ROOMS[kind],
    windows = WINDOWS[kind],
    { y0, y1, z0, z1 } = windows[kind === 'wide' ? 0 : 1];
  return {
    kind,
    name: kind === 'wide' ? 'product' : 'countstack',
    strokes: LAYOUTS[kind].strokes,
    place: PLACES[kind],
    ROOM,
    PAPER: PAPERS[kind],
    SUN,
    LIGHT: {
      sun: [4, 3.7, 3.25],
      sky: kind === 'wide' ? [2.3, 2.55, 2.85] : [3, 3.3, 3.7],
      paper: [0.34, 0.345, 0.355],
      fill: [0.24, 0.235, 0.24],
    },
    AIM: kind === 'wide' ? [-0.2, 3.4, 2] : [0, 7, 2],
    SPAN: kind === 'wide' ? [5.6, 9.4] : [4.6, 9.6], // 그림자를 재는 넓이
    HEART: kind === 'wide' ? [-1, 1.6, 2] : [-1, 4.8, 2],
    WIDE: [-ROOM.left - 0.1, ROOM.right - 0.1],
    OUT: 0.3,
    BEAM: { color: '#ffe9c4', opacity: 0.075, far: 12 },
    pane: (u, v) => [ROOM.left + 0.05, y0 + u * (y1 - y0), z0 + v * (z1 - z0)],
    // 창 밖의 하늘이 보이는가. 빛을 구울 때 쓴다
    sky(ox, oy, oz, dx, dy, dz) {
      const wall = ROOM.left - 0.14;
      if (dx >= 0 || ox <= wall) return 0;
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
  const s = createShapes(19),
    { r, box, lathe, tube, put } = s,
    ROOM = ROOMS[kind],
    { left, right, top, deep } = ROOM,
    P = PAPERS[kind],
    { strokes } = LAYOUTS[kind],
    tall = kind === 'tall',
    { TODAY, ROPE, CLEAT, SEAT, SLOT, TABLE, BELL, BASKET, CRANK, LOFT } = PLACES[kind],
    { face, vary } = carpentry(s, ROOM),
    { floor, roof, side, sash, nail, strut, flat } = timber(s, ROOM, vary),
    mid = (left + right) / 2;

  /* ---------- 껍데기 ---------- */
  box('paper', [P.x * 2, P.up + P.down, 0.02], [P.mid, (P.up - P.down) / 2, -0.01], { skip: 'lrdub', round: 0, fit: true, density: 0.4 });
  floor(0);
  roof(top);
  if (tall) {
    floor(UP);
    box('dark', [right - left, 0.04, deep], [mid, UP - 0.2, deep / 2], { skip: 'lrbuf', density: 0.4, tint: 2.2 });
    for (let x = left + 0.7; x < right; x += 1.62) box('beam', [0.15, 0.16, deep - 0.2], [x, UP - 0.28, deep / 2], { skip: 'u', density: 0.5, tint: vary() }); // prettier-ignore
  }
  side(right + 0.06, 0, top, 0, deep);
  let from = 0;
  for (const W of WINDOWS[kind]) {
    const x = left - 0.06;
    side(x, from, W.y0, 0, deep);
    side(x, W.y0, W.y1, 0, W.z0);
    side(x, W.y0, W.y1, W.z1, deep);
    from = W.y1;
    sash(W, -1);
  }
  side(left - 0.06, from, top, 0, deep);
  /* 방의 바깥. 인형극 무대처럼 어두운 널로 막는다 */
  face(P.mid - P.x, left + 0.03, -P.down, P.up);
  face(right - 0.03, P.mid + P.x, -P.down, P.up);
  face(left, right, top - 0.05, P.up);
  face(left, right, -P.down, -0.34);

  /* ---------- 기둥과 가로대 ---------- */
  const D = 0.2,
    post = (x, a, b, w = 0.17, d = D) => box('beam', [w, b - a, d], [x, (a + b) / 2, d / 2], { skip: 'dub', tint: vary() }),
    rail = (a, b, y, h = 0.1, d = 0.12) => box('beam', [b - a, h, d], [(a + b) / 2, y, d / 2], { skip: 'lrb', tint: vary() });
  rail(left, right, 0.05);
  rail(left, right, top - 0.12, 0.24, 0.24);
  if (tall) {
    rail(left, right, UP + 0.05);
    for (const x of [-5.1, 5.2]) post(x, 0, top);
    for (const x of [-3.72, 3.72]) post(x, UP, 9.7);
  } else {
    for (const x of [-8.45, -2.74, 8.05]) post(x, 0, top);
    rail(left, -2.74, 2.93, 0.16, 0.2);
  }

  /* ---------- 숫자판의 틀: 판과 판 사이의 기둥과 굴대받이 ---------- */
  const card = strokes.d0,
    axis = card.y + card.h / 2,
    last = strokes.d3,
    x0 = -last.x - last.w / 2,
    x1 = -card.x + card.w / 2,
    low = card.y - 0.09;
  box('beam', [x1 - x0 + 0.3, 0.15, 0.34], [(x0 + x1) / 2, low - 0.03, 0.17], { skip: 'b', tint: vary() });
  for (let i = 0; i <= 4; i++) {
    const x = x0 - 0.08 + i * (card.w + 0.16);
    if (i || tall) post(x, low, top, 0.1, 0.24);
    // 굴대받이
    box('iron', [0.12, 0.3, 0.05], [x, axis, 0.25], { density: 1.3 });
    for (const k of [-0.1, 0.1]) nail(x, axis + k, 0.275, 0.02);
  }
  // 틀을 떠받치는 기둥. 막대의 뒤로 비켜 선다
  if (!tall) post(x1 + 0.1, 0, low);

  /* ---------- 막대의 뒤: 지난날의 막대는 버팀목으로 괴어 두었다 ---------- */
  DAYS.forEach((id, i) => {
    const [a, b, , h] = span(strokes[id]),
      x = (a + b) / 2;
    flat(a, b, 0, h, 'lru', h > 1.2);
    if (id === 'sat') return; // 주인공이 서는 자리에는 버팀목이 없다
    const y = h * 0.72,
      out = 0.75 + (i % 3) * 0.12,
      lean = (i % 2 ? 1 : -1) * 0.07;
    strut([x - lean, y, 0.2], [x + lean, 0.04, 0.2 + out], 0.11);
    box('plank', [0.36, 0.07, 0.16], [x + lean, 0.035, 0.3 + out], { tint: vary(0.3) });
  });
  // 오늘 막대가 오르내리는 홈
  for (const k of [-1, 1]) box('beam', [0.055, low - 0.12, 0.13], [TODAY.x + k * (TODAY.wide / 2 + 0.05), (low - 0.12) / 2, 0.065], { skip: 'dub', tint: 0.9 }); // prettier-ignore

  /* 도르래를 매단 들보 */
  const hang = ROPE.top + 0.24;
  for (const x of [TODAY.x, ROPE.x]) box('beam', [0.14, 0.13, 1.5], [x, hang, 0.75], { skip: 'b', tint: vary() });
  box('beam', [ROPE.x - TODAY.x + 0.5, 0.12, 0.12], [(TODAY.x + ROPE.x) / 2, hang - 0.02, 1.42], { tint: vary() });
  for (const [x, z] of [[TODAY.x, 0.2], [ROPE.x, ROPE.z]]) for (const k of [-1, 1]) box('iron', [0.025, 0.26, 0.09], [x + k * 0.06, ROPE.top + 0.07, z], { density: 1.3 }); // prettier-ignore
  // 줄을 묶는 말뚝
  box('beam', [0.17, 0.06, 0.26], [CLEAT.x, 0.03, CLEAT.z], { skip: 'd' });
  box('beam', [0.1, 0.44, 0.1], [CLEAT.x, 0.24, CLEAT.z], { skip: 'd', tint: 1.1 });
  lathe('iron', [[0.018, -0.13], [0.026, -0.12], [0.018, 0], [0.026, 0.12], [0.018, 0.13]], [CLEAT.x, CLEAT.y, CLEAT.z + 0.06], { rot: [0, 0, Math.PI / 2], around: 10, density: 1.4 }); // prettier-ignore

  /* ---------- 숫자판을 넘기는 발판 ---------- */
  {
    const L = LOFT,
      w = tall ? 0.95 : 1.05,
      cx = CRANK.x - 0.06 - w / 2;
    for (let i = 0; i < 3; i++) box('plank', [w, 0.06, 0.27], [cx, L.y - 0.03, L.z - 0.28 + i * 0.28], { tint: vary(0.24) });
    for (const x of [cx - w / 2 + 0.07, cx + w / 2 - 0.07]) box('beam', [0.09, 0.1, 1.36], [x, L.y - 0.11, 0.68], { skip: 'b', tint: vary() }); // prettier-ignore
    // 천장에 매단 줄. 손잡이 쪽은 사람의 얼굴을 가리지 않게 뒤에 맨다
    const hook = Math.min(top, L.y + 4.2);
    for (const [x, z] of [[cx - w / 2 + 0.07, L.z + 0.36], [cx + w / 2 - 0.07, 0.55]]) tube('rope', t => [x, L.y - 0.14 + t * (hook - L.y + 0.14), z], 0.02, { along: 2, length: 4 }); // prettier-ignore
    // 벽에 댄 버팀목
    for (const x of [cx - w / 2 + 0.07, cx + w / 2 - 0.07]) strut([x, L.y - 0.95, 0.12], [x, L.y - 0.16, 1.1], 0.09);
    // 발판으로 오르는 사다리
    const base = tall ? UP : 0,
      high = L.y - base,
      a = Math.atan(0.09);
    put([cx - 0.16, base, L.z + 0.47 + high * 0.09], [-a, 0, 0], () => {
      const l = high / Math.cos(a) + 0.42;
      for (const k of [-0.2, 0.2]) box('plank', [0.06, l, 0.075], [k, l / 2, 0], { skip: 'd', tint: 0.92, density: 0.8 });
      for (let y = 0.28; y < l - 0.45; y += 0.3) box('plank', [0.37, 0.04, 0.055], [0, y, 0], { skip: 'lr', tint: vary() });
    });
    // 손잡이의 굴대받이
    box('iron', [0.06, 0.06, 0.95], [CRANK.x + 0.16, CRANK.y - 0.1, 0.5], { density: 1.1 });
    box('iron', [0.05, 0.2, 0.12], [CRANK.x + 0.16, CRANK.y - 0.03, CRANK.z], { density: 1.3 });
  }

  /* ---------- 접수: 단추에서 내려오는 홈통과 접수대 ---------- */
  const B = SLOT,
    under = strokes.order.y,
    f = TABLE.up;
  {
    const [a, b, d] = [B.y + 0.1, under + 0.15, 0.3];
    box('plank', [0.74, b - a, 0.05], [B.x, (a + b) / 2, d], { tint: vary(0.2) });
    for (const k of [-1, 1]) box('plank', [0.05, b - a, d], [B.x + k * 0.36, (a + b) / 2, d / 2], { skip: 'b', tint: vary(0.2) });
    for (const y of [a + 0.12, b - 0.35]) box('iron', [0.84, 0.07, 0.36], [B.x, y, 0.17], { skip: 'b', density: 1.2 });
    box('dark', [0.62, 0.2, 0.02], [B.x, B.y, 0.03], { skip: 'b', density: 1.2 });
    box('plank', [0.74, 0.03, 0.3], [B.x, B.y - 0.17, 0.17], { rot: [0.62, 0, 0], tint: 0.95 });
  }
  const Q = TABLE;
  for (let i = 0; i < 2; i++) box('plank', [1.0, 0.05, 0.27], [Q.x, Q.y - 0.025, Q.z - 0.14 + i * 0.28], { tint: vary(0.2) });
  for (const [x, z] of [[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.2], [0.42, 0.2]]) box('beam', [0.07, 0.37, 0.07], [Q.x + x, f + 0.185, Q.z + z], { skip: 'du' }); // prettier-ignore
  box('beam', [0.84, 0.05, 0.05], [Q.x, f + 0.14, Q.z + 0.2]);
  // 도장밥
  lathe('iron', [[0, 0], [0.09, 0], [0.095, 0.012], [0.095, 0.035], [0.085, 0.04]], [Q.x + 0.34, Q.y, Q.z + 0.1], { density: 1.6 }); // prettier-ignore
  lathe('red', [[0.084, 0.03], [0, 0.034]], [Q.x + 0.34, Q.y, Q.z + 0.1], { density: 1.6 }); // prettier-ignore
  // 종을 매단 팔
  const G = BELL;
  box('iron', [0.05, 0.05, G.z + 0.05], [G.x, G.y + 0.2, G.z / 2]);
  tube('iron', t => [G.x, G.y - 0.12 + t * 0.32, 0.03 + Math.sin(t * Math.PI) * 0.1], 0.014, { along: 10, length: 0.4 });
  // 다 본 주문서를 던져 넣는 바구니
  lathe('rope', [[0.02, 0.01], [0.2, 0.012], [0.235, 0.12], [0.255, 0.26], [0.265, 0.27], [0.24, 0.262], [0.215, 0.12], [0.18, 0.03], [0, 0.03]], [BASKET.x, f, BASKET.z], { around: 30 }); // prettier-ignore

  /* ---------- 살림 ---------- */
  const crate = (x, y, z, [w, h, d], ry) =>
    put([x, y, z], [0, ry, 0], () => {
      const n = Math.max(1, Math.round(h / 0.15)),
        t = 0.035;
      for (let i = 0; i < n; i++) {
        const o = { tint: vary(0.3) },
          high = h / n - 0.014,
          at = (h * (i + 0.5)) / n;
        box('plank', [w, high, t], [0, at, d / 2 - t / 2], { ...o, skip: 'b' });
        for (const k of [-1, 1]) box('plank', [t, high, d - t * 2], [k * (w / 2 - t / 2), at, 0], { ...o, skip: 'fb' });
      }
      for (let i = 0; i < 3; i++) box('plank', [w + 0.02, 0.028, d / 3 - 0.01], [0, h + 0.012, (i - 1) * (d / 3)], { tint: vary(0.3) });
    });
  crate(SEAT.x, 0, SEAT.z - 0.02, [0.52, SEAT.y - 0.026, 0.36], 0.05); // 걸터앉는 상자
  const barrel = (x, y, z) => {
    lathe('plank', [[0, 0], [0.26, 0], [0.31, 0.2], [0.32, 0.4], [0.3, 0.62], [0.26, 0.8], [0.24, 0.8], [0.23, 0.75], [0, 0.75]], [x, y, z], { tint: 0.8 }); // prettier-ignore
    for (const k of [0.14, 0.66]) lathe('iron', [[0.292, k - 0.035], [0.318, k - 0.03], [0.322, k + 0.03], [0.3, k + 0.035]], [x, y, z], {}); // prettier-ignore
  };
  const coil = (x, y) => {
    for (let i = 0; i < 4; i++)
      tube('rope', t => { const a = t * Math.PI * 2; return [x + Math.sin(a) * (0.2 + i * 0.008), y - 0.35 + Math.cos(a) * (0.33 + i * 0.012), 0.12 + i * 0.022 + Math.sin(a * 2 + i) * 0.008]; }, 0.02, { along: 30, length: 1.6 }); // prettier-ignore
    box('iron', [0.05, 0.05, 0.2], [x, y, 0.12]);
  };
  if (tall) {
    crate(4.5, 0, 0.8, [0.95, 0.72, 0.8], -0.08);
    crate(4.5, UP, 0.8, [1.0, 0.82, 0.8], 0.1);
    crate(4.52, UP + 0.86, 0.74, [0.66, 0.5, 0.56], -0.2);
    barrel(3.35, UP, 0.7);
    coil(2.6, UP + 1.9);
  } else {
    crate(7.45, 0, 2.5, [1.05, 0.82, 0.8], -0.1);
    crate(7.5, 0.86, 2.45, [0.7, 0.55, 0.6], 0.16);
    barrel(-7.9, 0, 0.75);
    coil(-7.5, 2.55);
    // 여분의 막대 널
    for (let i = 0; i < 3; i++) box('plank', [2.2 - i * 0.2, 0.05, 0.42], [3.2 - i * 0.08, 0.03 + i * 0.055, 2.5 - i * 0.02], { rot: [0, 0.16 - i * 0.05, 0], tint: vary(0.2) }); // prettier-ignore
    lathe('steel', [[0, 0], [0.16, 0], [0.19, 0.3], [0.2, 0.31], [0.18, 0.3], [0.15, 0.02], [0, 0.02]], [0.95, 0, 2.6], {}); // prettier-ignore
    tube('iron', t => [0.95 + Math.cos(Math.PI * t) * 0.19, 0.32 - Math.sin(Math.PI * t) * 0.02, 2.6 + Math.sin(Math.PI * t) * 0.2], 0.01, { along: 16, length: 0.6 }); // prettier-ignore
  }

  const height = pack(s.patches, ATLAS);
  return { patches: s.patches, height, piles: mesh(s.patches, ATLAS, height) };
}
