// 요금. 월간과 연간을 바꾸면 가격표를 떼어 내고 다른 것을 건다.
import { hands, STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export function createAct({ x = 0, y = 1, up = 0, value = '', late = 0 } = {}) {
  let next = value;
  const home = { x, z: 0.72, up };
  const reach = (k, more = {}) => {
    k.body.hold = [0.2, -0.2].map(d => [x + d, y - 0.1 + act.off * -0.35, 0.18 + act.off * 0.14]);
    return { ...STAND, y: 0.4, turn: Math.PI, grip: 1, nod: -0.3, wide: 0.12, ...more };
  };
  const act = createCrew(
    [
      {
        home,
        idle: (k, t) => ({
          ...STAND,
          y: 0.39,
          turn: late ? -0.4 : 0.4,
          nod: 0.1 + Math.sin(t * 0.9 + late * 9) * 0.1,
          ...hands(0.02, -0.22, -0.12),
        }),
        tense: (k, t) => reach(k, { y: 0.36, look: 2, roll: tremble(t, 0.02) }),
        slack: (k, t) => ({
          ...STAND,
          y: 0.39,
          turn: 0.3,
          nod: 0.5,
          ...hands(0.03, -0.06 + Math.sin(t * 9) * 0.02, 0.18),
          rx: 0.03 + Math.sin(t * 9) * 0.05,
        }), // 돈을 센다
        work: (k, s) => reach(k, { roll: Math.sin(s * 16) * 0.12 }),
      },
    ],
    {
      on(name, value) {
        if (name !== 'price') return;
        next = value;
        act.busy('swap');
      },
      tick(a, dt) {
        if (a.state === 'swap' && !a.scene) return;
        a.off += (0 - a.off) * Math.min(1, dt * 14);
        a.value = next;
      },
      play: {
        swap(k, t, dt) {
          const s = t - late;
          act.walk(k, home, dt);
          if (s < 0) return act.pose(k, reach(k, { y: 0.35 }));
          // 떼어서 내리고, 뒤집고, 다시 건다
          act.off = s < 0.25 ? s / 0.25 : s < 0.45 ? 1 : Math.max(0, 1 - (s - 0.45) / 0.2);
          act.pose(k, reach(k, s < 0.45 ? { lean: -0.2, nod: 0.2, y: 0.36 } : { lean: 0.15 }));
          if (s >= 0.35 && act.value !== next) act.value = next;
          if (s >= 0.65 && s - dt < 0.65) act.sounds.push('stamp');
          if (s > 0.95) act.done(k);
        },
      },
    },
  );
  Object.assign(act, { off: 0, value });
  return act;
}
