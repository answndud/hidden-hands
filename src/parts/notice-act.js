// 쿠키. 허용하면 허겁지겁 먹고, 거부하면 도로 넣는 척하다가 몰래 먹는다.
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const JAR = { x: 0.42, z: 0.7 };

export function createAct({ x = 0 } = {}) {
  const home = { x, z: 0.72 };
  const near = { ...STAND, y: 0.37, turn: 0.35, nod: 0.25 };
  const munch = (k, t, fast) => ({
    ...near,
    nod: 0.1 + Math.sin(t * fast) * 0.09,
    lx: -0.05,
    ly: 0.05,
    lz: 0.16,
    rx: -0.03,
    ry: 0.06 + Math.sin(t * fast) * 0.02,
    rz: 0.16,
  });
  const act = createCrew(
    [
      {
        home,
        idle: (k, t) => ({ ...near, turn: 0.9, nod: 0.5, lean: 0.12, ...hands(0.02, -0.16 + Math.sin(t * 1.4) * 0.02, 0.17) }), // 단지를 들여다본다
        tense: { ...near, turn: -0.4, look: -0.9, shrug: 0.11, y: 0.34, ...hands(0.04, -0.24, -0.13) }, // 뒤로 감춘다
        slack: (k, t) => munch(k, t, 13),
        work: (k, s) => ({
          ...STAND,
          y: 0.35,
          turn: Math.PI / 2,
          lean: 0.3,
          nod: 0.4,
          ...hands(0.04 + Math.sin(s * 20) * 0.08, -0.02, 0.24),
        }), // 단지를 닦는다
      },
    ],
    {
      on(name, value) {
        if (name === 'cookie') act.busy(value ? 'feast' : 'sulk');
      },
      play: {
        feast(k, t) {
          act.pose(k, t < 0.25 ? { ...near, turn: 1.3, lean: 0.5, nod: 0.6, ...hands(0, 0, 0.26) } : munch(k, t, 26));
          act.bite = t < 0.25 ? 0 : (t * 2.2) % 1;
          act.crumbs = t > 0.25 ? t - 0.25 : 0;
          act.crunch -= 1;
          if (t > 0.25 && act.crunch < 0) {
            act.crunch = 24;
            act.sounds.push('scratch');
          }
          if (t > 2.4) (act.reset(), act.done(k));
        },
        sulk(k, t) {
          if (t < 0.8) act.pose(k, { ...near, turn: 1.3, lean: 0.3, nod: 0.9, shrug: -0.06, ...hands(0.01, -0.03, 0.25) });
          else if (t < 1.7)
            act.pose(k, { ...near, turn: 0.2, nod: 0, look: Math.sin((t - 0.8) * 7) * 1.1, shrug: 0.08, ...hands(0.04, -0.2, 0.12) }); // 좌우를 살핀다
          else {
            act.pose(k, munch(k, t, 22));
            k.body.set({ turn: -0.8, lean: 0.2, shrug: 0.1 });
            act.bite = (t * 2) % 1;
            act.crumbs = t - 1.7;
          }
          if (t > 2.9) (act.reset(), act.done(k));
        },
      },
    },
  );
  act.reset = () => Object.assign(act, { bite: 0, crumbs: 0, crunch: 0 });
  act.reset();
  return act;
}
