// 소리 켜고 끄기. 나팔 앞에서 손잡이를 돌리다가, 끄면 방석으로 나팔을 틀어막는다.
import { clamp } from '../util.js';
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const HORN = { x: 0.3, y: 0.72, z: 0.62 };

export function createAct({ on = true } = {}) {
  const home = { x: -0.34, z: 0.68 };
  const crank = (w, t, fast = 5) => {
    w.body.hold = [
      [HORN.x - 0.34, 0.42, HORN.z + 0.05],
      [HORN.x - 0.34 + Math.cos(t * fast) * 0.09, 0.42 + Math.sin(t * fast) * 0.09, HORN.z + 0.12],
    ];
    return { ...STAND, y: 0.36, turn: Math.PI / 2, lean: 0.25, nod: 0.2, grip: 1, wide: 0.13 };
  };
  const stuff = (w, t) => {
    w.body.hold = [0.12, -0.12].map(d => [HORN.x - 0.12, HORN.y + d, HORN.z + 0.12]);
    return { ...STAND, y: 0.35, turn: Math.PI / 2, lean: 0.42, grip: 1, wide: 0.12, ahead: -0.16, nod: 0.1 + Math.sin(t * 2) * 0.05 };
  };
  const idle = (w, t) => (act.open ? crank(w, t) : stuff(w, t));
  const act = createCrew(
    [
      {
        home,
        idle,
        tense: (w, t) => ({ ...idle(w, t * 0.2), look: 1.2, shrug: 0.12 }),
        exhale: (w, t) => (act.pose(w, idle(w, act.clock)), w.body.set({ nod: 0.8, shrug: -0.05 }), t > 1.2),
        slack: (w, t) => ({
          ...STAND,
          turn: 0.3,
          roll: Math.sin(t * 7) * 0.2,
          y: 0.38 + Math.abs(Math.cos(t * 7)) * 0.03,
          ...hands(0.12, 0.02 + Math.sin(t * 7) * 0.1, 0.12),
        }), // 음악에 맞춰 몸을 흔든다
        work: (w, s) => idle(w, s * 3),
      },
    ],
    {
      on(name, value) {
        if (name !== 'sound') return;
        act.open = value;
        act.busy('switch');
      },
      tick: (a, dt) => (a.plug = clamp(a.plug + (a.open ? -dt : dt) * 5, 0, 1)),
      play: {
        switch(w, t, dt) {
          act.walk(w, { x: home.x + (act.open ? 0 : 0.14), z: home.z }, dt, 14, 5);
          act.pose(w, idle(w, t * 2));
          if (t < 0.02) w.body.vh = 1.2;
          if (t > 0.6) act.done(w);
        },
      },
    },
  );
  act.open = on;
  act.plug = on ? 0 : 1;
  return act;
}
