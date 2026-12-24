// 두 번째 장면의 방: 가게를 굴리는 관제실. 오전, 천창으로 볕이 든다.
// 1은 일꾼의 키, 바닥이 y = 0, 앞면의 판 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다. 앞면의 왼쪽은 여기서 +x다.
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry, PAPER } from './shell.js';

export const ROOM = { left: -6.4, right: 6.2, top: 7.2, deep: 4.4 },
  // 앞면(scene.css의 .board)과 같은 자리를 쓴다
  BARS = { base: 1.2, most: 2.4, gap: 0.52, wide: 0.38, first: 1.5, week: [0.95, 1.3, 0.85, 1.45, 1.7, 1.95] }, // first는 월요일의 x
  TODAY = { x: -1.75, wide: 0.5, start: 1.5 },
  ROPE = { x: -0.95, z: 0.95, top: 4.12 }, // 주인공 앞으로 내려오는 줄
  CLEAT = { x: -0.14, y: 0.36, z: 0.86 }, // 줄을 묶어 두는 말뚝
  SEAT = { x: -1.62, y: 0.16, z: 1.42 }, // 걸터앉는 상자
  BAG = { x: -2.12, z: 1.5 },
  // 숫자 바퀴 네 개의 가운데. 눈에 가까워 크게 보이는 만큼 안쪽에 두어야 앞면의 숫자와 겹친다
  WHEELS = { x: 3.1, y: 2.94, z: 0.76, r: 0.7, wide: 0.527, gap: 0.583 },
  CRANK = { x: 1.83, r: 0.12 },
  LOFT = { x: 1.34, y: 2.46, z: 0.76 }, // 숫자를 돌리는 이가 선 자리
  SLOT = { x: -3.4, y: 1.3 }, // 주문서가 떨어지는 구멍
  TABLE = { x: -3.36, y: 0.42, z: 0.52 },
  BELL = { x: -4.42, y: 1.62, z: 0.5 },
  BASKET = { x: -4.55, z: 1.25 };

// 열한 시 반의 해. 지붕의 창으로 높게 든다
export const SUN = (v => v.map(c => c / Math.hypot(...v)))([-0.34, 0.9, 0.22]),
  WINDOW = { x0: -5.7, x1: -1.9, z0: 1.3, z1: 3.95 };

export const name = 'product',
  LIGHT = {
    sun: [4.5, 4.15, 3.55],
    sky: [3.1, 3.4, 3.8],
    paper: [0.5, 0.5, 0.49],
    fill: [0.34, 0.325, 0.31],
  },
  AIM = [-0.1, 2.4, 2.0],
  SPAN = 7.6, // 그림자를 재는 넓이
  // 볕은 천창으로만 든다. 지붕 바깥으로 새는 볕을 막는 가리개
  SHADE = {
    axis: 'y',
    at: ROOM.top + 0.2,
    walls: [[-16, WINDOW.x0, -9, 14], [WINDOW.x1, 16, -9, 14], [WINDOW.x0, WINDOW.x1, -9, WINDOW.z0], [WINDOW.x0, WINDOW.x1, WINDOW.z1, 14]],
  }, // prettier-ignore
  HEART = [-0.6, 0.9, 1.6],
  OUT = 0.1,
  BEAM = { color: '#ffe9c4', opacity: 0.08, far: 7.6 },
  pane = (u, v) => [WINDOW.x0 + v * (WINDOW.x1 - WINDOW.x0), ROOM.top, WINDOW.z0 + u * (WINDOW.z1 - WINDOW.z0)],
  sky = (ox, oy, oz, dx, dy, dz) => {
    if (dy <= 0 || oy >= ROOM.top) return 0;
    const t = (ROOM.top + 0.1 - oy) / dy,
      x = ox + dx * t,
      z = oz + dz * t;
    return x > WINDOW.x0 && x < WINDOW.x1 && z > WINDOW.z0 && z < WINDOW.z1 ? t : 0;
  };

export function buildRoom() {
  const s = createShapes(19),
    { r, box, lathe, tube, put } = s,
    { left, right, top, deep } = ROOM,
    wide = right - left,
    mid = (left + right) / 2,
    { face, planks, vary } = carpentry(s, ROOM);
  planks();

  /* 기둥과 가로대 */
  const D = 0.18,
    post = (x, from, to, w = 0.17) => box('beam', [w, to - from, D], [x, (from + to) / 2, D / 2], { skip: 'dub', tint: vary() }),
    rail = (from, to, y, h = 0.13, d = 0.13) => box('beam', [to - from, h, d], [(from + to) / 2, y, d / 2], { skip: 'lrb', tint: vary() });
  for (const x of [-4.95, -2.3, 1.93, 4.85]) post(x, 0, top);
  rail(left, right, 0.05, 0.1, 0.12);
  rail(left, right, top - 0.12, 0.24, 0.24);
  rail(-2.3, 1.93, 4.42, 0.2, 0.2);
  rail(left, right, 5.36, 0.14, 0.14);
  rail(left, -2.3, 3.72);
  rail(1.93, right, 3.95);
  rail(1.93, right, 1.62);

  /* 막대그래프의 뒤. 지난날의 막대는 막대기로 괴어 두었다 */
  rail(-2.3, 1.93, BARS.base - 0.11, 0.1, 0.24);
  const board = (x, w, h, tint) => {
    box('enamel', [w, h, 0.05], [x, BARS.base + h / 2, 0.055], { skip: 'b', tint });
    for (const y of [0.12, h - 0.1]) box('plank', [w - 0.05, 0.07, 0.03], [x, BARS.base + y, 0.095], { skip: 'b', tint: vary(0.3) });
  };
  BARS.week.forEach((h, i) => {
    const x = BARS.first - i * BARS.gap;
    board(x, BARS.wide, h, vary(0.12));
    // 괸 막대기: 바닥에서 비스듬히
    const lean = 0.34 + (i % 3) * 0.07,
      y = BARS.base - 0.05,
      long = Math.hypot(y, lean);
    box('plank', [0.075, long, 0.055], [x + (i % 2 ? 0.03 : -0.04), y / 2, 0.2 + lean / 2], { rot: [-Math.atan2(lean, y), 0, (i % 2 ? 1 : -1) * 0.035], skip: 'd', tint: vary(0.35) }); // prettier-ignore
  });
  // 오늘 막대가 오르내리는 홈
  for (const k of [-1, 1]) box('beam', [0.06, 3.0, 0.1], [TODAY.x + k * (TODAY.wide / 2 + 0.045), 2.72, 0.05], { skip: 'dub', tint: 0.9 });

  /* 도르래를 매단 들보 */
  box('beam', [0.16, 0.18, 2.0], [TODAY.x, 4.42, 1.0], { skip: 'b', tint: vary() });
  box('beam', [0.16, 0.18, 2.0], [ROPE.x, 4.42, 1.0], { skip: 'b', tint: vary() });
  box('beam', [1.5, 0.14, 0.14], [(TODAY.x + ROPE.x) / 2, 4.3, 1.55], { tint: vary() });
  for (const [x, z] of [[TODAY.x, 0.2], [ROPE.x, ROPE.z]]) for (const k of [-1, 1]) box('iron', [0.025, 0.3, 0.09], [x + k * 0.06, 4.24, z], { density: 1.3 }); // prettier-ignore
  // 줄을 묶는 말뚝
  box('beam', [0.17, 0.06, 0.26], [CLEAT.x, 0.03, CLEAT.z], { skip: 'd' });
  box('beam', [0.1, 0.44, 0.1], [CLEAT.x, 0.24, CLEAT.z], { skip: 'd', tint: 1.1 });
  lathe('iron', [[0.018, -0.13], [0.026, -0.12], [0.018, 0], [0.026, 0.12], [0.018, 0.13]], [CLEAT.x, CLEAT.y, CLEAT.z + 0.06], { rot: [0, 0, Math.PI / 2], around: 10, density: 1.4 }); // prettier-ignore

  /* 숫자 바퀴의 틀과 그 앞의 높은 발판 */
  const W = WHEELS,
    half = W.gap * 2 + 0.08;
  for (const k of [-1, 1]) {
    box('beam', [0.1, 0.16, 1.5], [W.x + k * half, W.y, 0.75], { skip: 'b', tint: vary() });
    box('beam', [0.1, W.y, 0.12], [W.x + k * half, W.y / 2, 1.42], { skip: 'd', tint: vary() });
    box('beam', [0.09, 1.7, 0.08], [W.x + k * half, W.y - 0.72, 0.72], { rot: [0.86, 0, 0], tint: vary() });
  }
  box('beam', [half * 2, 0.1, 0.1], [W.x, 0.5, 1.42], { skip: 'lr' });
  const L = LOFT;
  for (let i = 0; i < 3; i++) box('plank', [0.98, 0.06, 0.27], [L.x - 0.2, L.y - 0.03, L.z - 0.28 + i * 0.28], { tint: vary(0.24) });
  for (const [x, z] of [[-0.64, 0.36], [0.24, 0.36], [-0.64, -0.36]]) box('beam', [0.09, L.y - 0.06, 0.09], [L.x + x, (L.y - 0.06) / 2, L.z + z], { skip: 'du', tint: vary() }); // prettier-ignore
  box('beam', [0.9, 0.08, 0.05], [L.x - 0.2, 1.42, L.z + 0.42], { tint: vary() });
  // 발판으로 오르는 사다리
  put([L.x - 0.2, 0, L.z + 0.62], [-0.1, 0, 0], () => {
    for (const k of [-0.19, 0.19]) box('plank', [0.055, 2.6, 0.07], [k, 1.29, 0], { skip: 'd', tint: 0.92 });
    for (let y = 0.24; y < 2.4; y += 0.27) box('plank', [0.36, 0.04, 0.055], [0, y, 0], { skip: 'lr', tint: vary() });
  });

  /* 주문서가 떨어지는 자리 */
  const B = SLOT;
  box('iron', [0.78, 0.2, 0.05], [B.x, B.y, 0.03], { skip: 'b', density: 1.3 });
  box('dark', [0.6, 0.05, 0.02], [B.x, B.y, 0.06], { skip: 'b', density: 1.2 });
  box('plank', [0.74, 0.03, 0.3], [B.x, B.y - 0.17, 0.17], { rot: [0.62, 0, 0], tint: 0.95 });
  const Q = TABLE;
  for (let i = 0; i < 2; i++) box('plank', [1.0, 0.05, 0.27], [Q.x, Q.y - 0.025, Q.z - 0.14 + i * 0.28], { tint: vary(0.2) });
  for (const [x, z] of [[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.2], [0.42, 0.2]]) box('beam', [0.07, Q.y - 0.05, 0.07], [Q.x + x, (Q.y - 0.05) / 2, Q.z + z], { skip: 'du' }); // prettier-ignore
  box('beam', [0.84, 0.05, 0.05], [Q.x, 0.14, Q.z + 0.2]);
  // 도장밥과 영수증 꽂이
  lathe('iron', [[0, 0], [0.09, 0], [0.095, 0.012], [0.095, 0.035], [0.085, 0.04]], [Q.x + 0.34, Q.y, Q.z + 0.1], { density: 1.6 }); // prettier-ignore
  lathe('red', [[0.084, 0.03], [0, 0.034]], [Q.x + 0.34, Q.y, Q.z + 0.1], { density: 1.6 }); // prettier-ignore
  // 종을 매단 팔
  const G = BELL;
  box('iron', [0.05, 0.05, G.z + 0.05], [G.x, G.y + 0.2, G.z / 2]);
  tube('iron', t => [G.x, G.y - 0.12 + t * 0.32, 0.03 + Math.sin(t * Math.PI) * 0.1], 0.014, { along: 10, length: 0.4 });
  // 다 본 주문서를 던져 넣는 바구니
  lathe('rope', [[0.02, 0.01], [0.2, 0.012], [0.235, 0.12], [0.255, 0.26], [0.265, 0.27], [0.24, 0.262], [0.215, 0.12], [0.18, 0.03], [0, 0.03]], [BASKET.x, 0, BASKET.z], { around: 30 }); // prettier-ignore

  /* 걸터앉는 상자 */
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
  crate(SEAT.x, 0, SEAT.z - 0.02, [0.52, SEAT.y - 0.026, 0.36], 0.05);

  /* 옆벽 */
  const side = (x, y0, y1) => {
    const n = Math.round((y1 - y0) / 0.42);
    for (let i = 0; i < n; i++)
      box('wall', [0.12, (y1 - y0) / n - 0.012, deep], [x, y0 + ((y1 - y0) / n) * (i + 0.5), deep / 2], {
        tint: vary(0.22),
        skip: x < 0 ? 'ldub' : 'rdub',
      });
  };
  side(left - 0.06, 0, top);
  for (const x of [left - 0.2, right + 0.2]) box('dark', [0.1, top + 0.4, deep], [x, top / 2, deep / 2], { skip: 'dub', density: 0.3 });
  side(right + 0.06, 0, top);

  /* 천장과 천창 */
  const N = WINDOW,
    lid = (x0, x1, z0, z1) => box('dark', [x1 - x0, 0.1, z1 - z0], [(x0 + x1) / 2, top + 0.05, (z0 + z1) / 2], { skip: 'lrb', density: 0.5, tint: 2.2 }); // prettier-ignore
  lid(left, N.x0, 0, deep);
  lid(N.x1, right, 0, deep);
  lid(N.x0, N.x1, 0, N.z0);
  lid(N.x0, N.x1, N.z1, deep);
  for (const x of [N.x0, N.x1]) box('beam', [0.1, 0.24, N.z1 - N.z0], [x, top + 0.02, (N.z0 + N.z1) / 2], { density: 0.8 });
  for (const z of [N.z0, N.z1]) box('beam', [N.x1 - N.x0, 0.24, 0.1], [(N.x0 + N.x1) / 2, top + 0.02, z], { density: 0.8 });
  for (let i = 1; i < 4; i++)
    box('beam', [0.055, 0.09, N.z1 - N.z0], [N.x0 + ((N.x1 - N.x0) * i) / 4, top + 0.04, (N.z0 + N.z1) / 2], { density: 0.7 });
  box('beam', [N.x1 - N.x0, 0.08, 0.055], [(N.x0 + N.x1) / 2, top + 0.04, N.z0 + 1.3], { density: 0.7 });
  for (const x of [-5.9, 0.1, 1.9, 3.7, 5.5]) box('beam', [0.17, 0.26, deep - 0.25], [x, top - 0.13, deep / 2 + 0.12], { skip: 'u', density: 0.6, tint: vary() }); // prettier-ignore

  /* 방의 바깥 */
  face(-PAPER.x, left + 0.03, -PAPER.down, PAPER.up);
  face(right - 0.03, PAPER.x, -PAPER.down, PAPER.up);
  face(left, right, top + 0.02, PAPER.up);
  face(left, right, -PAPER.down, -0.34);

  /* 살림: 뒤쪽 벽의 연장, 오른쪽의 상자와 통 */
  crate(5.3, 0, 0.8, [1.0, 0.82, 0.8], -0.08);
  crate(5.36, 0.86, 0.72, [0.7, 0.55, 0.6], 0.16);
  crate(4.0, 0, 2.55, [0.8, 0.42, 0.55], 0.22);
  lathe('plank', [[0, 0], [0.26, 0], [0.31, 0.2], [0.32, 0.4], [0.3, 0.62], [0.26, 0.8], [0.24, 0.8], [0.23, 0.75], [0, 0.75]], [-5.55, 0, 1.0], { tint: 0.8 }); // prettier-ignore
  for (const y of [0.14, 0.66]) lathe('iron', [[0.292, y - 0.035], [0.318, y - 0.03], [0.322, y + 0.03], [0.3, y + 0.035]], [-5.55, 0, 1.0], {}); // prettier-ignore
  // 벽에 건 예비 줄과 연장
  for (let i = 0; i < 5; i++)
    tube('rope', t => { const a = t * Math.PI * 2; return [-5.55 + Math.sin(a) * (0.2 + i * 0.008), 2.35 + Math.cos(a) * (0.33 + i * 0.012), 0.1 + i * 0.022 + Math.sin(a * 2 + i) * 0.008]; }, 0.02, { along: 30, length: 1.6 }); // prettier-ignore
  box('iron', [0.05, 0.05, 0.2], [-5.55, 2.7, 0.12]);
  for (const [i, h] of [0.5, 0.62, 0.42].entries()) {
    const x = 5.15 + i * 0.32;
    box('plank', [0.05, h, 0.045], [x, 2.62 - h / 2, 0.06], { tint: vary(0.3) });
    box('iron', [0.2, 0.08, 0.06], [x, 2.62, 0.065], { density: 1.4 });
  }
  box('beam', [1.15, 0.08, 0.08], [5.47, 2.76, 0.05], { skip: 'b' });
  // 못 쓰게 된 숫자 바퀴 하나와 톱니
  lathe('plank', [[0.05, -0.2], [0.5, -0.2], [0.52, -0.17], [0.52, 0.17], [0.5, 0.2], [0.05, 0.2]], [3.2, 0.53, 0.5], { rot: [0, 0, Math.PI / 2 + 0.0], tint: 0.85, around: 40 }); // prettier-ignore

  /* 앞: 화면 아래를 걸치는 것들 */
  lathe('steel', [[0, 0], [0.16, 0], [0.19, 0.3], [0.2, 0.31], [0.18, 0.3], [0.15, 0.02], [0, 0.02]], [0.75, 0, 2.7], {}); // prettier-ignore
  tube('iron', t => [0.75 + Math.cos(Math.PI * t) * 0.19, 0.3 + Math.sin(Math.PI * t) * -0.02 + 0.02, 2.7 + Math.sin(Math.PI * t) * 0.2], 0.01, { along: 16, length: 0.6 }); // prettier-ignore
  // 여분의 막대 널
  for (let i = 0; i < 3; i++) box('plank', [1.7 - i * 0.2, 0.05, 0.36], [2.3 - i * 0.08, 0.03 + i * 0.055, 2.95 - i * 0.02], { rot: [0, 0.16 - i * 0.05, 0], tint: vary(0.2) }); // prettier-ignore

  const height = pack(s.patches, ATLAS);
  return { patches: s.patches, height, piles: mesh(s.patches, ATLAS, height) };
}
