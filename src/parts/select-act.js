// 고르기. 긴 두루마리를 끌어내려 고른 줄을 창에 맞추고, 도로 말리지 않게 발로 누른다.
import { hands, STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export function createAct({ at = 0, y = 1.3 } = {}) {
  let want = at,
    speed = 0;
  const home = { x: 0, z: 0.62 };
  const foot = (k, more = {}) => ({
    ...STAND,
    y: 0.38,
    turn: 0.15,
    ahead: 0.05,
    wide: 0.12,
    nod: 0.2,
    ...hands(0.03, -0.18, -0.12),
    ...more,
  });
  const tug = (k, t, more = {}) => {
    const pull = (t * 3.4) % 1;
    k.body.hold = [0.17, -0.17].map(d => [d, Math.min(y - 0.2, 0.98) - pull * 0.42, 0.3]);
    return { ...STAND, y: 0.4 - pull * 0.09, turn: Math.PI, lean: 0.1 - pull * 0.35, nod: -0.4 + pull * 0.4, grip: 1, wide: 0.14, ...more };
  };
  const act = createCrew(
    [
      {
        home,
        idle: (k, t) => foot(k, { roll: Math.sin(t * 0.7) * 0.06 }),
        tense: (k, t) => foot(k, { y: 0.32, turn: 1.9, shrug: 0.12, roll: tremble(t, 0.02) }),
        slack: (k, t) => ({
          ...STAND,
          y: 0.2,
          lean: -0.1,
          turn: 0.2,
          nod: 0.5,
          ahead: 0.3,
          wide: 0.08,
          ...hands(-0.02, -0.04 + Math.sin(t * 2) * 0.02, 0.22),
        }), // 두루마리를 깔고 앉아 신문처럼 읽는다
        work: (k, s) => tug(k, s * 1.3),
      },
    ],
    {
      on(name, value) {
        if (name !== 'pick') return;
        want = value;
        act.busy('pull');
      },
      tick(a, dt) {
        speed += ((want - a.at) * 90 - speed * 11) * dt;
        a.at += speed * dt;
      },
      play: {
        pull(k, t, dt) {
          act.walk(k, { x: 0, z: 0.55 }, dt);
          if (t < 0.65) act.pose(k, tug(k, t));
          else {
            // 도로 말려 올라가는 것을 두 발로 밟는다
            if (t - dt < 0.65) {
              k.body.vh = 1.5;
              act.sounds.push('thud');
            }
            act.pose(k, foot(k, { y: 0.31, ...hands(0.2, -0.05, 0.02) }));
          }
          if (t > 1.05) act.done(k);
        },
      },
    },
  );
  act.at = at;
  return act;
}
