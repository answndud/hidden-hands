// "지금 접속 중". 주사위를 굴려 나온 대로 숫자 카드를 건다.
import { random } from '../util.js';
import { hands, STAND } from '../worker/moves.js';
import { createCrew } from '../worker/crew.js';

export function createAct({ value = 1284, x = 0, y = 1.1, up = 0.2 } = {}) {
  const roll = random(11),
    home = { x: x + 0.1, z: 0.8, up };
  let wait = 0;
  const throwIt = () => {
    if (!['rest', 'tense', 'sigh'].includes(act.workers[0].state)) return;
    wait = 0;
    act.next = 900 + Math.floor(roll() * 900);
    act.busy('shake');
  };
  const cup = a => hands(-0.07, -0.02 + a, 0.2);
  const act = createCrew(
    [
      {
        home,
        idle: (w, t) => ({ ...STAND, turn: 0.2, nod: 0.45, ...cup(-0.05), roll: Math.sin(t * 0.8) * 0.05 }), // 주사위를 만지작거린다
        slack: (w, t) => ({ ...STAND, y: 0.38, turn: 0.2, nod: -0.3 + Math.sin(t * 6) * 0.3, ...cup(Math.max(0, Math.sin(t * 6)) * 0.2) }), // 주사위를 던졌다 받는다
        work: (w, s) => ({ ...STAND, y: 0.36, turn: Math.PI, nod: -0.3, ...hands(0.1, 0.2 + Math.sin(s * 14) * 0.08, 0.24) }),
      },
    ],
    {
      on: name => name === 'roll' && throwIt(),
      tick(a, dt) {
        wait += dt;
        if (wait > 7 && !a.scene && a.state === 'rest') throwIt();
        a.dice = Math.max(0, a.dice - dt / 0.6);
      },
      play: {
        shake(w, t) {
          act.pose(w, { ...STAND, y: 0.37, turn: 0.2, nod: 0.25, shrug: 0.05, ...cup(Math.sin(t * 34) * 0.13) });
          if (t > 0.55) {
            act.dice = 1;
            act.sounds.push('dice');
            act.go(w, 'look');
          }
        },
        look(w, t) {
          act.pose(w, { ...STAND, y: 0.31, turn: 0.2, lean: 0.55, nod: 0.7, wide: 0.15, ...hands(0.12, -0.18, 0.1) });
          if (t > 0.85) act.go(w, 'hang');
        },
        hang(w, t) {
          act.pose(w, { ...STAND, y: 0.41, turn: Math.PI, nod: -0.5, wide: 0.1, ...hands(0.12, 0.26, 0.2) });
          act.flip = Math.min(1, t / 0.3);
          if (t > 0.18 && act.value !== act.next) {
            act.value = act.next;
            act.tilt = (roll() - 0.5) * 9;
            act.sounds.push('stamp');
          }
          // 삐뚤게 걸린 것을 보고 톡 쳐서 바로잡는다
          if (t > 0.9) act.tilt *= 0.8;
          if (t > 1.2) {
            act.tilt = act.flip = 0;
            act.done(w);
          }
        },
      },
    },
  );
  Object.assign(act, { value, next: value, tilt: 0, dice: 0, flip: 0 });
  return act;
}
