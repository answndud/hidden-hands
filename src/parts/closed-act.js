// 꺼진 단추. 담당자가 밥을 먹고 있다. 누르면 팻말을 가리킨다.
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export function createAct({ x = 0 } = {}) {
  const sit = { ...STAND, y: 0.3, turn: 0.25, wide: 0.12, ahead: 0.2, nod: 0.3 };
  const eat = (k, t) => {
    const bite = Math.max(0, Math.sin(t * 2.6)); // 밥그릇은 왼손, 숟가락은 오른손
    return {
      ...sit,
      nod: 0.45 - bite * 0.2,
      lean: 0.12,
      lx: -0.05,
      ly: -0.12,
      lz: 0.2,
      rx: -0.03,
      ry: -0.09 + bite * 0.2,
      rz: 0.2 - bite * 0.03,
    };
  };
  const act = createCrew(
    [
      {
        home: { x, z: 0.62 },
        idle: eat,
        tense: { ...sit, look: 2.4, nod: 0, shrug: 0.05, lx: -0.05, ly: -0.12, lz: 0.2, rx: -0.03, ry: 0.06, rz: 0.17 }, // 숟가락을 문 채 멈춘다
        exhale: (k, t) => (act.pose(k, { ...eat(k, 0), nod: 0.6, roll: Math.sin(t * 14) * 0.08 }), t > 0.7),
        slack: (k, t) => ({
          ...sit,
          lean: -0.3,
          nod: -0.5 + Math.sin(t * 2) * 0.05,
          ...hands(-0.02, -0.18 + Math.sin(t * 3) * 0.02, 0.12),
        }), // 배를 두드린다
        work: (k, s) => eat(k, s * 6),
      },
    ],
    {
      on: name => name === 'press' && act.busy('point'),
      play: {
        point(k, t) {
          act.tap = Math.max(0, Math.sin(t * 18));
          act.pose(k, {
            ...sit,
            turn: 0.9,
            look: 0.9,
            nod: -0.05,
            lx: -0.05,
            ly: -0.12,
            lz: 0.2,
            rx: 0.02,
            ry: 0.12 + act.tap * 0.05,
            rz: 0.2 + act.tap * 0.08,
          });
          if (t > 1.1) {
            act.tap = 0;
            act.done(k);
          }
        },
      },
    },
  );
  act.tap = 0;
  return act;
}
