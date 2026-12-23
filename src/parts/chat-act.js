// AI 상담원. 헤드셋을 쓴 타자수가 정해진 답을 한 글자씩 친다.
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const DESK = 0.4;
const FAST = 17; // 1초에 치는 글자

export function createAct({ x = 0 } = {}) {
  let left = [], // 쳐야 할 답의 길이
    typed = 0;
  const seat = { x, z: 0.5 },
    clerk = { x: x - 1.25, z: 0.75 };
  const keys = (k, t, fast, more = {}) => {
    const a = Math.sin(t * fast);
    k.body.hold = [
      [x + 0.1 + Math.sin(t * fast * 0.37) * 0.05, DESK + 0.17 + Math.max(0, a) * 0.07, 0.93],
      [x - 0.1 + Math.cos(t * fast * 0.31) * 0.05, DESK + 0.17 + Math.max(0, -a) * 0.07, 0.93],
    ];
    return { ...STAND, y: 0.32, lean: 0.24, nod: 0.45, grip: 1, wide: 0.1, ahead: 0.12, ...more };
  };
  const act = createCrew(
    [
      {
        home: seat,
        idle: (k, t) => ({
          ...STAND,
          y: 0.31,
          lean: 0.5,
          nod: 0.55 + Math.sin(t * 1.3) * 0.12,
          wide: 0.1,
          ahead: 0.12,
          roll: 0.08,
          lx: -0.07,
          ly: 0.02,
          lz: 0.14,
          rx: 0.02,
          ry: -0.05,
          rz: 0.24,
        }), // 턱을 괴고 꾸벅꾸벅
        tense: (k, t) => keys(k, 0, 0, { nod: 0.1, shrug: 0.1, look: 0.2 }),
        exhale: (k, t) => (
          act.pose(k, { ...STAND, y: 0.32, lean: -0.15, nod: -0.35, wide: 0.1, ahead: 0.12, ...hands(0.14, 0.22, -0.02) }),
          t > 1.2
        ), // 기지개
        slack: (k, t) => ({ ...STAND, y: 0.3, lean: -0.5, nod: -0.35, wide: 0.09, ahead: 0.32, cross: 1, ...hands(0.05, 0.17, -0.08) }), // 의자를 젖히고 잔다
        work: (k, s) => keys(k, s, 34),
      },
      {
        home: clerk,
        idle: (k, t) => ({ ...STAND, turn: 0.7, nod: 0.6, y: 0.385, ...hands(-0.02, -0.08, 0.17), roll: Math.sin(t * 0.9) * 0.05 }), // 답변집을 넘겨 본다
        slack: (k, t) => ({ ...STAND, turn: 0.9, nod: -0.1, ...hands(0.03, 0.02 + Math.abs(Math.sin(t * 9)) * 0.1, 0.2) }), // 답변집으로 부채질해 준다
        work: (k, s) => ({ ...STAND, turn: 1.3, lean: 0.35, y: 0.35, nod: 0.3, ...hands(-0.02, 0.02 + Math.sin(s * 15) * 0.1, 0.27) }),
      },
    ],
    {
      on(name, value) {
        if (name !== 'ask') return;
        left.push(value);
        if (act.state !== 'type' || act.scene) act.busy('type');
      },
      play: {
        type(k, t, dt) {
          if (k.i) {
            // 답변집을 펼쳐 코앞에 들이민다
            act.pose(k, { ...STAND, turn: 1.45, lean: 0.3, y: 0.37, nod: 0.2, ...hands(-0.02, 0.06, 0.27) });
            act.walk(k, { x: clerk.x + 0.3, z: 0.8 }, dt);
            if (!left.length) act.done(k);
            return;
          }
          act.pose(k, keys(k, act.clock, 34, { shrug: 0.05 }));
          if (t < 0.45) return; // 물음을 읽는다
          const before = Math.floor(typed);
          typed += dt * FAST * (left.length > 1 ? 1.5 + left.length / 2 : 1);
          if (Math.floor(typed / 2) !== Math.floor(before / 2)) act.sounds.push('tick');
          if (typed >= left[0]) {
            typed = 0;
            left.shift();
            act.answered++;
            act.sounds.push('bell');
            if (!left.length) act.done(k);
          }
          act.typed = Math.floor(typed);
        },
      },
    },
  );
  Object.assign(act, { typed: 0, answered: 0 });
  return act;
}
