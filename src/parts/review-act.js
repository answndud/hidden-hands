// 고객 후기. 고객은 모두 가발을 쓴 직원이다. 창틀 앞에서 갈아 쓰고 얼른 자세를 잡는다.
import { hands, STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export function createAct({ x = 0, up = 0, count = 3 } = {}) {
  let next = 0;
  const actor = { x, z: 0.6, up },
    helper = { x: x - 1.25, z: 0.85 };
  // 손님마다 폼이 다르다
  const POSES = [
    { ...hands(0.02, -0.05, 0.16), nod: -0.1, roll: 0.06 },
    { ...hands(0.09, -0.16, -0.02), nod: -0.2, lean: -0.08 },
    { ...hands(-0.02, 0.06, 0.12), nod: 0.1, roll: -0.08 },
  ];
  const model = (k, more) => ({ ...STAND, turn: Math.PI, y: 0.4, ...POSES[act.shown % 3], ...more });
  const act = createCrew(
    [
      {
        home: actor,
        idle: (k, t) => model(k, { roll: POSES[act.shown % 3].roll ?? Math.sin(t) * 0.03 }),
        tense: (k, t) => model(k, { shrug: 0.08, y: 0.41, roll: tremble(t, 0.015) }), // 사진이니까 꼼짝하지 않는다
        slack: (k, t) => ({ ...STAND, turn: 0.4, nod: 0.3, y: 0.38, ...hands(0.06, 0.14 + Math.sin(t * 8) * 0.03, 0.08) }), // 가발을 빗는다
        work: (k, s) => model(k, { roll: Math.sin(s * 10) * 0.15 }),
      },
      {
        home: helper,
        idle: (k, t) => ({
          ...STAND,
          turn: 1.1,
          y: 0.38,
          nod: 0.15,
          lean: 0.05,
          ...hands(-0.03, -0.12, 0.2),
          roll: Math.sin(t * 0.8) * 0.05,
        }), // 다음 가발을 들고 대기한다
        slack: (k, t) => ({ ...STAND, turn: 0.2, nod: -0.2, y: 0.38, ...hands(-0.02, 0.1, 0.14), roll: Math.sin(t * 3) * 0.12 }), // 수염을 제 얼굴에 대 본다
        work: (k, s) => ({ ...STAND, turn: 1.4, lean: 0.4, y: 0.33, wide: 0.14, ...hands(0.05, -0.1 + Math.sin(s * 19) * 0.12, 0.24) }),
      },
    ],
    {
      on(name, value) {
        if (name !== 'turn') return;
        next = ((value % count) + count) % count;
        act.busy('change');
      },
      tick(a) {
        if (a.state !== 'change' || a.scene) ((a.shown = next), (a.off = 0));
      },
      play: {
        change(k, t, dt) {
          const swap = 0.42;
          act.walk(k, k.home, dt);
          if (k.i) {
            act.pose(
              k,
              t < swap
                ? { ...STAND, y: 0.42, turn: 1.4, lean: 0.2, ...hands(-0.02, 0.2, 0.26) }
                : { ...STAND, y: 0.31, turn: 0.6, lean: 0.7, nod: 0.6, ...hands(0.02, -0.2, 0.2) },
            );
            if (t > 1.1) act.done(k);
            return;
          }
          // 창틀 아래로 쏙 숨어 바꿔 쓰고 튀어 오른다
          act.off = t < swap ? 1 : 0;
          if (t < swap)
            act.pose(k, { ...STAND, y: 0.17, lean: 0.35, turn: Math.PI - 0.5, nod: 0.3, wide: 0.15, ...hands(0.02, 0.17, 0.05) });
          else {
            if (t - dt < swap) {
              act.shown = next;
              act.sounds.push('oop');
              k.body.vh = 0.7;
            }
            act.pose(k, model(k, { shrug: 0.05 }));
          }
          if (t > 0.95) act.done(k);
        },
      },
    },
  );
  Object.assign(act, { shown: 0, off: 0 });
  return act;
}
