// 진행 막대. 양동이로 유리관에 물감을 붓는다. 99%에서 넘어진다.
import { clamp } from '../util.js';
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

const POUR = 0.46, // 한 양동이의 시간
  EACH = 0.165; // 한 양동이의 양

export function createAct({ w = 6, fill = 0 } = {}) {
  const spout = { x: w / 2 - 0.15, z: 0.85 }; // 붓는 자리. 앞면의 왼쪽 끝
  let want = fill;
  const lug = (more = {}) => ({ ...STAND, y: 0.35, nod: 0.2, wide: 0.12, ...hands(-0.04, -0.2, 0.2), ...more });
  const act = createCrew(
    [
      {
        home: { x: spout.x - 0.9, z: 0.95 },
        idle: lug({ turn: 0.6, y: 0.38 }),
        tense: lug({ turn: 1.4, shrug: 0.13, y: 0.32 }),
        slack: (k, t) => ({ ...STAND, y: 0.38, turn: 0.4, nod: -0.7, lean: -0.2, ...hands(-0.03, 0.1 + Math.sin(t * 4) * 0.03, 0.15) }), // 양동이를 뒤집어써 본다
        work: (k, s) =>
          lug({ turn: Math.PI / 2, lean: 0.3 + Math.sin(s * 14) * 0.25, ...hands(-0.03, 0.05 + Math.sin(s * 14) * 0.12, 0.24) }),
      },
    ],
    {
      on(name) {
        if (name !== 'start') return;
        want = act.fill = 0;
        act.running = true;
        act.busy('run');
      },
      tick: (a, dt) => (a.fill += (want - a.fill) * Math.min(1, dt * 14)),
      play: {
        run(k, t, dt) {
          k.body.stride = 0.07;
          act.pose(k, lug({ turn: Math.PI / 2, lean: 0.3 }));
          if (act.walk(k, spout, dt, 16, 6) < 0.12) act.go(k, 'pour');
        },
        pour(k, t, dt) {
          act.walk(k, spout, dt);
          const beat = (t % POUR) / POUR,
            n = Math.floor(t / POUR);
          // 퍼 올려서 붓는다
          act.pose(
            k,
            beat < 0.45
              ? lug({ y: 0.27, lean: 0.75, turn: 0.4, ...hands(-0.03, -0.24, 0.2) })
              : lug({ y: 0.41, lean: 0.1, turn: 2.4, nod: -0.1, ...hands(-0.02, 0.24, 0.22) }),
          );
          act.tip = beat > 0.55 ? 1 : 0;
          if (n >= 6) act.go(k, 'last');
          else if (beat > 0.6) {
            if (want < (n + 1) * EACH) act.sounds.push('splash');
            want = Math.max(want, (n + 1) * EACH);
          }
        },
        last(k, t, dt) {
          // 마지막 한 방울을 들고 뛰다가 발이 꼬인다
          act.tip = 0;
          k.body.stride = 0.08;
          if (t < 0.5) {
            act.walk(k, { x: -w / 2 + 1.2, z: 1.05 }, dt, 8, 7);
            act.pose(k, lug({ turn: -Math.PI / 2, lean: 0.25, ...hands(-0.03, 0.2, 0.2) }));
            return;
          }
          if (t - dt < 0.5) act.sounds.push('hit');
          k.body.vx *= Math.exp(-dt * 7);
          if (t < 1.9)
            act.pose(k, {
              ...STAND,
              y: 0.13,
              lean: 1.45,
              turn: -Math.PI / 2,
              nod: t < 1.2 ? 0.3 : -0.5,
              ahead: -0.3,
              wide: 0.12,
              ...hands(0.12, 0.12, 0.28),
            });
          else {
            // 엎드린 채 손끝으로 톡 민다
            want = 1;
            act.sounds.push('stamp');
            act.go(k, 'rise');
          }
        },
        rise(k, t) {
          act.running = false;
          act.pose(
            k,
            t < 0.5 ? { ...STAND, y: 0.2, lean: 0.9, turn: -0.8 } : { ...STAND, y: 0.41, turn: 0.3, nod: -0.3, ...hands(0.2, 0.24, 0.05) },
          ); // 만세
          if (t > 1.3) act.done(k);
        },
      },
    },
  );
  Object.assign(act, { fill, tip: 0, running: false });
  act.percent = () => clamp(Math.round(act.fill * 100), 0, want < 1 ? 99 : 100);
  return act;
}
