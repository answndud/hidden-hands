// 가동률 점수판. 테이프로 붙인 마지막 9가 자꾸 떨어진다.
import { clamp } from '../util.js';
import { hands, STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export function createAct({ x = 0, y = 1.2, h = 1, up = 0.3 } = {}) {
  // x, y는 마지막 숫자의 가운데
  const home = { x, z: 0.75, up };
  let fall = 0;
  const grab = (w, more = {}) => {
    const low = Math.min(y - h * 0.36, up + 0.92);
    w.body.hold = [0.14, -0.14].map(d => [x + d, low - act.slip * 0.12, 0.3]);
    return { ...STAND, y: 0.39, turn: Math.PI, grip: 1, nod: -0.5, lean: 0.1, wide: 0.11, ...more };
  };
  const drop = far => {
    act.want = far;
    act.sounds.push(far > 0.5 ? 'hit' : 'creak');
    act.busy('gasp');
  };
  const act = createCrew(
    [
      {
        home,
        idle: { ...STAND, y: 0.39, turn: 0.35, nod: 0.1, ...hands(0.03, -0.2, -0.13) }, // 뒷짐을 지고 점수판 앞에 섰다
        tense: (w, t) => grab(w, { look: Math.PI * 0.7, roll: tremble(t, 0.02) }),
        slack: (w, t) => ({
          ...STAND,
          y: 0.27,
          lean: 0.25,
          turn: 0.5,
          nod: 0.55,
          wide: 0.12,
          ahead: 0.18,
          ...hands(0.02, -0.1 + Math.abs(Math.sin(t * 6)) * 0.12, 0.2),
        }), // 쪼그려 앉아 도시락을 먹는다
        work: (w, s) => grab(w, { y: 0.38 + Math.sin(s * 18) * 0.03 }),
      },
    ],
    {
      on: name => name === 'check' && drop(1),
      tick(a, dt) {
        // 가만두어도 이따금 스르르 기운다
        a.idle += dt;
        if (a.idle > 11 && !a.scene && !a.near && a.state === 'rest') drop(0.3);
        fall += ((a.want - a.slip) * (a.want ? 130 : 420) - fall * (a.want ? 5 : 26)) * dt;
        a.slip = clamp(a.slip + fall * dt, -0.05, 1.3);
      },
      play: {
        gasp(w, t) {
          act.idle = 0;
          // 헬멧을 감싸 쥔다
          act.pose(w, { ...STAND, y: 0.34, turn: 0.5, nod: -0.1, look: t > 0.3 ? 2.2 : 0, shrug: 0.12, ...hands(0.02, 0.18, 0.06) });
          if (t > 0.65) act.go(w, 'fix');
        },
        fix(w, t, dt) {
          act.walk(w, w.home, dt);
          act.want = 0;
          const beat = Math.sin(t * 24);
          act.pose(w, grab(w, { lean: 0.15 + beat * 0.12 }));
          if (t > 0.3) w.body.hold[1] = [x - 0.1, Math.min(y, up + 0.88), 0.42 + Math.max(0, beat) * 0.2];
          if (t > 0.3 && beat > 0.95 && act.idle > 0.2) {
            act.sounds.push('stamp');
            act.idle = 0;
          }
          act.nail = t > 0.3 ? beat : 0;
          if (t > 1.15) act.done(w);
        },
      },
    },
  );
  Object.assign(act, { slip: 0, want: 0, idle: 0, nail: 0 });
  return act;
}
