// 담당이 따로 없는 것 뒤의 기본 연기: 누군가 그냥 들고 서 있다.
import { hands, STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export const TOP = 0.95; // 머리 위로 든 판의 높이

export function createAct({ x = 0, seed = 0 } = {}) {
  let speed = 0;
  const up = (w, more = {}) => {
    const y = TOP - act.sag;
    w.body.hold = [
      [x + 0.21, y, 0.36],
      [x - 0.21, y, 0.36],
    ];
    return { ...STAND, y: 0.4 - act.sag * 0.9, grip: 1, nod: -0.12, wide: 0.12, ...more };
  };
  const spec = {
    home: { x, z: 0.42 },
    // 한참 들고 있으면 무게 중심을 이 발 저 발로 옮긴다
    idle: (w, t) => up(w, { roll: Math.sin(t * 0.9 + seed) * 0.09, turn: Math.sin(t * 0.31 + seed) * 0.35 }),
    tense: (w, t) => up(w, { wide: 0.2, nod: 0.25, look: 2.2, roll: tremble(t, 0.02) }),
    exhale: (w, t, dt) => {
      // 한 손으로 이마를 훔친다
      act.pose(w, () => up(w, { nod: 0.35 }));
      w.body.hold = null;
      const wipe = t > 0.3 && t < 1.2;
      w.body.set({ grip: 0, ...hands(0.09, 0.34, 0.02), ...(wipe ? { rx: 0.02 + Math.sin(t * 9) * 0.06, ry: 0.13, rz: 0.17 } : {}) });
      return t > 1.5;
    },
    // 빗자루로 받쳐 놓고 팔짱을 낀 채 존다
    slack: (w, t) => ({
      ...STAND,
      y: 0.37,
      lean: -0.1,
      nod: 0.5 + Math.sin(t * 2) * 0.12,
      roll: 0.12,
      cross: 1,
      ...hands(-0.06, -0.16, 0.16),
    }),
    work: (w, s) => up(w, { y: 0.35 + Math.sin(s * 22) * 0.03, wide: 0.2, nod: 0.1, turn: Math.sin(s * 9) * 0.3 }),
  };
  // sag는 판이 내려앉은 정도. 앞면의 제목도 함께 내려앉는다
  const act = createCrew([spec], {
    tick(a, dt) {
      const want = a.held ? 0.3 : a.near ? 0.035 + tremble(a.clock, 0.004) : 0;
      speed += ((want - a.sag) * 260 - speed * 17) * dt;
      a.sag += speed * dt;
    },
  });
  act.sag = 0;
  return act;
}
