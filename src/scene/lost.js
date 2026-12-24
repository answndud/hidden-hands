// 없는 주소(404)의 방: 큰 글자 "문"의 뒤. 새벽 4시 4분, 아직 짓다 만 자리다. 지붕도 왼쪽 벽도 뼈대뿐이라 달빛이 줄무늬로 든다.
// 1은 일꾼의 키, 바닥이 y = 0, 글자의 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다. 획의 자리는 lost-letters.js에 있다.
// 파란 ㅁ은 들문이라 방에 굽지 않고 lost-props.js가 단다. 여기에는 문틀과 발판과 사다리만 있다.
import { LAYOUTS, PLACES } from './lost-letters.js';
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry } from './shell.js';
import { DEEP, span, timber } from './timber.js';

export const SUN = (v => v.map(c => c / Math.hypot(...v)))([-0.55, 0.62, 0.42]);
const ROOMS = {
    wide: { left: -7.4, right: 7.2, top: 7.7, deep: 4.4 },
    tall: { left: -4.9, right: 4.9, top: 10.9, deep: 4.4 },
  },
  PAPERS = {
    wide: { x: 11, mid: 0, down: 5, up: 10 },
    tall: { x: 7.5, mid: 0, down: 6, up: 14 },
  };

export function define(kind) {
  const ROOM = ROOMS[kind],
    wide = kind === 'wide',
    GAP = { y0: 0.5, y1: ROOM.top - 0.3, z0: 0.3, z1: 4.1 }; // 널을 대지 않은 왼쪽 벽
  return {
    kind,
    name: wide ? 'lost' : 'loststack',
    strokes: LAYOUTS[kind].strokes,
    place: PLACES[kind],
    ROOM,
    PAPER: PAPERS[kind],
    SUN,
    LIGHT: { sun: [0.5, 0.72, 1.2], sky: [0.13, 0.2, 0.4], paper: [0.062, 0.074, 0.105], fill: [0.03, 0.036, 0.058] },
    AIM: wide ? [-0.4, 3, 1.6] : [0, 4.6, 1.6],
    SPAN: wide ? [7.4, 6.4] : [6.2, 8],
    HEART: [0.4, wide ? 1.4 : 2, 2.2],
    WIDE: [-ROOM.left - 0.1, ROOM.right - 0.1],
    OUT: DEEP,
    BEAM: { color: '#8fb4ff', opacity: 0.035, far: wide ? 8 : 9 },
    pane: (u, v) => [ROOM.left + 0.05, 2.6 + u * (GAP.y1 - 2.8), GAP.z0 + v * (GAP.z1 - GAP.z0)],
    // 하늘이 보이는가: 뼈대만 있는 지붕과 왼쪽 벽
    sky(ox, oy, oz, dx, dy, dz) {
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
    },
    buildRoom: () => assemble(kind),
  };
}
export const { name, ROOM, LIGHT, sky, buildRoom } = define('wide');

function assemble(kind) {
  const s = createShapes(11),
    { r, box, lathe, tube, put, part } = s,
    ROOM = ROOMS[kind],
    P = PAPERS[kind],
    { left, right, top, deep } = ROOM,
    tall = kind === 'tall',
    wide = right - left,
    mid = (left + right) / 2,
    { strokes } = LAYOUTS[kind],
    { CAMP, DECK, DOOR, LADDER, POST } = PLACES[kind],
    { face, vary } = carpentry(s, ROOM),
    { floor, strut, flat } = timber(s, ROOM, vary);

  /* ---------- 껍데기 ---------- */
  box('paper', [P.x * 2, P.up + P.down, 0.02], [P.mid, (P.up - P.down) / 2, -0.01], { skip: 'lrdub', round: 0, fit: true, density: 0.4 });
  floor(0);
  face(P.mid - P.x, left + 0.03, -P.down, P.up);
  face(right - 0.03, P.mid + P.x, -P.down, P.up);
  face(left, right, top - 0.05, P.up);
  face(left, right, -P.down, -0.34);
  /* 왼쪽 벽: 기둥만 섰다. 오른쪽 벽만 널을 댔다 */
  for (let z = 0.3; z < deep; z += 0.76) box('beam', [0.14, top, 0.12], [left - 0.02, top / 2, z], { skip: 'du', tint: vary() });
  box('wall', [0.12, 0.5, deep], [left - 0.06, 0.25, deep / 2], { skip: 'ld', tint: vary() });
  for (let y = 2.4; y < top - 1; y += 2.4) box('beam', [0.16, 0.12, deep], [left - 0.02, y, deep / 2], { tint: vary() });
  for (let y = 0; y < top - 0.1; y += 0.42) box('wall', [0.12, 0.405, deep], [right + 0.06, y + 0.2, deep / 2], { skip: 'rdub', tint: vary(0.26), density: 0.7 }); // prettier-ignore
  /* 지붕의 서까래 */
  for (let x = left + 0.5; x < right; x += 1.18) box('beam', [0.16, 0.24, deep], [x, top - 0.06, deep / 2], { density: 0.6, tint: vary() });
  box('beam', [wide, 0.2, 0.2], [mid, top + 0.14, 2.2], { skip: 'lr', density: 0.6 });

  /* ---------- 종이 벽의 뼈대 ---------- */
  const post = (x, a, b, w = 0.17) => box('beam', [w, b - a, 0.2], [x, (a + b) / 2, 0.1], { skip: 'dub', tint: vary() }),
    rail = (a, b, y, h = 0.11) => box('beam', [b - a, h, 0.13], [(a + b) / 2, y, 0.065], { skip: 'lrb', tint: vary() }),
    jamb = DOOR.w / 2 + 0.11;
  for (const x of tall ? [-4.6, 4.6] : [-6.9, -5.5, 5.5, 6.8]) post(x, 0, top);
  // 문이 오르내리는 문틀. 바닥에서 지붕까지 선다
  for (const k of [-1, 1]) {
    box('beam', [0.2, top, 0.46], [k * jamb, top / 2, 0.23], { skip: 'dub', tint: vary() });
    for (const y of [DOOR.y + 0.25, DOOR.y + DOOR.h - 0.3]) box('iron', [0.25, 0.08, 0.02], [k * jamb, y, 0.47], { skip: 'b', density: 1.4 }); // prettier-ignore
    rail(k > 0 ? jamb : left, k > 0 ? right : -jamb, 0.05);
    rail(k > 0 ? jamb : left, k > 0 ? right : -jamb, DOOR.y + DOOR.h * 0.6);
  }
  // 대다 만 널. 저마다 길이가 다르다
  for (let i = 0; i < (tall ? 3 : 5); i++) box('plank', [0.34, 0.9 + r() * 1.5, 0.04], [right - 0.45 - i * 0.37, 1.3 + r() * 0.4, 0.2], { tint: vary(0.4), rot: [0, 0, (r() - 0.5) * 0.05], skip: 'b' }); // prettier-ignore

  /* ---------- 큰 글자의 뒤. 붙드는 사람이 없어서 버팀목이 받치고 있다 ---------- */
  flat(...span(strokes.eu), 'lrdu');
  flat(...span(strokes.leg), 'lr', false);
  {
    const { t, s: st } = strokes.nieun,
      [a, b, c, d] = span(strokes.nieun);
    part('nieun', () => {
      flat(a, b, c, c + t, 'lrd');
      flat(b - st, b, c + t, d, 'lru', false);
      box('ink', [b - a - st, 0.05, DEEP], [(a + b - st) / 2, c + t - 0.025, DEEP / 2], { skip: 'b', round: 0.012 });
    });
  }
  const { eu } = strokes,
    out = eu.w / 2 - (tall ? 0.16 : 0.42);
  for (const k of [-1, 1]) {
    // ㅜ의 양 끝을 괸 기둥
    box('beam', [0.2, eu.y, 0.24], [k * out, eu.y / 2, 0.15], { skip: 'db', tint: 1.1 });
    box('iron', [0.32, 0.07, 0.3], [k * out, eu.y - 0.035, 0.16], { skip: 'b' });
  }
  /* 문 앞의 발판과 사다리. 일꾼은 이것이 어디로 가는지 모른다 */
  {
    const [a, b] = [LADDER.x - (tall ? 1.35 : 1.7), LADDER.x + 0.62],
      c = (a + b) / 2;
    for (let i = 0; i < 3; i++) box('plank', [b - a - r() * 0.08, 0.06, 0.29], [c, DECK - 0.03, 0.16 + i * 0.31], { tint: vary(0.3) });
    for (const x of [a + 0.25, b - 0.25]) {
      box('beam', [0.1, 0.1, 0.95], [x, DECK - 0.11, 0.48], { skip: 'b' });
      strut([x, eu.y + 0.12, 0.3], [x, DECK - 0.15, 0.86], 0.09);
    }
    const { x, foot, head } = LADDER,
      over = DECK + 0.62,
      lean = Math.atan2(foot - head, DECK),
      long = over / Math.cos(lean),
      at = y => foot + ((head - foot) * y) / DECK;
    for (const k of [-0.25, 0.25]) box('beam', [0.075, long, 0.09], [x + k, over / 2, at(over / 2) + 0.05], { rot: [-lean, 0, 0], skip: 'd' }); // prettier-ignore
    for (let y = 0.3; y < DECK - 0.05; y += 0.36) box('plank', [0.46, 0.05, 0.07], [x, y, at(y) + 0.05], { skip: 'lr' });
  }

  /* ---------- 왼쪽: 팻말의 기둥. 화살표는 lost-props.js가 단다 ---------- */
  box('beam', [0.13, 2.3, 0.13], [POST.x, 1.15, POST.z], { rot: [0, 0.3, 0.035], skip: 'd', tint: 1.15 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    lathe('chalk', [[0, 0], [0.09, 0.01], [0.1, 0.05], [0.06, 0.09], [0, 0.1]], [POST.x + Math.sin(a) * 0.15, 0, POST.z + Math.cos(a) * 0.15], { tint: 0.4 + r() * 0.2, around: 10, squash: 0.8 }); // prettier-ignore
  }

  /* ---------- 오른쪽: 등을 올려 둔 상자와, 깔고 앉았던 자루 ---------- */
  const h = CAMP.h;
  for (let i = 0; i < 3; i++) box('plank', [0.72, h / 3 - 0.015, 0.58], [CAMP.x, h * (i + 0.5) / 3, CAMP.z], { tint: vary(0.3), skip: 'd' }); // prettier-ignore
  for (const k of [-1, 1]) box('plank', [0.08, h, 0.62], [CAMP.x + k * 0.3, h / 2, CAMP.z], { tint: 0.8, skip: 'd' });
  const sack = (x, y, z, ry) => lathe('sack', [[0, -0.15], [0.12, -0.145], [0.26, -0.1], [0.31, 0], [0.26, 0.1], [0.12, 0.145], [0, 0.15]], [x, y, z], { rot: [0, ry, 0], squash: 0.62, tint: vary(0.2), density: 0.8, around: 20 }); // prettier-ignore
  sack(CAMP.x + 1.2, 0.15, 1.35, 0.2);
  sack(CAMP.x + 1.32, 0.15, 0.8, -0.3);

  /* 쓰지 않은 널 더미와 둘둘 만 종이, 감아 둔 밧줄 */
  const [px, pz] = tall ? [-3.75, 0.75] : [-5.75, 0.62];
  for (let i = 0; i < 7; i++) box('plank', [2.0 - r() * 0.3, 0.07, 0.26], [px + r() * 0.15, 0.035 + Math.floor(i / 2) * 0.075, pz + (i % 2) * 0.29], { tint: vary(0.4), rot: [0, (r() - 0.5) * 0.06, 0] }); // prettier-ignore
  if (!tall) {
    for (const [x, a] of [[6.1, 0.07], [6.3, -0.06]]) lathe('chalk', [[0, 0], [0.075, 0], [0.075, 1.5], [0.05, 1.5], [0.05, 1.44], [0, 1.44]], [x, 0, 0.55], { rot: [-0.13, 0, a], tint: 0.75, around: 18 }); // prettier-ignore
    // 어디에도 닿지 않는 사다리
    put([6.45, 0, 2.6], [-0.16, -Math.PI / 2 + 0.2, 0], () => {
      for (const k of [-0.24, 0.24]) box('beam', [0.07, 3.4, 0.09], [k, 1.7, 0], { skip: 'd' });
      for (let y = 0.35; y < 3.3; y += 0.42) box('plank', [0.44, 0.05, 0.07], [0, y, 0], { skip: 'lr' });
    });
  }
  const coil = tall ? 0.3 : -0.6;
  tube('rope', t => { const a = t * Math.PI * 8; return [coil + Math.cos(a) * (0.1 + t * 0.2), 0.025 + Math.floor(t * 4) * 0.012, 3.5 + Math.sin(a) * (0.1 + t * 0.2)]; }, 0.02, { along: 90, length: 4 }); // prettier-ignore

  const height = pack(s.patches, ATLAS),
    of = id => mesh(s.patches.filter(p => p.part === id), ATLAS, height); // prettier-ignore
  return { patches: s.patches, height, piles: of(null), parts: { nieun: of('nieun') } };
}
