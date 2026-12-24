// 큰 글자 "끔"의 치수와, 일꾼이 떠난 뒤 주저앉는 움직임. 앞면의 HTML과 뒷면의 방과 빛 굽기가 함께 읽는다. 화면과 상관없는 계산만 한다.
// 1은 일꾼의 키. 자리를 적는 법은 letters.js와 같고(앞에서 본 대로 x는 오른쪽, y는 위), 원점은 글자 한가운데 아래의 바닥이다.
// 일꾼은 ㅁ 위에 올라서서 파란 획을 받친다. 획과 ㅁ 사이의 틈이 이 사람의 자리다.
import { LIP, UNDER } from './letters.js';
import { clamp, ease } from '../util.js';

const BASE = 0.62; // ㅁ을 괸 토막의 높이

function layout({ mieum, bar, giyeok, gap }) {
  const deck = BASE + mieum.h,
    low = deck + UNDER,
    high = low + bar.h + giyeok.up,
    k = (giyeok.w + gap) / 2;
  return {
    deck, // 일꾼이 딛고 선 높이
    strokes: {
      left: { ...giyeok, x: -k, y: high, kind: 'hook' },
      right: { ...giyeok, x: k, y: high, kind: 'hook' },
      bar: { ...bar, x: 0, y: low, kind: 'bar' },
      mieum: { ...mieum, x: 0, y: BASE, kind: 'frame' },
    },
  };
}
export const LAYOUTS = {
  wide: {
    ...layout({
      mieum: { w: 8.7, h: 2.52, t: 0.92, s: 1.18 },
      bar: { w: 10.6, h: 0.96 + LIP },
      giyeok: { w: 4.3, h: 2.44, t: 0.94, s: 1.18, up: 0.38 },
      gap: 0.5,
    }),
    // 글이 앉는 자리. 적는 법은 letters.js와 같다
    texts: {
      h2: { x: -4.35 + 1.18 + 0.26, y: BASE + 0.92 + 0.06, w: 5.6 },
      lead: { x: 4.35 + 0.3, y: BASE - 0.05, w: 2.6 },
      said: { x: -7.1, top: BASE + 0.49, w: 2.5 },
    },
    // 주저앉은 뒤: ㅁ의 양쪽 밑이 바닥에서 뜬 높이, ㅁ이 밀린 거리, 획이 ㅁ 위에서 미끄러진 거리, 두 ㄱ의 발이 획 위에서 옮긴 거리
    rest: { left: 0.38, right: 0, mieum: -0.95, bar: 2.3, feet: [-1.72, -2.2] },
  },
  tall: {
    ...layout({
      mieum: { w: 5.8, h: 5.3, t: 1.16, s: 1.24 },
      bar: { w: 7, h: 1.2 + LIP },
      giyeok: { w: 3.22, h: 3.5, t: 1.14, s: 1.14, up: 0.39 },
      gap: 0.36,
    }),
    texts: {
      h2: { x: -2.9 + 1.24 + 0.26, y: BASE + 1.16 + 0.2, w: 2.8 },
      lead: { x: -3.4, y: BASE + 5.3 + UNDER + 1.33 + 0.39 + 0.02, w: 2.1 },
      said: { x: 0.18, top: BASE + 5.3 + UNDER + 1.33 + 0.39 + 0.62, w: 2.1 },
    },
    rest: { left: 0.38, right: 0, mieum: -0.3, bar: 0.14, feet: [1.29, 0.06] },
    early: true, // 폭이 좁아 왼쪽 ㄱ의 발부터 안으로 들여놓는다. 팔이 화면 밖으로 나가지 않게
  },
};
export const SPAN = 6.4; // 주저앉는 데 걸리는 시간(초)

/* ---------- 주저앉기 ----------
   물리 계산이 아니라 손으로 잡은 차례다. 왼쪽 ㄱ이 먼저 고개를 떨구고, 오른쪽 ㄱ이 그 등에 기대고, ㅁ이 한쪽으로 내려앉으며 획이 비스듬해진다.
   겹치지 않게 닿는 데까지만 기운다. 닿는 각도는 미리 셈해 표로 만들어 둔다 */
const turn = ([x, y], a) => [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)],
  shift = (list, x, y) => list.map(p => [p[0] + x, p[1] + y]);
// 획의 모양을 볼록한 조각들로. 한가운데가 원점이다
export function pieces({ w, h, t, s, kind }) {
  const [x, y] = [w / 2, h / 2],
    box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]]; // prettier-ignore
  if (kind === 'hook') return [box(-x, y - t, x, y), box(x - s, -y, x, y)];
  return [box(-x, -y, x, y)];
}
// 볼록한 두 조각이 얼마나 파고들었는가. 떨어져 있으면 음수
export function depth(a, b) {
  let least = Infinity;
  for (const poly of [a, b])
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]),
        [nx, ny] = [(q[1] - p[1]) / l, (p[0] - q[0]) / l],
        span = list => list.map(v => v[0] * nx + v[1] * ny),
        [m, n] = [span(a), span(b)];
      least = Math.min(least, Math.max(...m) - Math.min(...n), Math.max(...n) - Math.min(...m));
    });
  return least;
}
const deepest = (a, b) => Math.max(...a.flatMap(p => b.map(q => depth(p, q))));
export const solid = (stroke, { x, y, tilt }) =>
  pieces(stroke).map(p => shift(p.map(v => turn(v, tilt)), stroke.x + x, stroke.y + stroke.h / 2 + y)); // prettier-ignore

// 획에 붙은 점(한가운데에서 잰 자리)이 지금 어디에 있는가
export const spot = (stroke, { x, y, tilt }, point) => {
  const [a, b] = turn(point, tilt);
  return [stroke.x + x + a, stroke.y + stroke.h / 2 + y + b];
};

const SINK = [1.5, 5.9], // ㅁ이 내려앉는 때(초)
  SLIDE = [0.9, 6], // 획이 비스듬히 미끄러지는 때
  FEET = [0.7, 5.8],
  LEAN = [
    [0, 6.2],
    [0.7, 6.4],
  ]; // 두 ㄱ이 기우는 때
function settle({ strokes: S, rest, early }) {
  const part = (k, a, b) => ease(clamp((k * SPAN - a) / (b - a), 0, 1)),
    // 모서리가 놓일 자리와 기울기에서 획의 움직임을 구한다. corner는 한가운데에서 잰 모서리
    hang = (s, corner, at, tilt) => {
      const c = turn(corner, tilt);
      return { x: at[0] - c[0] - s.x, y: at[1] - c[1] - s.y - s.h / 2, tilt };
    },
    // 앞의 각도에서 조금씩 더 기울여 본다. 닿으면 멈추고, 받치던 것이 밀고 들어오면 물러난다
    touch = (make, was, most, walls) => {
      const free = a => walls.every(w => deepest(make(a), w) <= 0);
      let a = Math.min(was, most);
      while (a > 0 && !free(a)) a -= 0.001;
      while (a < most && free(a + 0.001)) a += 0.001;
      return Math.max(0, a);
    },
    lean = [0, 0];
  const pose = k => {
    const m = S.mieum,
      sink = part(k, ...SINK),
      [l, r] = [rest.left, rest.right].map(h => BASE + (h - BASE) * sink),
      tilt = Math.asin((l - r) / m.w),
      out = { mieum: hang(m, [-m.w / 2, -m.h / 2], [m.x - m.w / 2 + rest.mieum * sink, l], tilt) },
      along = [Math.cos(tilt), -Math.sin(tilt)],
      up = [Math.sin(tilt), Math.cos(tilt)],
      base = solid(m, out.mieum),
      from = base[0][3], // ㅁ의 왼쪽 위 모서리
      on = (u, v) => [from[0] + along[0] * u + up[0] * v, from[1] + along[1] * u + up[1] * v],
      slide = m.w / 2 - S.bar.w / 2 + rest.bar * part(k, ...SLIDE);
    out.bar = hang(S.bar, [-S.bar.w / 2, -S.bar.h / 2], on(slide, 0), tilt);
    const bar = solid(S.bar, out.bar),
      drop = [part(k, 0, 1.9), part(k, 0.5, 2.3)];
    ['left', 'right'].forEach((id, i) => {
      const s = S[id],
        foot = [s.w / 2 - s.s, -s.h / 2],
        u = slide + S.bar.w / 2 + s.x + foot[0] + rest.feet[i] * (early ? part(k, 0, 2.6) : part(k, ...FEET)),
        at = on(u, S.bar.h + s.up * (1 - drop[i]) + 2e-3),
        make = a => solid(s, hang(s, foot, at, tilt - a));
      lean[i] = touch(make, lean[i], part(k, ...LEAN[i]) * 1.25, i ? [solid(S.left, out.left), bar] : [bar, base]);
      out[id] = { ...hang(s, foot, at, tilt - lean[i]), peg: s.up * (1 - drop[i]) };
    });
    return out;
  };
  return Array.from({ length: 129 }, (_, i) => pose(i / 128));
}
const tables = {};
// 획마다 얼마나 움직였는가: { x, y, tilt }. k는 0(일꾼이 막 내려놓았다)에서 1(다 내려앉았다)
export function slump(kind, k) {
  const table = (tables[kind] ??= settle(LAYOUTS[kind])),
    at = clamp(k, 0, 1) * (table.length - 1),
    i = Math.min(table.length - 2, Math.floor(at)),
    f = at - i;
  return Object.fromEntries(
    Object.entries(table[i]).map(([id, a]) => {
      const b = table[i + 1][id];
      return [id, Object.fromEntries(Object.keys(a).map(key => [key, a[key] + (b[key] - a[key]) * f]))];
    }),
  );
}
