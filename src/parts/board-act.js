// 게시판. 귀퉁이가 자꾸 들리는 포스터를 풀칠해 붙인다.
import { hands, STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export function createAct({ x = 0, y = 1, w = 1.5 } = {}) {
  let speed = 0;
  const home = { x: x - w / 2 + 0.1, z: 0.62 };
  const press = (k, more = {}) => {
    k.body.hold = [
      [home.x + 0.1, Math.min(y, 0.86), 0.16 + act.peel * 0.3],
      [home.x - 0.12, Math.min(y, 0.86) - 0.12, 0.16 + act.peel * 0.3],
    ];
    return { ...STAND, y: 0.39, turn: Math.PI, lean: 0.12, grip: 1, wide: 0.13, nod: -0.2, ...more };
  };
  const act = createCrew(
    [
      {
        home,
        idle: (k, t) => ({ ...STAND, y: 0.38, turn: 2.2, nod: -0.25, roll: Math.sin(t * 0.8) * 0.08, ...hands(0.09, -0.16, -0.03) }), // 허리에 손을 얹고 제 솜씨를 본다
        tense: (k, t) => press(k, { look: 2, roll: tremble(t, 0.02) }),
        slack: (k, t) => ({
          ...STAND,
          y: 0.38,
          turn: Math.PI - 0.4,
          nod: -0.1,
          ...hands(0.05, -0.2, -0.1),
          rx: 0.04 + Math.sin(t * 8) * 0.04,
          ry: 0.02 + Math.cos(t * 8) * 0.04,
          rz: 0.24,
        }), // 포스터에 낙서한다
        work: (k, s) => press(k, { lean: 0.2 + Math.sin(s * 17) * 0.1 }),
      },
    ],
    {
      on: name => name === 'open' && act.busy('slap'),
      tick(a, dt) {
        const to = a.state === 'slap' ? (a.workers[0].t < 0.25 ? 1 : 0) : a.near || a.scene ? 0.05 : 0.45 + Math.sin(a.clock * 1.4) * 0.12;
        speed += ((to - a.peel) * 160 - speed * 13) * dt;
        a.peel += speed * dt;
      },
      play: {
        slap(k, t, dt) {
          act.walk(k, home, dt);
          act.pose(k, t < 0.25 ? press(k, { lean: -0.3, y: 0.4 }) : press(k, { lean: 0.4, y: 0.35 }));
          if (t >= 0.25 && t - dt < 0.25) act.sounds.push('stamp');
          if (t > 0.9) act.done(k);
        },
      },
    },
  );
  act.peel = 0.4;
  return act;
}
