// 메뉴의 밑줄을 들고 뛰는 일꾼.
import { STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const HIGH = 0.9;

export function createAct({ x = 0, w = 1 } = {}) {
  let want = x;
  const carry = (worker, more) => {
    const { body } = worker,
      apart = Math.min(0.24, w / 2);
    body.carry = true;
    body.hold = [1, -1].map(s => [body.x + s * apart * (Math.cos(body.now.turn) < 0 ? -1 : 1), HIGH + body.hop, body.z - 0.02]);
    return { ...STAND, grip: 1, wide: 0.11, ...more };
  };
  const home = { x, z: 0.5 };
  const act = createCrew(
    [
      {
        home,
        idle: (k, t) => carry(k, { nod: 0.1, roll: Math.sin(t * 1.1) * 0.08 }),
        tense: (k, t) => carry(k, { y: 0.34, look: 2.4, roll: tremble(t, 0.02) }),
        exhale: (k, t) => (act.pose(k, () => carry(k, { y: 0.36, nod: 0.7, lean: 0.12 })), t > 1.3),
        slack: (k, t) => carry(k, { y: 0.34 + Math.sin(t * 5) * 0.07, nod: -0.3 }), // 밑줄로 역기를 든다
        roams: true,
        work: (k, s, dt) => {
          const way = Math.sin(s * 3.4) > 0 ? 1 : -1;
          act.walk(k, { x: want + way * 0.9, z: home.z }, dt, 12, 3);
          return carry(k, { lean: 0.2, turn: (way * Math.PI) / 2, y: 0.36 });
        },
      },
    ],
    {
      on(name, value) {
        if (name !== 'at') return;
        want = home.x = value;
        act.busy('run');
      },
      play: {
        run(k, t, dt) {
          const { body } = k,
            far = act.walk(k, home, dt, 14, 7),
            way = Math.sign(want - body.x);
          body.stride = 0.07;
          act.pose(k, () => carry(k, far > 0.12 ? { lean: 0.3, y: 0.36, turn: way * 1.35 } : { y: 0.34, nod: 0.3 }));
          if (far < 0.05 && t > 0.35) act.done(k);
        },
      },
    },
  );
  return act;
}
