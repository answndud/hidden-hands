// 체크박스. 켜면 큰 붓으로 표시를 칠하고, 끄면 걸레로 닦는다.
import { clamp } from '../util.js';
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

// 표시의 획. k(0~1)의 자리를 상자의 -1~1로
export const stroke = k => (k < 0.35 ? [-0.55 + k * 1.15, 0.02 - k * 1.25] : [-0.15 + (k - 0.35) * 1.15, -0.42 + (k - 0.35) * 1.4]);

export function createAct({ x = 0, y = 0.5, r = 0.35, on = false } = {}) {
  let want = on;
  const home = { x: x - 0.35, z: 0.72 };
  const touch = (k, [px, py], more = {}) => {
    const at = [x - px * r, Math.max(0.12, y + py * r), 0.24];
    k.body.hold = [at, [at[0] - 0.05, at[1] - 0.05, 0.3]];
    return { ...STAND, y: 0.35, turn: Math.PI, lean: 0.2, grip: 1, wide: 0.13, ...more };
  };
  const act = createCrew(
    [
      {
        home,
        idle: { ...STAND, y: 0.385, turn: 0.35, lean: -0.04, nod: 0.12, cross: 1, ...hands(0.04, -0.1, 0.17) }, // 붓을 지팡이처럼 짚고 섰다
        tense: { ...STAND, y: 0.33, turn: 2.4, shrug: 0.12, wide: 0.14, ...hands(0.02, 0.05, 0.2) },
        slack: (k, t) => ({
          ...STAND,
          turn: 0.3,
          y: 0.39,
          roll: Math.sin(t * 5) * 0.15,
          nod: -0.2,
          ...hands(0.02, 0.12, 0.2),
          lx: 0.02 + Math.sin(t * 11) * 0.09,
        }), // 붓을 기타처럼 친다
        work: (k, s) => touch(k, [Math.sin(s * 15) * 0.7, Math.cos(s * 9) * 0.6]),
      },
    ],
    {
      on(name, value) {
        if (name !== 'check') return;
        want = value;
        act.busy(value ? 'paint' : 'wipe');
      },
      play: {
        paint(k, t, dt) {
          const p = clamp((t - 0.12) / 0.32, 0, 1);
          act.walk(k, { x: home.x + 0.2, z: 0.6 }, dt, 14, 4);
          act.rag = false;
          act.pose(k, touch(k, stroke(p), t < 0.12 ? { lean: -0.2, y: 0.4 } : { roll: (p - 0.5) * 0.4 }));
          if (t - dt < 0.12 && t >= 0.12) act.sounds.push('scratch');
          act.ink = Math.max(act.ink, p);
          act.fade = 1;
          if (t > 0.75) act.done(k);
        },
        wipe(k, t, dt) {
          act.walk(k, { x: home.x + 0.2, z: 0.6 }, dt, 14, 4);
          act.rag = true;
          act.pose(k, touch(k, [Math.sin(t * 24) * 0.6, Math.cos(t * 13) * 0.5], { lean: 0.32, y: 0.33 }));
          act.fade = clamp(1 - t / 0.5, 0, 1);
          if (!act.fade) act.ink = 0;
          if (t > 0.65) {
            act.rag = false;
            act.done(k);
          }
        },
      },
      // 장면이 끼어들어 칠하다 말았어도 값과 어긋나지 않는다
      tick(a) {
        if (['paint', 'wipe'].includes(a.state) && !a.scene) return;
        a.ink = +want;
        a.fade = 1;
        a.rag = false;
      },
    },
  );
  Object.assign(act, { ink: +on, fade: 1, rag: false });
  return act;
}
