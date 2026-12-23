// 자동 저장. 필경사가 공책에 받아 적는다. 다 적어야 "저장됨"이 된다.
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const DESK = { x: 0, y: 0.42, z: 1.05 };
const SPEED = 15; // 1초에 받아 적는 글자

export function createAct({ x = 0, length = 0 } = {}) {
  const home = { x: x - 0.12, z: DESK.z - 0.42 };
  const write = (w, t, fast, more = {}) => {
    const line = (t * fast * 0.12) % 1;
    w.body.hold = [
      [x + 0.24, DESK.y + 0.09, DESK.z - 0.02],
      [x + 0.16 - line * 0.34 + Math.sin(t * fast * 2.4) * 0.02, DESK.y + 0.13 + Math.abs(Math.sin(t * fast * 2.4)) * 0.02, DESK.z + 0.02],
    ];
    return { ...STAND, y: 0.35, lean: 0.42, nod: 0.75, grip: 1, wide: 0.12, ...more };
  };
  const act = createCrew(
    [
      {
        home,
        idle: (w, t) => write(w, 0, 0, { nod: 0.4, lean: 0.3, roll: Math.sin(t) * 0.05 }),
        tense: w => write(w, 0, 0, { nod: -0.2, look: 2.6, lean: 0.2, y: 0.32 }),
        exhale: (w, t) => {
          // 저린 손을 턴다
          act.pose(w, {
            ...STAND,
            y: 0.38,
            nod: 0.5,
            ...hands(0.05, -0.28, 0.08),
            rx: 0.18 + Math.sin(t * 32) * 0.06,
            ry: -0.05,
            rz: 0.12,
          });
          return t > 1.3;
        },
        slack: (w, t) => ({
          ...STAND,
          y: 0.33,
          lean: 0.75,
          nod: 0.9 + Math.sin(t * 2) * 0.06,
          roll: 0.15,
          wide: 0.12,
          ...hands(-0.03, -0.08, 0.2),
        }), // 책상에 엎드려 잔다
        work: (w, s) => write(w, s, 16),
      },
    ],
    {
      on(name, value) {
        if (name !== 'value') return;
        act.left = Math.min(80, act.left + Math.max(1, Math.abs(value - act.length)));
        act.length = value;
        if (act.workers[0].state !== 'write' || act.scene) act.busy('write');
      },
      play: {
        write(w, t, dt) {
          const hurry = act.left > 12 ? 2 : 1;
          act.left = Math.max(0, act.left - SPEED * hurry * dt);
          act.pose(w, write(w, act.clock, 9 * hurry, { shrug: hurry > 1 ? 0.08 : 0.02 }));
          act.scratch = (act.scratch ?? 0) - dt;
          if (act.scratch < 0) {
            act.sounds.push('scratch');
            act.scratch = 0.16;
          }
          if (!act.left && t > 0.45) {
            act.sounds.push('stamp');
            act.done(w);
          }
        },
      },
    },
  );
  Object.assign(act, { left: 0, length });
  return act;
}
