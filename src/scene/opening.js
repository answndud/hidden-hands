// 첫 장면의 방. 1은 일꾼의 키, 바닥이 y = 0, 앞면의 단추 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다.
import { createShapes, mesh, pack } from './shapes.js';

export const ROOM = { left: -6.4, right: 6.2, top: 5.7, deep: 4.4 },
  BUTTON = { w: 3.5, h: 0.84, y: 0.1 }, // 단추의 크기. 앞면의 CSS와 같다(scene.css의 --u)
  PAPER = { x: 11, down: 6, up: 9 }, // 종이 벽이 덮는 넓이
  BOARD = { x: -3.05, y: 1.02, w: 1.35, h: 0.84 }, // 몇 번 눌렸는지 적는 판
  PAST = 151, // 우리가 오기 전에 이미 이만큼 눌렸다
  DRAWING = { x: 3.05, y: 1.72, w: 0.86, h: 0.64 },
  LAMP = [1.75, 3.05, 1.7],
  ATLAS = 1024;

// 아침 해는 왼쪽 벽의 창으로 낮게 든다
export const SUN = (v => v.map(c => c / Math.hypot(...v)))([-0.87, 0.43, 0.27]),
  WINDOW = { y0: 1.8, y1: 4.8, z0: 1.05, z1: 3.7 };

// 빛을 튕기는 정도(선형 rgb). 화면의 재료와 비슷한 밝기로 맞춘다
export const ALBEDO = {
  paper: [0.72, 0.7, 0.66], floor: [0.36, 0.26, 0.17], beam: [0.17, 0.11, 0.07], plank: [0.4, 0.29, 0.18], wall: [0.34, 0.24, 0.16],
  dark: [0.07, 0.05, 0.04], front: [0.05, 0.042, 0.04], iron: [0.09, 0.09, 0.1], brass: [0.55, 0.38, 0.14], steel: [0.4, 0.41, 0.43],
  red: [0.45, 0.06, 0.04], enamel: [0.75, 0.73, 0.68], tea: [0.2, 0.08, 0.02], cloth: [0.5, 0.12, 0.09], drawing: [0.8, 0.78, 0.7],
  slate: [0.05, 0.065, 0.06], chalk: [0.85, 0.85, 0.82], sack: [0.42, 0.34, 0.22], rope: [0.5, 0.38, 0.22], bulb: [0.6, 0.58, 0.5],
}; // prettier-ignore
// 아침. 값은 겉면의 색에 그대로 곱하는 밝기다
export const MORNING = {
  sun: [4.2, 3.55, 2.75],
  sky: [1.7, 2.1, 2.7], // 창밖의 하늘
  paper: [0.27, 0.285, 0.305], // 흰 앞면이 종이로 스며드는 빛
  fill: [0.12, 0.115, 0.12], // 보는 쪽에서 드는 희미한 빛
};
export const RANGE = 2.2; // 빛 그림의 가장 밝은 값

export function buildRoom() {
  const s = createShapes(7),
    { r, box, lathe, tube, put } = s,
    { left, right, top, deep } = ROOM,
    wide = right - left,
    mid = (left + right) / 2,
    vary = (k = 0.16) => 1 - k / 2 + r() * k;

  /* 종이 벽. 화면에서는 앞면의 글자가 비치는 그림을 입힌다 */
  s.patches.length = 0;
  box('paper', [PAPER.x * 2, PAPER.up + PAPER.down, 0.02], [0, (PAPER.up - PAPER.down) / 2, -0.01], {
    skip: 'lrdub',
    round: 0,
    fit: true,
    density: 0.5,
  });

  /* 바닥: 보는 쪽으로 뻗은 널. 저마다 빛깔과 높이가 조금 다르다 */
  for (let x = left; x < right - 0.01;) {
    const w = Math.min(0.36 + r() * 0.14, right - x);
    box('floor', [w - 0.014, 0.1, deep], [x + w / 2, -0.05 - r() * 0.007, deep / 2], { skip: 'db', tint: vary(0.34), round: 0.012 });
    x += w;
  }
  box('dark', [wide, 0.05, deep], [mid, -0.14, deep / 2], { skip: 'dblrf', density: 0.3 });
  box('beam', [wide, 0.3, 0.16], [mid, -0.2, deep - 0.06], { skip: 'dblr' });

  /* 기둥과 가로대 */
  const D = 0.2,
    post = (x, from, to, w = 0.17) => box('beam', [w, to - from, D], [x, (from + to) / 2, D / 2], { skip: 'dub', tint: vary() }),
    rail = (from, to, y, h = 0.13, d = 0.15) => box('beam', [to - from, h, d], [(from + to) / 2, y, d / 2], { skip: 'lrb', tint: vary() });
  const jamb = BUTTON.w / 2 + 0.12;
  for (const x of [-4.25, 4.55]) post(x, 0, top);
  for (const x of [-jamb, jamb]) post(x, 0, top, 0.19);
  rail(-jamb, jamb, 1.06, 0.17, 0.26); // 단추 위의 인방
  rail(left, -jamb, 2.62);
  rail(jamb, right, 2.62);
  rail(-jamb, jamb, 4.15, 0.1);
  rail(left, right, 0.05, 0.1, 0.12);
  rail(left, right, top - 0.12, 0.24, 0.24);
  for (const [x, a] of [
    [-5.35, -0.62],
    [5.35, 0.62],
  ])
    box('beam', [0.12, 3.35, 0.1], [x, 4.15, 0.07], { rot: [0, 0, a], skip: 'dub', tint: vary() });
  // 인방을 붙든 쇠붙이
  for (const x of [-jamb, jamb])
    for (const y of [1.06, 0.2]) {
      box('iron', [0.3, 0.075, 0.02], [x, y, y > 1 ? 0.27 : 0.21], { skip: 'b', density: 1.4 });
      for (const k of [-0.1, 0.1]) lathe('brass', [[0.024, 0], [0.024, 0.008], [0.014, 0.018], [0, 0.02]], [x + k, y, y > 1 ? 0.28 : 0.22], { rot: [Math.PI / 2, 0, 0], around: 10 }); // prettier-ignore
    }

  /* 옆벽과 천장. 왼쪽 벽에는 창이 있다 */
  const W = WINDOW,
    side = (x, y0, y1, z0, z1) => {
      const n = Math.max(1, Math.round((y1 - y0) / 0.42));
      for (let i = 0; i < n; i++) {
        const h = (y1 - y0) / n;
        box('wall', [0.12, h - 0.012, z1 - z0], [x, y0 + h * (i + 0.5), (z0 + z1) / 2], {
          tint: vary(0.22),
          skip: x < 0 ? 'ldub' : 'rdub',
        });
      }
    };
  const xl = left - 0.06;
  side(xl, 0, W.y0, 0, deep);
  side(xl, W.y1, top, 0, deep);
  side(xl, W.y0, W.y1, 0, W.z0);
  side(xl, W.y0, W.y1, W.z1, deep);
  side(right + 0.06, 0, top, 0, deep);
  const zc = (W.z0 + W.z1) / 2,
    yc = (W.y0 + W.y1) / 2;
  for (const y of [W.y0, W.y1]) box('beam', [0.26, 0.12, W.z1 - W.z0 + 0.24], [left - 0.02, y, zc], { tint: 0.95 });
  for (const z of [W.z0, W.z1]) box('beam', [0.22, W.y1 - W.y0, 0.1], [left - 0.02, yc, z], { skip: 'du' });
  box('beam', [0.07, W.y1 - W.y0, 0.07], [left - 0.05, yc, W.z0 + 0.72], { skip: 'du' });
  box('beam', [0.07, 0.07, W.z1 - W.z0], [left - 0.05, 4.28, zc], { skip: 'bf' });
  box('dark', [wide, 0.1, deep], [mid, top + 0.05, deep / 2], { skip: 'lrbu', density: 0.5, tint: 2.2 });
  for (let x = left + 0.9; x < right; x += 1.55)
    box('beam', [0.17, 0.26, deep - 0.25], [x, top - 0.13, deep / 2 + 0.12], { skip: 'u', density: 0.6, tint: vary() });
  box('beam', [wide, 0.3, 0.24], [mid, top - 0.38, 2.4], { skip: 'lr', density: 0.7 });

  /* 방의 바깥. 인형극 무대처럼 어두운 널로 막는다 */
  const face = (x0, x1, y0, y1) => {
    const n = Math.max(1, Math.round((y1 - y0) / 0.62));
    for (let i = 0; i < n; i++) {
      const h = (y1 - y0) / n;
      box('front', [x1 - x0, h, 0.14], [(x0 + x1) / 2, y0 + h * (i + 0.5), deep - 0.03 - r() * 0.02], {
        density: 0.2,
        skip: 'blr',
        tint: vary(0.3),
      });
    }
  };
  face(-PAPER.x, left + 0.03, -PAPER.down, PAPER.up);
  face(right - 0.03, PAPER.x, -PAPER.down, PAPER.up);
  face(left, right, top - 0.05, PAPER.up);
  face(left, right, -PAPER.down, -0.34);

  /* 오른쪽: 이 일꾼의 자리. 작업대, 보온병, 잔, 도시락 가방, 벽의 그림 */
  const bx = 3.2,
    bz = 0.66;
  for (let i = 0; i < 3; i++) box('plank', [2.05, 0.07, 0.29], [bx, 0.6, bz - 0.3 + i * 0.3], { tint: vary(0.24) });
  for (const [x, z] of [[-0.9, -0.34], [0.9, -0.34], [-0.9, 0.34], [0.9, 0.34]]) box('beam', [0.1, 0.57, 0.1], [bx + x, 0.285, bz + z], { skip: 'du' }); // prettier-ignore
  box('beam', [1.8, 0.08, 0.06], [bx, 0.2, bz + 0.34]);
  box('plank', [1.86, 0.04, 0.7], [bx, 0.2, bz], { tint: 0.8 });
  lathe('steel', [[0, 0], [0.085, 0], [0.09, 0.02], [0.09, 0.29], [0.075, 0.325], [0.062, 0.33]], [bx + 0.62, 0.635, bz + 0.02], { density: 1.3 }); // prettier-ignore
  lathe('red', [[0.066, 0.33], [0.072, 0.335], [0.072, 0.42], [0.06, 0.435], [0, 0.435]], [bx + 0.62, 0.635, bz + 0.02], { density: 1.3 }); // prettier-ignore
  lathe('enamel', [[0, 0], [0.058, 0], [0.065, 0.012], [0.068, 0.115], [0.072, 0.12], [0.064, 0.118], [0.06, 0.02], [0, 0.018]], [bx + 0.3, 0.635, bz + 0.18], { density: 1.6 }); // prettier-ignore
  lathe(
    'tea',
    [
      [0.062, 0.088],
      [0, 0.0885],
    ],
    [bx + 0.3, 0.635, bz + 0.18],
    { around: 16 },
  );
  tube('enamel', t => [bx + 0.366 + Math.sin(t * Math.PI) * 0.045, 0.665 + t * 0.065, bz + 0.18], 0.009, { along: 10, length: 0.2 });
  // 보자기로 싼 도시락
  lathe('cloth', [[0, 0], [0.19, 0.005], [0.235, 0.05], [0.235, 0.15], [0.19, 0.205], [0.08, 0.235], [0.045, 0.255], [0.04, 0.275]], [bx - 0.42, 0.635, bz + 0.02], { squash: 0.74, density: 1.3 }); // prettier-ignore
  for (const k of [-1, 1])
    tube('cloth', t => [bx - 0.42 + k * (0.01 + t * 0.15), 0.9 + Math.sin(t * 2.6) * 0.055, bz + 0.02 + t * 0.03], t => 0.012 + Math.sin(t * 3) * 0.032, { along: 12, length: 0.25, density: 1.2 }); // prettier-ignore
  box('drawing', [DRAWING.w, DRAWING.h, 0.006], [DRAWING.x, DRAWING.y, 0.05], {
    rot: [-0.05, 0, 0.045],
    skip: 'lrdub',
    fit: true,
    round: 0,
    density: 1.6,
  });
  // 바닥의 연장통과 자루
  box('red', [0.62, 0.22, 0.3], [bx - 0.4, 0.33, bz + 0.02], { round: 0.02 });
  tube('iron', t => [bx - 0.62 + t * 0.44, 0.44 + Math.sin(t * Math.PI) * 0.08, bz + 0.02], 0.012, { along: 12, length: 0.5 });
  const sack = (x, y, z, ry, w = 0.62) =>
    lathe('sack', [[0, -0.15], [0.12, -0.145], [0.26, -0.1], [0.31, 0], [0.26, 0.1], [0.12, 0.145], [0, 0.15]], [x, y, z], { rot: [0, ry, 0], squash: 0.62, tint: vary(0.2), density: 0.8, around: 20 * (w ? 1 : 1) }); // prettier-ignore

  /* 왼쪽: 눌린 횟수를 적는 판, 상자, 모래주머니, 끊어진 용수철 */
  const { x: gx, y: gy, w: gw, h: gh } = BOARD;
  box('slate', [gw, gh, 0.02], [gx, gy, 0.18], { fit: true, skip: 'lrdub', round: 0, density: 1.3 });
  for (const k of [-1, 1]) {
    box('plank', [gw + 0.14, 0.07, 0.06], [gx, gy + (k * (gh + 0.07)) / 2, 0.19], { tint: 0.85 });
    box('plank', [0.07, gh, 0.06], [gx + (k * (gw + 0.07)) / 2, gy, 0.19], { tint: 0.85, skip: 'du' });
  }
  box('plank', [gw * 0.6, 0.025, 0.09], [gx, gy - gh / 2 - 0.03, 0.25], { tint: 0.8 });
  box('chalk', [0.075, 0.018, 0.018], [gx + 0.12, gy - gh / 2 - 0.008, 0.25], { rot: [0, 0.4, 0] });
  const crate = (x, y, z, size, ry) =>
    put([x, y, z], [0, ry, 0], () => {
      const t = 0.045,
        h = size / 2;
      for (let i = 0; i < 4; i++)
        for (const [ax, az, rot] of [[0, h - t / 2, 0], [h - t / 2, 0, Math.PI / 2], [-h + t / 2, 0, -Math.PI / 2]]) box('plank', [size - t * 2, size / 4 - 0.018, t], [ax, size * (i + 0.5) * 0.25, az], { rot: [0, rot, 0], tint: vary(0.3), skip: 'blr' }); // prettier-ignore
      for (const kx of [-1, 1]) box('plank', [0.085, size, 0.085], [kx * (h - 0.03), h, h - 0.03], { tint: 0.8, skip: 'd' });
      box('plank', [size + 0.02, 0.04, size + 0.02], [0, size + 0.02, 0], { tint: vary() });
    });
  crate(-5.45, 0, 0.75, 1.02, 0.06);
  crate(-5.5, 1.06, 0.7, 0.72, -0.2);
  crate(-4.55, 0, 0.62, 0.62, -0.12);
  for (const [x, y, z, a] of [[-5.5, 0.15, 2.1, 0.3], [-4.95, 0.15, 1.85, -0.35], [-5.28, 0.41, 1.98, 1.3]]) sack(x, y, z, a); // prettier-ignore
  // 이 용수철이 끊어져서 사람이 대신 민다
  const spring = (from, turns, rad, gap, end) => t => {
    const a = t * turns * Math.PI * 2;
    return [
      from[0] + t * turns * gap * end[0] + Math.cos(a) * rad * -end[1],
      from[1] + Math.sin(a) * rad,
      from[2] + t * turns * gap * end[1] + Math.cos(a) * rad * end[0],
    ];
  };
  tube('steel', spring([-3.0, 0.23, 2.35], 5.4, 0.2, 0.135, [0.95, 0.31]), 0.028, { along: 130, around: 8, length: 6, density: 0.5 });
  tube('steel', spring([-1.75, 0.2, 2.85], 1.7, 0.18, 0.2, [0.8, -0.6]), 0.028, { along: 46, around: 8, length: 2, density: 0.5 });
  // 감아서 걸어 둔 밧줄
  for (let i = 0; i < 5; i++)
    tube('rope', t => { const a = t * Math.PI * 2; return [-4.25 + Math.sin(a) * (0.17 + i * 0.008), 2.0 + Math.cos(a) * (0.29 + i * 0.012), 0.24 + i * 0.022 + Math.sin(a * 2 + i) * 0.008]; }, 0.02, { along: 30, length: 1.4 }); // prettier-ignore
  box('iron', [0.05, 0.05, 0.22], [-4.25, 2.3, 0.28]);

  /* 위: 도르래와 줄, 꺼진 작업등 */
  tube('rope', t => [-4.72, 3.0 + t * 2.1, 1.5], 0.018, { along: 2, length: 2.1 });
  tube('rope', t => [-4.28, 3.75 + t * 1.35, 1.5], 0.018, { along: 2, length: 1.8 });
  lathe('iron', [[0.05, -0.05], [0.24, -0.05], [0.2, 0], [0.24, 0.05], [0.05, 0.05]], [-4.5, 5.05, 1.5], { rot: [Math.PI / 2, 0, 0] }); // prettier-ignore
  box('iron', [0.06, 0.5, 0.16], [-4.5, 5.2, 1.5]);
  sack(-4.28, 3.58, 1.5, 0.5);
  lathe(
    'iron',
    [
      [0, 0],
      [0.05, 0.02],
      [0.03, 0.08],
      [0, 0.1],
    ],
    [-4.72, 2.92, 1.5],
    {},
  );
  const [lx, ly, lz] = LAMP;
  lathe('enamel', [[0.3, 0], [0.31, 0.012], [0.22, 0.1], [0.09, 0.17], [0.06, 0.26], [0, 0.27]], [lx, ly, lz], { around: 36, tint: [0.16, 0.27, 0.24] }); // prettier-ignore
  lathe(
    'enamel',
    [
      [0, 0.16],
      [0.085, 0.155],
      [0.215, 0.09],
      [0.3, 0],
    ],
    [lx, ly, lz],
    { around: 36 },
  );
  lathe(
    'bulb',
    [
      [0, -0.02],
      [0.04, -0.01],
      [0.055, 0.03],
      [0.045, 0.08],
      [0.025, 0.12],
    ],
    [lx, ly, lz],
    { around: 14 },
  );
  tube('iron', t => [lx, ly + 0.26 + t * 2.4, lz], 0.01, { along: 2, length: 2 });

  /* 앞: 화면 아래를 걸치는 물건들이 깊이를 만든다 */
  lathe('plank', [[0, 0], [0.33, 0], [0.4, 0.25], [0.42, 0.5], [0.4, 0.75], [0.33, 1.0], [0.3, 1.0], [0.29, 0.93], [0, 0.93]], [-5.0, 0, 3.45], { tint: 0.75 }); // prettier-ignore
  for (const y of [0.16, 0.82])
    lathe(
      'iron',
      [
        [0.375, y - 0.04],
        [0.4, y - 0.035],
        [0.405, y + 0.035],
        [0.38, y + 0.04],
      ],
      [-5.0, 0, 3.45],
      {},
    );
  // 앉아 본 적 없는 걸상
  put([4.35, 0, 2.55], [0, 0.5, 0], () => {
    lathe(
      'plank',
      [
        [0, 0.4],
        [0.2, 0.4],
        [0.22, 0.415],
        [0.22, 0.445],
        [0.2, 0.46],
        [0, 0.46],
      ],
      [0, 0, 0],
      { tint: 1.05 },
    );
    for (const a of [0, 1, 2]) {
      const t = (a * Math.PI * 2) / 3;
      tube('beam', k => [Math.cos(t) * (0.2 - k * 0.09), k * 0.41, Math.sin(t) * (0.2 - k * 0.09)], 0.022, { along: 2, length: 0.4 });
    }
  });
  // 사다리는 천장의 어두운 구멍으로 이어진다
  put([5.62, 0, 1.75], [-0.17, -Math.PI / 2 + 0.25, 0], () => {
    for (const k of [-0.25, 0.25]) box('beam', [0.075, 5.9, 0.1], [k, 2.9, 0], { skip: 'd' });
    for (let y = 0.35; y < 5.6; y += 0.42) box('plank', [0.46, 0.05, 0.07], [0, y, 0], { skip: 'lr' });
  });

  const height = pack(s.patches, ATLAS);
  return { patches: s.patches, height, piles: mesh(s.patches, ATLAS, height) };
}
