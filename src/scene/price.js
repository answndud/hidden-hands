// 네 번째 장면의 방: 요금판의 뒤. 저녁, 지는 해가 옆 창으로 낮고 붉게 든다.
// 1은 일꾼의 키, 바닥이 y = 0, 앞면의 판 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다. 앞면의 왼쪽은 여기서 +x다.
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry, PAPER } from './shell.js';

export const ROOM = { left: -6.4, right: 6.2, top: 6.2, deep: 4.4 },
  // 앞면(scene.css의 .price)과 같은 자리를 쓴다
  PLANS = [3.6, 1.45, -0.7], // 요금판 석 장의 가운데. 개인, 팀, 기업
  BOARD = { wide: 1.6, row: 0.5, y: 1.62, z: 0.06 }, // 두 줄짜리 판. 가만히 두면 위 줄(월간)이 y에 온다
  BAR = { y: 0.14, z: 0.5, travel: 0.5 }, // 판에 이어진 쇠막대. 한 줄만큼 들어 올려야 연간이 보인다
  WHEEL = { x: -2.82, y: 1.42, z: 0.95, r: 0.91, wide: 0.86, rows: 6, pegs: 24, grip: 0.86, out: 0.1 }, // 사람 수를 적은 바퀴. 눈에 가까운 만큼 안쪽에 있다
  FLAG = { x: 1.45, y: 3.42 }, // 월간과 연간을 알리는 화살표
  BAG = { x: -2.2, z: 1.95 },
  MARCH = { x: [1.75, 0.75, -0.25, -1.25], z: 2.45 }, // 파업할 때 서는 자리
  LEAN = [2.52, 0.38, -1.75, -4.85], // 팻말을 기대어 둔 자리
  START = 4; // 가만히 두면 바퀴가 돌아가는 수. 진짜 인원이다
export const barAt = h => BAR.y + BAR.travel * h;

// 여섯 시 사십 분의 해. 지평선에 거의 닿았다
export const SUN = (v => v.map(c => c / Math.hypot(...v)))([0.92, 0.25, 0.32]),
  WINDOW = { y0: 0.6, y1: 4.3, z0: 0.7, z1: 4.05 };

export const name = 'price',
  LIGHT = {
    sun: [5.4, 2.75, 1.05],
    sky: [2.9, 1.75, 1.6],
    paper: [0.33, 0.31, 0.33],
    fill: [0.25, 0.2, 0.21],
  },
  AIM = [-0.1, 1.9, 2.0],
  SPAN = [4.3, 6], // 해가 옆에서 들어 그림자를 재는 너비가 좁아도 된다. 그만큼 또렷하다
  SHADE = {
    axis: 'x',
    at: ROOM.right + 0.3,
    walls: [[-9, WINDOW.y0, -9, 14], [WINDOW.y1, 16, -9, 14], [WINDOW.y0, WINDOW.y1, -9, WINDOW.z0], [WINDOW.y0, WINDOW.y1, WINDOW.z1, 14]],
  }, // prettier-ignore
  HEART = [-0.6, 0.9, 1.9],
  OUT = 0.1,
  BEAM = { color: '#ff9a4a', opacity: 0.1, far: 10 },
  pane = (u, v) => [ROOM.right, WINDOW.y0 + v * (WINDOW.y1 - WINDOW.y0), WINDOW.z0 + u * (WINDOW.z1 - WINDOW.z0)],
  sky = (ox, oy, oz, dx, dy, dz) => {
    if (dx <= 0 || ox >= ROOM.right) return 0;
    const t = (ROOM.right + 0.14 - ox) / dx,
      y = oy + dy * t,
      z = oz + dz * t;
    return y > WINDOW.y0 && y < WINDOW.y1 && z > WINDOW.z0 && z < WINDOW.z1 ? t : 0;
  };

export function buildRoom() {
  const s = createShapes(53),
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
  for (const x of [-4.95, -2.0, 5.0]) post(x, 0, top);
  rail(left, right, 0.05, 0.1, 0.12);
  rail(left, right, top - 0.12, 0.24, 0.24);
  rail(-2.0, 5.0, 2.78, 0.16, 0.18);
  rail(left, right, 4.5, 0.13, 0.13);
  rail(left, -2.0, 2.78);

  /* 요금판이 오르내리는 틀 */
  for (const x of PLANS) {
    for (const k of [-1, 1]) {
      box('beam', [0.09, 2.7, 0.15], [x + k * (BOARD.wide / 2 + 0.07), 1.35, 0.075], { skip: 'dub', tint: vary() });
      box('plank', [0.13, 0.06, 0.62], [x + k * (BOARD.wide / 2 + 0.02), 0.03, 0.46], { skip: 'd', tint: vary(0.3) });
    }
    // 앞면에서 값이 보이는 창
    for (const k of [-1, 1])
      box('beam', [BOARD.wide, 0.045, 0.035], [x, BOARD.y + k * (BOARD.row / 2 + 0.02), 0.018], { skip: 'blr', tint: 1.15 });
  }

  /* 바퀴를 받치는 틀 */
  const W = WHEEL;
  for (const k of [-1, 1]) {
    const x = W.x + k * (W.wide / 2 + 0.16);
    box('beam', [0.13, W.y + 0.12, 0.15], [x, (W.y + 0.12) / 2, W.z], { skip: 'd', tint: vary() });
    for (const m of [-1, 1]) box('beam', [0.09, 0.9, 0.09], [x, 0.4, W.z + m * 0.31], { rot: [m * -0.66, 0, 0], tint: vary() });
    box('beam', [0.15, 0.09, 1.35], [x, 0.045, W.z], { skip: 'd', tint: vary() });
    lathe('iron', [[0, 0], [0.09, 0], [0.09, 0.05], [0, 0.05]], [x + k * 0.065, W.y, W.z], { rot: [0, 0, (-k * Math.PI) / 2], around: 20 }); // prettier-ignore
  }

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
  box('beam', [0.08, 0.055, N.z1 - N.z0], [right + 0.04, 2.2, (N.z0 + N.z1) / 2], { tint: vary() });
  box('beam', [0.08, N.y1 - N.y0, 0.055], [right + 0.04, (N.y0 + N.y1) / 2, 2.6], { tint: vary() });

  /* 천장과 방의 바깥 */
  box('dark', [wide, 0.1, deep], [mid, top + 0.05, deep / 2], { skip: 'lrb', density: 0.5, tint: 2.2 });
  for (const x of [-4.6, -2.1, 0.4, 2.9, 5.2]) box('beam', [0.17, 0.26, deep - 0.25], [x, top - 0.13, deep / 2 + 0.12], { skip: 'u', density: 0.6, tint: vary() }); // prettier-ignore
  face(-PAPER.x, left + 0.03, -PAPER.down, PAPER.up);
  face(right - 0.03, PAPER.x, -PAPER.down, PAPER.up);
  face(left, right, top + 0.02, PAPER.up);
  face(left, right, -PAPER.down, -0.34);

  /* 살림: 퇴근할 때 가져갈 외투와 가방, 긴 의자, 물통, 벽시계 */
  box('plank', [1.15, 0.09, 0.05], [5.6, 1.5, 0.15], { skip: 'b', tint: vary(0.2) });
  for (const [i, kind] of ['sack', 'cloth', 'sack'].entries()) {
    const x = 5.24 + i * 0.36;
    tube('iron', t => [x, 1.5 - Math.sin(t * Math.PI) * 0.035, 0.18 + t * 0.07], 0.011, { along: 6, length: 0.12 });
    box(kind, [0.25, 0.52, 0.1], [x, 1.22, 0.22], { round: 0.045, rot: [0.06, 0, (i - 1) * 0.04], tint: 0.8 + i * 0.12, density: 1.1 });
  }
  box('plank', [1.25, 0.06, 0.34], [5.55, 0.3, 0.42], { tint: vary(0.2) });
  for (const k of [-0.5, 0.5]) box('beam', [0.07, 0.27, 0.28], [5.55 + k, 0.135, 0.42], { skip: 'd', tint: vary() });
  put([-5.35, 0, 0.75], [0, 0, 0], () => {
    lathe('plank', [[0, 0], [0.27, 0], [0.33, 0.24], [0.34, 0.4], [0.31, 0.66], [0.27, 0.66], [0.27, 0.6], [0, 0.6]], [0, 0, 0], { around: 26, tint: 0.95 }); // prettier-ignore
    for (const [y, a] of [[0.13, 0.31], [0.52, 0.34]]) lathe('iron', [[a - 0.01, 0], [a + 0.012, 0], [a + 0.012, 0.05], [a - 0.01, 0.05]], [0, y, 0], { around: 26 }); // prettier-ignore
  });
  lathe('beam', [[0, 0], [0.34, 0], [0.36, 0.03], [0.33, 0.07], [0.3, 0.07], [0.3, 0.03], [0, 0.03]], [-5.6, 3.55, 0.02], { rot: [Math.PI / 2, 0, 0], around: 34 }); // prettier-ignore
  lathe(
    'enamel',
    [
      [0, 0.035],
      [0.3, 0.035],
    ].reverse(),
    [-5.6, 3.55, 0.02],
    { rot: [Math.PI / 2, 0, 0], around: 34 },
  );
  for (const [a, h, w] of [[-3.49, 0.17, 0.035], [-4.19, 0.25, 0.022]]) box('front', [w, h, 0.012], [-5.6 + Math.sin(a) * -h * 0.5, 3.55 + Math.cos(a) * h * 0.5, 0.075], { rot: [0, 0, a], density: 0.6 }); // prettier-ignore
  tube('iron', t => [-0.6, 5.3 + t * 0.9, 1.9], 0.01, { along: 3, length: 0.9 });
  lathe('steel', [[0.03, 0.16], [0.06, 0.13], [0.3, 0], [0.31, -0.01], [0.29, 0], [0.05, 0.11], [0, 0.12]], [-0.6, 5.15, 1.9], {}); // prettier-ignore

  const height = pack(s.patches, ATLAS);
  return { patches: s.patches, height, piles: mesh(s.patches, ATLAS, height) };
}
