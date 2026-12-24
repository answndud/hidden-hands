// 없는 주소(404)의 방. 새벽 4시 4분, 아직 짓다 만 자리다. 지붕도 왼쪽 벽도 뼈대뿐이라 달빛이 줄무늬로 든다.
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry, PAPER } from './shell.js';

export const ROOM = { left: -6.4, right: 6.2, top: 5.4, deep: 4.4 },
  DOOR = { w: 3.5, h: 0.84, y: 0.1 }, // 앞면의 단추. 여기서는 위로 열리는 나지막한 문이다
  POST = { x: -3.05, z: 1.75, r: 0.95 }, // 팻말과, 그 둘레를 맴도는 길
  CAMP = { x: 3.15, z: 0.95, h: 0.62 }, // 하룻밤 지낸 자리. 등을 올려 둔 상자
  SUN = (v => v.map(c => c / Math.hypot(...v)))([-0.55, 0.7, 0.42]);
const GAP = { y0: 0.5, y1: 5.1, z0: 0.3, z1: 4.1 }; // 널을 대지 않은 왼쪽 벽

export const name = 'lost',
  LIGHT = { sun: [0.5, 0.72, 1.2], sky: [0.13, 0.2, 0.4], paper: [0.062, 0.074, 0.105], fill: [0.03, 0.036, 0.058] },
  AIM = [-0.6, 1.4, 1.6],
  SPAN = 6.8,
  WIDE = 6.9, // 좁은 화면에서도 맴도는 길과 등이 잘리지 않는다
  HEART = [0.4, 0.8, 1.7],
  OUT = 0.3,
  BEAM = { color: '#8fb4ff', opacity: 0.035, far: 6.4 },
  pane = (u, v) => [ROOM.left + 0.05, 2.4 + u * 2.6, GAP.z0 + v * (GAP.z1 - GAP.z0)],
  // 하늘이 보이는가: 뼈대만 있는 지붕과 왼쪽 벽
  sky = (ox, oy, oz, dx, dy, dz) => {
    if (dy > 0) {
      const t = (ROOM.top + 0.14 - oy) / dy,
        x = ox + dx * t,
        z = oz + dz * t;
      if (t > 0 && x > ROOM.left && x < ROOM.right && z > 0 && z < ROOM.deep) return t;
    }
    if (dx < 0) {
      const t = (ROOM.left - 0.14 - ox) / dx,
        y = oy + dy * t,
        z = oz + dz * t;
      if (t > 0 && y > GAP.y0 && y < GAP.y1 && z > GAP.z0 && z < GAP.z1) return t;
    }
    return 0;
  };

export function buildRoom() {
  const s = createShapes(11),
    { r, box, lathe, tube, put } = s,
    { left, right, top, deep } = ROOM,
    wide = right - left,
    mid = (left + right) / 2,
    { face, planks, vary } = carpentry(s, ROOM);
  planks();

  /* 종이 벽의 뼈대. 문 양옆의 기둥은 문이 오르내리는 홈이다 */
  const post = (x, to, w = 0.17) => box('beam', [w, to, 0.2], [x, to / 2, 0.1], { skip: 'db', tint: vary() }),
    rail = (from, to, y, h = 0.12) => box('beam', [to - from, h, 0.15], [(from + to) / 2, y, 0.075], { skip: 'lrb', tint: vary() }),
    jamb = DOOR.w / 2 + 0.12;
  for (const x of [-5.1, 5.0]) post(x, top);
  for (const k of [-1, 1]) {
    box('beam', [0.19, 2.3, 0.44], [k * jamb, 1.15, 0.22], { skip: 'db', tint: vary() });
    for (const y of [0.3, 1.9]) box('iron', [0.24, 0.07, 0.02], [k * jamb, y, 0.45], { skip: 'b', density: 1.4 });
  }
  box('beam', [jamb * 2 + 0.4, 0.2, 0.46], [0, 2.38, 0.23], { skip: 'b', tint: vary() });
  rail(left, -jamb, 2.0);
  rail(jamb, right, 1.75);
  rail(left, right, top - 0.1, 0.2);
  // 대다 만 널. 저마다 길이가 다르다
  for (let i = 0; i < 6; i++) box('plank', [0.34, 0.9 + r() * 1.5, 0.04], [5.35 - i * 0.37, 0.75 + r() * 0.4 + 0.4, 0.17], { tint: vary(0.4), rot: [0, 0, (r() - 0.5) * 0.05], skip: 'b' }); // prettier-ignore

  /* 왼쪽 벽: 기둥만 섰다. 오른쪽 벽은 절반만 막았다 */
  for (let z = 0.3; z < deep; z += 0.76) box('beam', [0.14, top, 0.12], [left - 0.02, top / 2, z], { skip: 'du', tint: vary() });
  box('wall', [0.12, GAP.y0, deep], [left - 0.06, GAP.y0 / 2, deep / 2], { skip: 'ld', tint: vary() });
  box('beam', [0.16, 0.12, deep], [left - 0.02, 2.4, deep / 2], { tint: vary() });
  for (let i = 0; i < 13; i++)
    box('wall', [0.12, 0.4, deep], [right + 0.06, 0.2 + i * 0.415, deep / 2], { skip: 'rdub', tint: vary(0.26) });

  /* 지붕의 서까래 */
  for (let x = left + 0.5; x < right; x += 1.18) box('beam', [0.16, 0.24, deep], [x, top - 0.06, deep / 2], { density: 0.7, tint: vary() });
  box('beam', [wide, 0.2, 0.2], [mid, top + 0.14, 2.2], { skip: 'lr', density: 0.7 });

  face(-PAPER.x, left + 0.03, -PAPER.down, PAPER.up);
  face(right - 0.03, PAPER.x, -PAPER.down, PAPER.up);
  face(left, right, top - 0.05, PAPER.up);
  face(left, right, -PAPER.down, -0.34);

  /* 팻말의 기둥. 화살표는 lost-props.js가 단다 */
  box('beam', [0.13, 2.3, 0.13], [POST.x, 1.15, POST.z], { rot: [0, 0.3, 0.035], skip: 'd', tint: 1.15 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    lathe('chalk', [[0, 0], [0.09, 0.01], [0.1, 0.05], [0.06, 0.09], [0, 0.1]], [POST.x + Math.sin(a) * 0.15, 0, POST.z + Math.cos(a) * 0.15], { tint: 0.4 + r() * 0.2, around: 10, squash: 0.8 }); // prettier-ignore
  }

  /* 오른쪽: 등을 올려 둔 상자와, 깔고 앉았던 자루 */
  const h = CAMP.h;
  for (let i = 0; i < 3; i++) box('plank', [0.72, h / 3 - 0.015, 0.58], [CAMP.x, h * (i + 0.5) / 3, CAMP.z], { tint: vary(0.3), skip: 'd' }); // prettier-ignore
  for (const k of [-1, 1]) box('plank', [0.08, h, 0.62], [CAMP.x + k * 0.3, h / 2, CAMP.z], { tint: 0.8, skip: 'd' });
  const sack = (x, y, z, ry) => lathe('sack', [[0, -0.15], [0.12, -0.145], [0.26, -0.1], [0.31, 0], [0.26, 0.1], [0.12, 0.145], [0, 0.15]], [x, y, z], { rot: [0, ry, 0], squash: 0.62, tint: vary(0.2), density: 0.8, around: 20 }); // prettier-ignore
  sack(4.35, 0.15, 1.35, 0.2);
  sack(4.5, 0.15, 0.8, -0.3);

  /* 쓰지 않은 널 더미와 둘둘 만 종이, 어디에도 닿지 않는 사다리 */
  for (let i = 0; i < 7; i++) box('plank', [2.0 - r() * 0.3, 0.07, 0.26], [-5.2 + r() * 0.15, 0.035 + Math.floor(i / 2) * 0.075, 0.55 + (i % 2) * 0.29], { tint: vary(0.4), rot: [0, (r() - 0.5) * 0.06, 0] }); // prettier-ignore
  for (const [x, a] of [[1.0, 0.07], [1.17, 0.1], [2.25, -0.05]]) lathe('chalk', [[0, 0], [0.075, 0], [0.075, 1.5], [0.05, 1.5], [0.05, 1.44], [0, 1.44]], [x + 1.15, 0, 0.42], { rot: [-0.13, 0, a], tint: 0.75, around: 18 }); // prettier-ignore
  put([5.55, 0, 2.5], [-0.16, -Math.PI / 2 + 0.2, 0], () => {
    for (const k of [-0.24, 0.24]) box('beam', [0.07, 3.4, 0.09], [k, 1.7, 0], { skip: 'd' });
    for (let y = 0.35; y < 3.3; y += 0.42) box('plank', [0.44, 0.05, 0.07], [0, y, 0], { skip: 'lr' });
  });
  tube('rope', t => { const a = t * Math.PI * 8; return [-1.0 + Math.cos(a) * (0.1 + t * 0.2), 0.025 + Math.floor(t * 4) * 0.012, 3.35 + Math.sin(a) * (0.1 + t * 0.2)]; }, 0.02, { along: 90, length: 4 }); // prettier-ignore

  const height = pack(s.patches, ATLAS);
  return { patches: s.patches, height, piles: mesh(s.patches, ATLAS, height) };
}
