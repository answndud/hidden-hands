// 슬라이더. 하나는 손잡이에 매달려 있고, 하나는 바닥에서 밧줄을 당긴다.
import { clamp } from '../util.js';
import { hands, STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const HANG = 0.42; // 매달린 발의 높이

export function createAct({ w = 6, x = 0, y = 1.4 } = {}) {
  let want = x,
    pull = 0; // 밧줄을 당기는 세기
  const rider = { x, z: 0.42, up: HANG },
    puller = { x: -w / 2 + 0.35, z: 0.85 };
  const hang = (k, more = {}) => {
    k.body.hold = [0.1, -0.1].map(d => [act.x + d, y - 0.16, 0.3]);
    return { ...STAND, y: 0.4, turn: Math.PI, grip: 1, nod: -0.35, wide: 0.05, roll: clamp(act.v * 0.09, -0.7, 0.7), ...more };
  };
  const rope = (k, t, more = {}) => {
    const a = Math.sin(t);
    k.body.hold = [
      [puller.x - 0.02, 0.72 + a * 0.13, 0.58],
      [puller.x + 0.02, 0.56 - a * 0.13, 0.58],
    ];
    return { ...STAND, y: 0.36, turn: Math.PI, grip: 1, wide: 0.13, ...more };
  };
  const act = createCrew(
    [
      {
        home: rider,
        idle: (k, t) => hang(k, { roll: Math.sin(t * 1.7) * 0.07 }),
        tense: (k, t) => hang(k, { y: 0.45, look: 2.2, wide: 0.02, roll: tremble(t, 0.03) }),
        exhale: (k, t) => (act.pose(k, hang(k, { y: 0.37, nod: 0.75, roll: Math.sin(t * 5) * 0.12 * Math.exp(-t) })), t > 1.4),
        slack: (k, t) => hang(k, { y: 0.42 + Math.sin(t * 4.5) * 0.05, nod: -0.5, look: Math.sin(t * 1.5) * 0.4 }), // 턱걸이를 한다
        work: (k, s) => hang(k, { roll: Math.sin(s * 13) * 0.35, wide: 0.12 }),
        roams: true,
      },
      {
        home: puller,
        idle: (k, t) => rope(k, 0, { turn: Math.PI - 0.5, nod: 0.3, roll: Math.sin(t) * 0.05 }),
        tense: (k, t) => rope(k, 0, { y: 0.31, look: 1.6, lean: -0.15, roll: tremble(t, 0.02) }),
        slack: (k, t) => ({
          ...STAND,
          y: 0.36,
          turn: 0.4,
          lean: -0.15,
          nod: 0.45,
          cross: 1,
          ...hands(0.02, -0.12 + Math.sin(t * 7) * 0.05, 0.18),
        }), // 밧줄로 실뜨기를 한다
        work: (k, s) => rope(k, s * 20, { lean: -0.25 }),
      },
    ],
    {
      on(name, value) {
        if (name !== 'at') return;
        pull = Math.min(1, pull + Math.abs(value - want) * 1.5 + 0.25);
        want = value;
        act.quiet = 0;
        act.workers.forEach(k => k.state === 'drag' || act.busy('drag', k));
        act.scene = null;
      },
      tick(a, dt) {
        // 손잡이는 앞면을 바로 따라간다. 매달린 몸만 늦게 출렁인다
        const before = a.x;
        a.x += (want - a.x) * Math.min(1, dt * 26);
        a.v += ((a.x - before) / dt - a.v) * Math.min(1, dt * 12);
        a.quiet += dt;
        a.turned += (a.x - before) * 7;
        pull = Math.max(0, pull - dt * 0.9);
        const { body } = a.workers[0];
        rider.x = a.x;
        body.vx = 0;
        const dx = a.x - body.x;
        body.x = a.x;
        for (const f of body.feet) ((f.x += dx * 0.55), f.from && (f.from[0] += dx * 0.55));
        a.creak -= Math.abs(a.x - before);
        if (a.creak < 0) {
          a.creak = 0.7;
          a.sounds.push('creak');
        }
      },
      play: {
        drag(k) {
          if (k.i) act.pose(k, rope(k, act.clock * 22, { lean: -0.3 - pull * 0.25, y: 0.33, roll: clamp(-act.v * 0.05, -0.3, 0.3) }));
          else act.pose(k, hang(k, { y: 0.42, wide: 0.12, look: Math.sign(act.v) * -0.4 }));
          if (act.quiet > 0.45) act.done(k);
        },
      },
    },
  );
  Object.assign(act, { x, v: 0, quiet: 9, turned: 0, creak: 0.7 });
  return act;
}
