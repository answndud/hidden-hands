// 실시간 동기화. 쌍둥이가 양쪽에서 같은 그림을 그린다. 둘째는 첫째 것을 훔쳐본다.
import { clamp } from '../util.js';
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

// 모양마다 한붓그리기. k(0~1)의 자리를 -1~1로 돌려준다
const line = points => k => {
  const n = points.length - 1,
    i = Math.min(n - 1, Math.floor(k * n)),
    f = k * n - i;
  return points[i].map((v, a) => v + (points[i + 1][a] - v) * f);
};
export const SHAPES = [
  k => [Math.sin(k * Math.PI * 2) * 0.8, Math.cos(k * Math.PI * 2) * 0.8],
  line([[-0.75, 0.75], [0.75, 0.75], [0.75, -0.75], [-0.75, -0.75], [-0.75, 0.75]]), // prettier-ignore
  line([[0, 0.85], [0.85, -0.7], [-0.85, -0.7], [0, 0.85]]), // prettier-ignore
];
// 둘째의 그림은 조금 삐뚤다
export const point = (shape, k, who) => {
  const [x, y] = SHAPES[shape](k);
  return who ? [x * 0.93 + Math.sin(k * 23) * 0.035, y * 0.95 + Math.sin(k * 17 + 1) * 0.04] : [x, y];
};
const LONG = 0.75;

export function createAct({ shape = 0, xs = [0.9, -0.9], y = 0.75, r = 0.42, up = 0 } = {}) {
  const homes = xs.map((x, i) => ({ x: x + (i ? -1 : 1) * 0.12, z: 0.68, up }));
  const brush = (w, k, more = {}) => {
    const [px, py] = point(act.shape, clamp(k, 0, 1), w.i),
      at = [xs[w.i] - px * r, y + py * r, 0.2]; // 뒤에서 보므로 좌우가 바뀐다
    w.body.hold = [[w.body.x + 0.24, up + 0.4, 0.62], at];
    return { ...STAND, y: 0.38, turn: Math.PI, grip: 1, lean: 0.12, nod: -0.1, wide: 0.12, ...more };
  };
  const spec = i => ({
    home: homes[i],
    idle: { ...STAND, turn: i ? 0.5 : -0.5, nod: 0.15, ...hands(0.03, -0.2, 0.13) },
    tense: { ...STAND, y: 0.33, turn: Math.PI, shrug: 0.12, wide: 0.15, ...hands(0.08, 0.02, 0.22) },
    // 쎄쎄쎄
    slack: (w, t) => ({ ...STAND, turn: i ? 1.35 : -1.35, ...hands(0.03, 0.02 + Math.sin(t * 9) * 0.12, 0.24 + Math.cos(t * 18) * 0.05) }),
    work: (w, s) => brush(w, (s * 1.3) % 1),
  });
  const act = createCrew([spec(0), spec(1)], {
    on(name, value) {
      if (name !== 'shape') return;
      act.shape = value;
      act.drawn = [0, 0];
      act.busy('draw');
    },
    play: {
      draw(w, t, dt) {
        const late = w.i * 0.32,
          k = (t - late) / LONG;
        act.walk(w, w.home, dt, 12, 4);
        act.drawn[w.i] = Math.max(act.drawn[w.i], clamp(k, 0, 1));
        // 둘째는 그리다 말고 자꾸 옆을 본다
        act.pose(w, brush(w, k, w.i && Math.sin(t * 9) > 0.1 ? { look: -1.3 } : {}));
        if (k > 1.15) {
          if (w.i) act.sounds.push('stamp');
          act.done(w);
        }
      },
    },
  });
  Object.assign(act, { shape, drawn: [1, 1] });
  return act;
}
