// 월간과 연간. 시소의 양 끝에 한 명씩. 올라가 있던 쪽이 뛰어내려 앞면의 단추를 넘긴다.
import { clamp } from '../util.js';
import { hands, STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const ARM = 1.05,
  PIVOT = 0.36;

export function createAct({ on = false } = {}) {
  let want = on ? 1 : -1,
    speed = 0;
  // 판의 기울기에서 두 자리의 높이가 나온다. side 1이 +x(앞면의 왼쪽)
  const level = side => PIVOT + 0.05 + Math.sin(act.tilt) * ARM * side;
  const seat = side => ({
    home: { x: side * ARM * 0.88, z: 0.62 },
    idle: (k, t) => ({
      ...STAND,
      y: 0.37,
      turn: -side * 1.1,
      nod: 0.05,
      wide: 0.13,
      ...hands(0.13, -0.2 + Math.sin(t * 2 + side) * 0.02, 0.05),
    }),
    tense: (k, t) => ({
      ...STAND,
      y: 0.29,
      turn: -side * 1.2,
      shrug: 0.12,
      wide: 0.17,
      roll: tremble(t, 0.03),
      ...hands(0.24, -0.03, 0.05),
    }),
    // 쿵덕쿵덕 시소를 탄다
    slack: (k, t) => ({
      ...STAND,
      y: 0.31 + Math.sin(t * 6) * side * 0.07,
      turn: -side * 1.3,
      nod: -0.25,
      ...hands(0.2, 0.05 + Math.sin(t * 6) * side * 0.12, 0.05),
    }),
    work: (k, s) => ({
      ...STAND,
      y: 0.31,
      turn: -side * 1.3,
      lean: 0.3 + Math.sin(s * 14) * 0.1,
      wide: 0.17,
      ...hands(0.2, Math.sin(s * 14 + side) * 0.15, 0.1),
    }),
  });
  const act = createCrew([seat(1), seat(-1)], {
    on(name, value) {
      if (name !== 'flip') return;
      want = value ? 1 : -1;
      act.busy('hop');
    },
    tick(a, dt) {
      let to = -want * 0.24;
      const { scene } = a;
      if ((scene?.first && scene.t < 1.3) || (scene?.lazy && !(scene.seen < scene.t))) to += Math.sin(scene.t * 6) * 0.14;
      if (a.state === 'hop' && a.workers[0].t < 0.2) to = a.tilt; // 뛰어올랐다가 떨어질 때 기운다
      speed += ((to - a.tilt) * 330 - speed * 15) * dt;
      a.tilt += speed * dt;
      a.at = clamp(0.5 - a.tilt / 0.48, 0, 1);
      a.workers.forEach((k, i) => (k.body.up = level(i ? -1 : 1)));
    },
    play: {
      hop(k, t, dt) {
        const side = k.i ? -1 : 1,
          heavy = side === want; // 이제 내려갈 쪽
        act.walk(k, k.home, dt);
        if (heavy) {
          if (t - dt <= 0) k.body.vh = 1.9;
          act.pose(k, { ...STAND, y: t < 0.2 ? 0.42 : 0.25, turn: -side * 1.1, wide: 0.15, ...hands(0.24, t < 0.2 ? 0.2 : -0.1, 0.05) });
          if (t >= 0.21 && t - dt < 0.21) act.sounds.push('thud');
        } else {
          // 갑자기 떠오른다
          if (t >= 0.3 && t - dt < 0.3) k.body.vh = 1.8;
          act.pose(k, {
            ...STAND,
            y: 0.33,
            turn: -side * 1.1,
            nod: -0.4,
            wide: 0.16,
            roll: Math.sin(t * 16) * 0.2 * Math.exp(-t * 2),
            ...hands(0.27, 0.12 + Math.sin(t * 22) * 0.1, 0.02),
          });
        }
        if (t > 1) act.done(k);
      },
    },
  });
  Object.assign(act, { tilt: -want * 0.24, at: on ? 1 : 0 });
  return act;
}
