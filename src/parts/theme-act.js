// 다크 모드. 사다리를 올라가 전구를 돌려 뺀다. 전구를 만져야 앞면이 어두워진다.
import { clamp } from '../util.js';
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const LADDER = { x: 0.34, z: 0.52, slant: 0.05 },
  BULB_Z = 0.62,
  STEP = 0.85, // 올라서는 높이
  BULB = 1.95;
const CLIMB = 0.42;

export function createAct({ dark = false } = {}) {
  let want = dark;
  const home = { x: -0.3, z: 0.85 },
    rung = { x: LADDER.x, z: LADDER.z + 0.11 };
  const climb = (w, k) => {
    const { body } = w,
      beat = Math.sin(k * 16);
    body.up = k * STEP;
    body.hold = [1, -1].map(s => [
      LADDER.x - s * 0.17,
      0.62 + body.up + s * beat * 0.12,
      LADDER.z - (0.62 + body.up) * LADDER.slant + 0.03,
    ]);
    return { ...STAND, y: 0.38, turn: Math.PI, grip: 1, lean: 0.12, nod: -0.4, wide: 0.08 };
  };
  const act = createCrew(
    [
      {
        home,
        idle: { ...STAND, y: 0.38, turn: -0.35, nod: -0.2, cross: 1, lean: -0.05, ...hands(-0.05, -0.17, 0.15) },
        tense: { ...STAND, y: 0.33, turn: 2.2, shrug: 0.11, wide: 0.15, ...hands(0.06, -0.1, 0.2) },
        slack: (w, t) => ({ ...STAND, y: 0.38, turn: 0.4, nod: -0.55, roll: Math.sin(t * 3) * 0.1, ...hands(0.16, 0.05, 0.2) }), // 전구를 올려다보며 손 그림자를 만든다
        work: (w, s) => ({
          ...STAND,
          y: 0.34,
          turn: Math.PI - 0.8,
          lean: 0.3,
          wide: 0.14,
          ...hands(0.05 + Math.sin(s * 22) * 0.1, 0.02, 0.28),
        }), // 사다리를 문질러 닦는다
      },
    ],
    {
      on(name, value) {
        if (name !== 'dark') return;
        want = value;
        if (!['walk', 'up', 'twist'].includes(act.workers[0].state)) act.busy('walk');
      },
      tick(a, dt) {
        const [w] = a.workers;
        if (!['up', 'twist', 'down'].includes(w.state)) w.body.up = Math.max(0, w.body.up - dt * 3);
      },
      play: {
        walk(w, t, dt) {
          w.body.stride = 0.09;
          act.pose(w, { ...STAND, y: 0.36, turn: Math.PI / 2 + 0.6, lean: 0.3 });
          if (act.walk(w, rung, dt, 16, 5) < 0.06 || t > 0.8) act.go(w, 'up');
        },
        up(w, t, dt) {
          act.walk(w, rung, dt);
          act.pose(w, () => climb(w, clamp(t / CLIMB, 0, 1)));
          if (t > CLIMB) act.go(w, 'twist');
        },
        twist(w, t, dt) {
          act.walk(w, rung, dt);
          act.pose(w, () => climb(w, 1));
          const a = Math.sin(t * 26) * 0.09;
          w.body.hold = [
            [LADDER.x + 0.07 + a, BULB - 0.2, BULB_Z],
            [LADDER.x - 0.07 + a, BULB - 0.22, BULB_Z],
          ];
          w.body.set({ nod: -0.8, lean: -0.05 });
          if (t > 0.26 && act.dark !== want) {
            act.dark = want;
            act.sounds.push('click');
          }
          if (t > 0.5) act.go(w, act.dark === want ? 'down' : 'twist');
        },
        down(w, t, dt) {
          act.walk(w, rung, dt);
          act.pose(w, () => climb(w, 1 - clamp(t / CLIMB, 0, 1)));
          if (t > CLIMB) {
            act.sounds.push('thud');
            act.done(w);
          }
        },
      },
    },
  );
  act.dark = dark;
  return act;
}
