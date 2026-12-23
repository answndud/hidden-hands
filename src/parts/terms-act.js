// 약관. 아무도 읽지 않아 두루마리 위에서 자던 사람이, 누가 읽기 시작하면 통나무 굴리듯 뛴다.
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const R = 0.4; // 두루마리의 반지름

export function createAct({ x = 0, at = 0 } = {}) {
  let want = at,
    v = 0;
  const home = { x, z: 0.75, up: R * 2 - 0.02 };
  // 옆으로 길게 누워 잔다. 몸은 두루마리를 따라 눕는다
  const nap = (k, t) => ({
    ...STAND,
    y: 0.13,
    turn: Math.PI / 2,
    lean: -1.42,
    nod: -0.9 + Math.sin(t * 1.5) * 0.04,
    shrug: Math.sin(t * 1.5) * 0.02,
    ahead: 0.32,
    wide: 0.05,
    ...hands(0.0, -0.16, 0.13 + Math.sin(t * 1.5) * 0.01),
  });
  const run = (k, more = {}) => {
    const way = Math.sign(v) || 1;
    return {
      ...STAND,
      y: 0.35,
      turn: way > 0 ? Math.PI : 0,
      lean: 0.12,
      wide: 0.07,
      ahead: Math.sin(act.roll * 9) * 0.05,
      ly: 0.02 + Math.sin(act.clock * 23) * 0.2,
      ry: 0.02 - Math.sin(act.clock * 23) * 0.2,
      lx: 0.22,
      rx: 0.22,
      lz: 0.02,
      rz: 0.02,
      roll: Math.sin(act.clock * 11) * 0.22,
      ...more,
    };
  };
  const act = createCrew(
    [
      {
        home,
        idle: nap,
        tense: (k, t) => ({ ...nap(k, t), y: 0.15, lean: -1.0, nod: -0.1, shrug: 0.08 }), // 고개만 든다
        exhale: (k, t) => (
          act.pose(k, { ...STAND, y: 0.2, turn: Math.PI / 2, lean: -0.2, ahead: 0.25, nod: 0.6, ...hands(0.1, 0.18, 0.02) }),
          t > 1.1
        ), // 하품하고 도로 눕는다
        slack: nap,
        work: (k, s) => ({ ...STAND, y: 0.3, turn: 0.3, lean: 0.5, nod: 0.8, wide: 0.12, ...hands(0.04, -0.12, 0.2) }), // 약관을 열심히 읽는다
      },
    ],
    {
      on(name, value) {
        if (name !== 'scroll') return;
        want = value;
        act.quiet = 0;
        if (act.state !== 'run' || act.scene) {
          act.busy('run');
          act.workers[0].body.vh = 1.5;
        }
      },
      tick(a, dt) {
        const before = a.roll;
        a.roll += (want - a.roll) * Math.min(1, dt * 9);
        v += ((a.roll - before) / dt - v) * Math.min(1, dt * 10);
        a.quiet += dt;
      },
      play: {
        run(k, t, dt) {
          k.body.stride = 0.06;
          act.pose(k, run(k));
          k.body.feet.forEach((f, i) => (f.y = Math.abs(Math.sin(act.clock * 24 + i * 1.57)) * 0.09));
          act.walk(k, { x: x + Math.sin(act.clock * 2.4) * 0.35, z: home.z }, dt);
          if (act.quiet > 0.6 && t > 0.8) act.done(k);
        },
      },
    },
  );
  Object.assign(act, { roll: at, quiet: 9 });
  return act;
}
