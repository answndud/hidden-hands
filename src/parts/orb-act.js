// 천천히 도는 구체. 낚싯줄에 매단 공을 옆에서 손으로 밀어 돌린다.
import { hands, STAND, tremble } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export function createAct({ r = 1.2 } = {}) {
  const home = { x: r + 0.3, z: 0.95 };
  let spin = 0.5,
    sway = 0; // 공이 흔들리는 빠르기
  const push = (w, t, more = {}) => {
    const beat = Math.sin(t * 3.2),
      reach = side => [r * 0.86 + 0.05, 0.62 + side * 0.08, 0.95 + side * beat * 0.2];
    w.body.hold = [reach(1), reach(-1)];
    return {
      ...STAND,
      y: 0.35 + Math.abs(beat) * 0.02,
      turn: -Math.PI / 2,
      lean: 0.3,
      grip: 1,
      wide: 0.13,
      ahead: -0.12,
      nod: 0.15,
      ...more,
    };
  };
  const act = createCrew(
    [
      {
        home,
        idle: (w, t) => push(w, t),
        tense: (w, t) => push(w, 0, { look: 1.4, shrug: 0.12, roll: tremble(t, 0.02) }),
        turn: -0.9,
        slack: (w, t) => ({
          ...STAND,
          y: 0.36,
          turn: -0.5,
          lean: -0.32,
          roll: 0.2,
          cross: 1,
          nod: -0.2 + Math.sin(t * 2.5) * 0.15,
          ...hands(0.03, 0.16, -0.09),
        }), // 공에 기대 쉰다
        work: (w, s) => push(w, s * 5),
      },
    ],
    {
      on(name) {
        if (name !== 'spin') return;
        spin = 9;
        sway = 5;
        act.sounds.push('hit');
        act.busy('knocked');
        act.workers[0].body.vx = 4.2;
        act.workers[0].body.vh = 1.4;
      },
      tick(a, dt) {
        const pushing = a.scene
          ? (a.scene.first && a.scene.t < 4) || (a.scene.lazy && !(a.scene.seen < a.scene.t)) || a.scene.home
            ? 0.05
            : 1.4
          : a.near
            ? 0.06
            : 0.55;
        spin += (pushing - spin) * dt * (spin > 1 ? 1.1 : 3);
        a.angle += spin * dt;
        sway += (-38 * a.tilt - 2.2 * sway) * dt;
        a.tilt += sway * dt;
      },
      play: {
        knocked(w, t, dt) {
          const { body } = w;
          if (t < 0.7) {
            const a = t * 20;
            act.pose(w, {
              ...STAND,
              y: 0.3,
              turn: -Math.PI / 2,
              lean: -0.7,
              nod: -0.4,
              ...hands(0.2, 0.1, 0.1),
              ly: Math.sin(a) * 0.28,
              ry: -Math.sin(a) * 0.28,
            });
            body.vx *= Math.exp(-dt * 6);
            if (body.x > home.x + 1.1) body.vx = Math.min(0, body.vx); // 거듭 눌러도 선반 끝에서 멈춘다
          } else if (t < 1.5)
            act.pose(w, { ...STAND, y: 0.34, turn: -0.4, look: Math.sin(t * 9) * 0.6, roll: Math.sin(t * 7) * 0.2, wide: 0.16 });
          else {
            // 도는 공을 붙잡아 세운다
            act.pose(w, push(w, 0, { lean: 0.6, y: 0.31 }));
            act.walk(w, home, dt, 12, 4);
            if (t > 2.1) act.done(w);
          }
        },
      },
    },
  );
  Object.assign(act, { angle: 0, tilt: 0 });
  return act;
}
