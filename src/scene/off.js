// 다섯째 장면의 방: 큰 글자 "끔"의 뒤. 밤, 작업등 하나가 켜져 있다. 끄면 높은 창과 열린 문으로 달빛이 든다.
// 1은 일꾼의 키, 바닥이 y = 0, 글자의 한가운데가 x = 0, 종이가 z = 0이고 보는 쪽이 +z다. 획의 자리는 off-letters.js에 있다.
// ㅁ의 등에 선반이 달려 있고, 주인공은 거기 올라서서 파란 획을 받친다. 등불(night.js)과 달빛(moon.js)을 따로 굽는다. 세로로 긴 화면은 nightstack.js와 moonstack.js다.
import { LAYOUTS, slump } from './off-letters.js';
import { createShapes, mesh, pack } from './shapes.js';
import { ATLAS, carpentry } from './shell.js';
import { span, timber } from './timber.js';

const unit = v => v.map(c => c / Math.hypot(...v)),
  MOONBEAM = unit([0.86, 0.3, 0.33]);
export const LEDGE = 1.72; // 선반의 끝(z)
// 자리: ladder는 사다리의 발과 꼭대기, drawing은 벽의 그림, lamp는 작업등, sacks는 두 ㄱ의 무게를 나눠 드는 주머니, board는 눌린 횟수를 적는 판
export const PLACES = {
  wide: {
    room: { left: -8.7, right: 8.2, top: 8.95, deep: 4.4 },
    window: { y0: 3.3, y1: 8, z0: 1.05, z1: 4.05 },
    ladder: 3.5,
    drawing: { x: 6.05, y: 1.12, w: 0.94, h: 0.7 },
    lamp: [2.15, 5.75, 2.5],
    sacks: [-7.95, -7.3],
    board: { x: -6.15, y: 1.06, w: 1.35, h: 0.84, z: 0.1 },
  },
  tall: {
    room: { left: -5.6, right: 6, top: 12.95, deep: 4.4 },
    window: { y0: 5.6, y1: 11.6, z0: 1.05, z1: 4.05 },
    ladder: 2.2,
    drawing: { x: 4.45, y: 1.12, w: 0.94, h: 0.7 },
    lamp: [1.55, 8.4, 2.5],
    sacks: [-5.0, -4.45],
    board: { x: -4.2, y: 1.06, w: 1.35, h: 0.84, z: 0.1 },
  },
};
export const DOOR = { z0: 1.5, z1: 2.85, y: 1.62 }; // 오른쪽 벽의 열린 문

export function define(kind) {
  const P = PLACES[kind],
    { deck, strokes } = LAYOUTS[kind],
    { room: ROOM, window: W, lamp } = P,
    tall = kind === 'tall',
    // 창이나 문 밖의 하늘이 보이는가
    sky = (ox, oy, oz, dx, dy, dz) => {
      const wall = ROOM.right + 0.14;
      if (dx <= 0 || ox >= wall) return 0;
      const t = (wall - ox) / dx,
        y = oy + dy * t,
        z = oz + dz * t;
      return (y > W.y0 && y < W.y1 && z > W.z0 && z < W.z1) || (y > 0 && y < DOOR.y && z > DOOR.z0 && z < DOOR.z1) ? t : 0;
    },
    share = { kind, strokes, ROOM, sky, SUN: MOONBEAM };
  return {
    ...share,
    name: tall ? 'nightstack' : 'night',
    places: P,
    deck,
    PAPER: tall ? { x: 7, mid: 0.2, down: 5, up: 14.5 } : { x: 10, mid: -0.2, down: 4, up: 11.5 },
    LIGHT: {
      sun: [15.5, 12, 7.8], // 등에서 1만큼 떨어진 자리의 밝기
      sky: [0.05, 0.075, 0.15],
      paper: [0.13, 0.13, 0.145], // 앞면은 아직 켜져 있다
      fill: [0.1, 0.092, 0.095],
    },
    BULB: { at: [lamp[0], lamp[1] - 0.06, lamp[2]], aim: tall ? [0.2, 3.4, 0.7] : [0.3, 2, 0.8], angle: 1.25, soft: 0.45 },
    MOON: {
      ...share,
      name: tall ? 'moonstack' : 'moon',
      GAIN: 4, // 어두운 빛이 뭉개지지 않게 이만큼 밝게 구워 두고, 화면에서 도로 나눈다
      LIGHT: { sun: [1.7, 2.35, 3.8], sky: [1.3, 1.85, 3.2], paper: [0.09, 0.115, 0.19], fill: [0.3, 0.37, 0.58] },
      buildRoom: () => assemble(kind, true),
    },
    AIM: [0, tall ? 5.6 : 3.6, 1.2],
    SPAN: tall ? 7.9 : 8.6,
    HEART: [0.6, deck + 0.8, 1.9],
    WIDE: [-ROOM.left - 0.1, ROOM.right - 0.1],
    OUT: 0.3,
    BEAM: { color: '#8fb4ff', opacity: 0.045, far: tall ? 9 : 11 },
    // 달빛은 창과 문으로만 든다. 나머지는 보이지 않는 가리개로 막는다
    SHADE: {
      axis: 'x',
      at: ROOM.right + 0.3,
      walls: [
        [W.y1, 22, -9, 14],
        [W.y0, W.y1, -9, W.z0],
        [W.y0, W.y1, W.z1, 14],
        [DOOR.y, W.y0, -9, 14],
        [-9, DOOR.y, -9, DOOR.z0],
        [-9, DOOR.y, DOOR.z1, 14],
      ],
    },
    pane: (u, v) => [ROOM.right - 0.05, W.y0 + u * (W.y1 - W.y0), W.z0 + v * (W.z1 - W.z0)],
    buildRoom: () => assemble(kind, false),
  };
}

// rest는 글자가 다 내려앉은 모습. 달빛을 구울 때 쓴다. 조각의 크기와 차례는 같아야 같은 빛 그림을 쓸 수 있다
function assemble(kind, rest) {
  const s = createShapes(11),
    { r, box, lathe, tube, put, part } = s,
    { room: ROOM, window: W, ladder, lamp, sacks, board } = PLACES[kind],
    { left, right, top, deep } = ROOM,
    { strokes, deck } = LAYOUTS[kind],
    tall = kind === 'tall',
    { face, vary } = carpentry(s, ROOM),
    { floor, roof, side, sash, nail, strut, flat, frame } = timber(s, ROOM, vary),
    P = define(kind).PAPER;

  /* ---------- 껍데기 ---------- */
  box('paper', [P.x * 2, P.up + P.down, 0.02], [P.mid, (P.up - P.down) / 2, -0.01], { skip: 'lrdub', round: 0, fit: true, density: 0.4 });
  floor(0);
  roof(top);
  side(left - 0.06, 0, top, 0, deep);
  {
    const x = right + 0.06,
      { z0, z1, y } = DOOR;
    side(x, 0, y, 0, z0);
    side(x, 0, y, z1, deep);
    side(x, y, W.y0, 0, deep);
    side(x, W.y0, W.y1, 0, W.z0);
    side(x, W.y0, W.y1, W.z1, deep);
    side(x, W.y1, top, 0, deep);
    sash(W);
    for (const z of [z0, z1]) box('beam', [0.2, y, 0.1], [right + 0.02, y / 2, z], { skip: 'd' });
    box('beam', [0.2, 0.1, z1 - z0 + 0.1], [right + 0.02, y, (z0 + z1) / 2]);
    box('plank', [0.5, 0.06, z1 - z0], [right + 0.12, -0.02, (z0 + z1) / 2], { tint: 0.8 });
  }
  /* 방의 바깥. 인형극 무대처럼 어두운 널로 막는다 */
  face(P.mid - P.x, left + 0.03, -P.down, P.up);
  face(right - 0.03, P.mid + P.x, -P.down, P.up);
  face(left, right, top - 0.05, P.up);
  face(left, right, -P.down, -0.34);

  /* 기둥과 가로대. 글자의 양옆으로 비켜 간다 */
  const D = 0.2,
    post = (x, a, b, w = 0.17) => box('beam', [w, b - a, D], [x, (a + b) / 2, D / 2], { skip: 'dub', tint: vary() }),
    rail = (a, b, y, h = 0.1, d = 0.12) => box('beam', [b - a, h, d], [(a + b) / 2, y, d / 2], { skip: 'lrb', tint: vary() });
  for (const x of tall ? [-5.35, -3.75, 3.85, 5.8] : [-8.45, -5.45, 5.4, 8]) post(x, 0, top);
  rail(left, right, top - 0.12, 0.24, 0.24);
  rail(left, right, 0.05);
  for (const y of tall ? [2.6, 6.2, 9.6] : [2.5, 5.6]) {
    rail(left, tall ? -3.8 : -5.5, y, 0.13, 0.15);
    rail(tall ? 3.9 : 5.5, right, y, 0.13, 0.15);
  }

  /* ---------- 큰 글자의 뒤 ---------- */
  const pose = rest && slump(kind, 1);
  // 획 하나를 따로 움직이는 조각으로 만든다. 획의 한가운데를 축으로 돈다(stage.js의 pose와 같다)
  const stroke = (id, build) => {
    const { x, y, h } = strokes[id],
      p = pose?.[id] ?? { x: 0, y: 0, tilt: 0 };
    part(id, () => put([-x - p.x, y + h / 2 + p.y, 0], [0, 0, p.tilt], () => put([x, -y - h / 2, 0], [0, 0, 0], build)));
  };
  stroke('mieum', () => {
    const [x0, x1, y0] = span(strokes.mieum);
    frame(strokes.mieum);
    /* 등에 달린 선반. 하루 종일 여기 서서 받쳤다 */
    const n = 4,
      from = 0.32,
      w = (LEDGE - from) / n;
    for (let i = 0; i < n; i++) box('plank', [x1 - x0 - r() * 0.12, 0.07, w - 0.012], [r() * 0.03, deck - 0.035, from + w * (i + 0.5)], { tint: vary(0.3) }); // prettier-ignore
    box('beam', [x1 - x0 - 0.1, 0.16, 0.12], [0, deck - 0.15, LEDGE - 0.12], { skip: 'u', tint: vary() });
    const legs = tall ? [-2.3, 0, 2.3] : [-3.75, -1.3, 1.3, 3.75];
    for (const x of legs) {
      box('beam', [0.13, 0.13, LEDGE - 0.4], [x, deck - 0.14, (LEDGE + 0.2) / 2], { skip: 'bu', tint: vary() });
      strut([x, Math.max(y0 + 0.35, deck - 1.75), 0.3], [x, deck - 0.2, LEDGE - 0.22], 0.12);
      box('iron', [0.24, 0.34, 0.04], [x, Math.max(y0 + 0.35, deck - 1.75), 0.27], { skip: 'b', density: 1.2 });
      for (const k of [-0.1, 0.1]) nail(x, Math.max(y0 + 0.35, deck - 1.75) + k, 0.295, 0.024);
    }
  });
  for (const id of ['left', 'right'])
    stroke(id, () => {
      const [x0, x1, y0, y1] = span(strokes[id]),
        { t, s: st } = strokes[id];
      flat(x0, x1, y1 - t, y1, 'lru');
      flat(x0, x0 + st, y0, y1 - t, 'lrd');
      box('ink', [x1 - x0 - st, 0.05, 0.3], [(x0 + st + x1) / 2, y1 - t + 0.025, 0.15], { skip: 'b', round: 0.012 });
      // 귀를 붙든 쇠붙이와, 팔이 처지지 않게 댄 버팀목
      box('iron', [0.09, 0.66, 0.025], [x0 + st / 2, y1 - t, 0.25], { skip: 'b', density: 1.2 });
      for (const k of [-0.24, 0.24]) nail(x0 + st / 2, y1 - t + k, 0.262, 0.022);
      strut([x0 + st - 0.1, y1 - t - 0.72, 0.24], [x0 + st + 0.72, y1 - t + 0.12, 0.24], 0.1, 'plank', 0.07);
      // 줄을 맨 고리
      box('iron', [0.18, 0.1, 0.12], [(x0 + x1) / 2, y1 + 0.03, 0.16]);
    });

  /* 천장을 지나 주머니로 가는 줄의 윗부분. 늘고 주는 쪽은 night-props.js가 그린다 */
  const roller = x => lathe('iron', [[0.05, -0.05], [0.17, -0.05], [0.13, 0], [0.17, 0.05], [0.05, 0.05]], [x, top - 0.36, 0.42], { rot: [Math.PI / 2, 0, 0], around: 20 }); // prettier-ignore
  [strokes.left, strokes.right].forEach(({ x }, i) => {
    const to = sacks[1 - i],
      y = top - 0.2 - i * 0.05;
    roller(-x);
    roller(to);
    tube('rope', t => [-x + (to + x) * t, y, 0.42], 0.02, { along: 2, length: 3 });
  });

  /* ---------- 사다리: 선반에서 바닥으로 ---------- */
  {
    const foot = 2.62,
      lean = LEDGE + 0.09,
      long = deck + 0.62,
      slope = (foot - lean) / deck;
    put([ladder, 0, foot], [-Math.atan(slope), 0, 0], () => {
      const l = long / Math.cos(Math.atan(slope));
      for (const k of [-0.27, 0.27]) box('beam', [0.08, l, 0.1], [k, l / 2, 0], { skip: 'd', tint: vary() });
      for (let y = 0.34; y < l - 0.3; y += 0.4) box('plank', [0.5, 0.05, 0.07], [0, y, 0], { skip: 'lr', tint: vary(0.3) });
    });
  }

  /* ---------- 오른쪽: 그림을 붙여 둔 자리와 작업대 ---------- */
  const bx = 7.15,
    bz = 0.5,
    bw = 1.5;
  if (!tall) {
    for (let i = 0; i < 2; i++) box('plank', [bw, 0.07, 0.34], [bx, 0.6, bz - 0.17 + i * 0.35], { tint: vary(0.24) });
    for (const [x, z] of [[-0.62, -0.24], [0.62, -0.24], [-0.62, 0.26], [0.62, 0.26]]) box('beam', [0.09, 0.57, 0.09], [bx + x, 0.285, bz + z], { skip: 'du' }); // prettier-ignore
    box('plank', [bw - 0.16, 0.04, 0.5], [bx, 0.2, bz], { tint: 0.8 });
    lathe('steel', [[0, 0], [0.085, 0], [0.09, 0.02], [0.09, 0.29], [0.075, 0.325], [0.062, 0.33]], [bx + 0.36, 0.635, bz], { density: 1.3 }); // prettier-ignore
    lathe('red', [[0.066, 0.33], [0.072, 0.335], [0.072, 0.42], [0.06, 0.435], [0, 0.435]], [bx + 0.36, 0.635, bz], { density: 1.3 }); // prettier-ignore
    lathe('enamel', [[0, 0], [0.058, 0], [0.065, 0.012], [0.068, 0.115], [0.072, 0.12], [0.064, 0.118], [0.06, 0.02], [0, 0.018]], [bx + 0.08, 0.635, bz + 0.16], { density: 1.6 }); // prettier-ignore
    box('red', [0.62, 0.22, 0.3], [bx - 0.2, 0.33, bz + 0.02], { round: 0.02 });
    tube('iron', t => [bx - 0.42 + t * 0.44, 0.44 + Math.sin(t * Math.PI) * 0.08, bz + 0.02], 0.012, { along: 12, length: 0.5 });
  }

  /* ---------- 왼쪽: 눌린 횟수를 적는 판, 상자, 걸상 ---------- */
  const { x: gx, y: gy, w: gw, h: gh, z: gz } = board;
  box('slate', [gw, gh, 0.02], [gx, gy, gz + 0.05], { fit: true, skip: 'lrdub', round: 0, density: 1.3 });
  for (const k of [-1, 1]) {
    box('plank', [gw + 0.14, 0.07, 0.06], [gx, gy + (k * (gh + 0.07)) / 2, gz + 0.06], { tint: 0.85 });
    box('plank', [0.07, gh, 0.06], [gx + (k * (gw + 0.07)) / 2, gy, gz + 0.06], { tint: 0.85, skip: 'du' });
  }
  box('plank', [gw * 0.6, 0.025, 0.09], [gx, gy - gh / 2 - 0.03, gz + 0.12], { tint: 0.8 });
  box('chalk', [0.075, 0.018, 0.018], [gx + 0.12, gy - gh / 2 - 0.008, gz + 0.12], { rot: [0, 0.4, 0] });
  const crate = (x, y, z, size, ry) =>
    put([x, y, z], [0, ry, 0], () => {
      const t = 0.045,
        h = size / 2;
      for (let i = 0; i < 4; i++)
        for (const [ax, az, rot] of [[0, h - t / 2, 0], [h - t / 2, 0, Math.PI / 2], [-h + t / 2, 0, -Math.PI / 2]]) box('plank', [size - t * 2, size / 4 - 0.018, t], [ax, size * (i + 0.5) * 0.25, az], { rot: [0, rot, 0], tint: vary(0.3), skip: 'blr' }); // prettier-ignore
      for (const kx of [-1, 1]) box('plank', [0.085, size, 0.085], [kx * (h - 0.03), h, h - 0.03], { tint: 0.8, skip: 'd' });
      box('plank', [size + 0.02, 0.04, size + 0.02], [0, size + 0.02, 0], { tint: vary() });
    });
  crate(left + 0.75, 0, 2.7, 0.95, 0.16);
  crate(left + 0.68, 0.99, 2.66, 0.62, -0.22);
  // 앉아 본 적 없는 걸상
  put([left + (tall ? 1.75 : 2.3), 0, 3.0], [0, 0.5, 0], () => {
    lathe('plank', [[0, 0.4], [0.2, 0.4], [0.22, 0.415], [0.22, 0.445], [0.2, 0.46], [0, 0.46]], [0, 0, 0], { tint: 1.05 }); // prettier-ignore
    for (const a of [0, 1, 2]) {
      const t = (a * Math.PI * 2) / 3;
      tube('beam', k => [Math.cos(t) * (0.2 - k * 0.09), k * 0.41, Math.sin(t) * (0.2 - k * 0.09)], 0.022, { along: 2, length: 0.4 });
    }
  });

  /* 등 */
  const [lx, ly, lz] = lamp;
  lathe('enamel', [[0.3, 0], [0.31, 0.012], [0.22, 0.1], [0.09, 0.17], [0.06, 0.26], [0, 0.27]], [lx, ly, lz], { around: 36, tint: [0.16, 0.27, 0.24] }); // prettier-ignore
  lathe('enamel', [[0, 0.16], [0.085, 0.155], [0.215, 0.09], [0.3, 0]], [lx, ly, lz], { around: 36 }); // prettier-ignore
  lathe('bulb', [[0, -0.02], [0.04, -0.01], [0.055, 0.03], [0.045, 0.08], [0.025, 0.12]], [lx, ly, lz], { around: 14 }); // prettier-ignore
  tube('iron', t => [lx, ly + 0.26 + t * (top - ly - 0.3), lz], 0.01, { along: 2, length: 2 });

  const height = pack(s.patches, ATLAS),
    of = id => mesh(s.patches.filter(p => p.part === id), ATLAS, height); // prettier-ignore
  return {
    patches: s.patches,
    height,
    piles: of(null),
    parts: Object.fromEntries([...new Set(s.patches.map(p => p.part).filter(Boolean))].map(id => [id, of(id)])),
  };
}
