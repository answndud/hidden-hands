// 화면의 양 끝을 붙들고 있는 두 사람. 평소에는 화면 바로 바깥에 있어 보이지 않는다. 화면과 상관없는 계산만 한다.
//   rest  바깥에서 벽을 붙들고 있다        hold  창이 좁아져 벽에 떠밀린다. 발이 미끄러진다
//   shove 벽을 도로 밀어낸다               fall  창이 넓어져 밀던 벽이 사라졌다. 앞으로 엎어진다
//   down  엎드려 있다                      chase 일어나 벽을 쫓아간다
// 자리는 화면의 끝에서 잰다. 화면이 움직이면 끝도 움직이므로, 넘어진 사람만 방의 자리에 남는다.
import { clamp } from '../util.js';
import { tremble } from '../worker/moves.js';
import { POSES } from './hero.js';
import { begin, go, make, put, settle } from './troupe.js';

export const DEEP = [2.9, 2.4]; // 왼쪽과 오른쪽의 벽과 사람이 서는 자리의 z. 다른 물건보다 앞이다
const HIDE = 0.95, // 쉴 때 벽의 안쪽 면이 화면 끝에서 바깥으로 물러난 거리
  GAP = 0.36, // 벽에서 몸까지
  FULL = 230, // 이만큼(px) 좁히면 끝까지 밀려든다
  BEAT = 0.6;

export function createEdge() {
  const edge = { sounds: [], busy: false },
    sides = [-1, 1].map((s, i) => {
      const who = make({ ...POSES.heave }, 0, DEEP[i]);
      return Object.assign(who, { s, z: DEEP[i], state: 'rest', want: 0, in: 0, wall: 0, lost: 0, still: 9, beats: 0 });
    });
  edge.sides = sides;
  const enter = (who, state) => {
    who.state = state;
    who.t = 0;
    who.beats = 0;
    who.body.slip = 0;
    who.body.stride = 0.13;
  };
  const say = (who, kind, gain = 1, wait = 0) => edge.sounds.push({ kind, x: who.body.x, gain, wait });

  // 창의 크기가 far(px)만큼 바뀌었다. +는 넓어진 것. side는 끌고 있는 쪽
  edge.on = (far, side) => {
    edge.busy = true;
    for (const who of sides) {
      const d = far * (who.s === side ? 1 : 0.65);
      who.still = 0;
      if (d < 0) {
        who.lost = 0;
        if (['fall', 'down', 'chase'].includes(who.state)) continue; // 엎어진 사람은 벽을 막지 못한다
        who.want = Math.min(1, who.want - d / FULL);
        if (who.state === 'rest' && who.want > 0.04) (enter(who, 'hold'), say(who, 'push', 0.8));
        else if (who.state === 'shove') enter(who, 'hold');
      } else if (d > 0) {
        who.lost += d;
        who.want = Math.max(0, who.want - d / 90);
        if (who.lost > 34 && ['rest', 'hold', 'shove'].includes(who.state)) {
          who.want = 0;
          enter(who, 'fall');
          who.body.vh = 0.7;
          say(who, 'gasp', 0.9);
          say(who, 'fall', 0.9, 0.3);
        }
      }
    }
  };
  // 다른 화면으로 가면 처음으로 돌아간다
  edge.clear = () => {
    if (!edge.busy) return;
    edge.busy = false;
    edge.sounds.length = 0;
    for (const who of sides) (enter(who, 'rest'), Object.assign(who, { want: 0, in: 0, lost: 0, still: 9 }));
  };
  // ends는 화면의 양 끝이 방의 어디인가 [x가 작은 쪽, 큰 쪽]
  edge.step = (dt, ends) => {
    if (!edge.busy) return;
    const reach = HIDE + Math.min(0.75, (ends[1] - ends[0]) * 0.09); // 좁은 창에서는 덜 들어온다
    sides.forEach((who, i) => {
      const { body, s } = who;
      begin(who, dt);
      who.still += dt;
      if (who.still > 0.5) who.lost = 0;
      who.in += (who.want - who.in) * (1 - Math.exp(-dt * (who.want < who.in ? 13 : 16)));
      who.wall = ends[i] - s * (who.in * reach - HIDE);
      const press = pose => {
        // 벽에 두 손을 대고 있다. 벽이 움직이면 몸도 함께 밀린다
        body.x = who.wall - s * GAP;
        body.z = who.z;
        body.vx = 0;
        body.set({ ...pose, turn: (s * Math.PI) / 2, look: 0, grip: 0 });
        for (const k of [0, 1]) put(who, k, who.wall - s * 0.03, 0.42 - k * 0.05, who.z + (k ? 1 : -1) * s * 0.12, dt, true);
      };
      const act = {
        rest() {
          if (who.still > 0.5) who.want = 0; // 버틸 만큼 밀린 것이 아니었다
          press(POSES.heave);
          body.plant();
        },
        hold() {
          press(POSES.heave);
          // 뒤꿈치로 버티지만 미끄러진다
          for (const f of body.feet) f.x += body.x - (who.last ?? body.x);
          body.set({
            y: 0.205 + tremble(who.t, 0.004),
            nod: 0.25 + tremble(who.t, 0.03, 0.5),
            shrug: 0.03 + tremble(who.t, 0.008),
            look: Math.sin(who.t * 3) > 0.5 ? -s * 0.9 : 0, // 이쪽을 흘끔 본다
          });
          if (who.still > 0.45) enter(who, 'shove');
        },
        shove() {
          const n = Math.floor(who.t / BEAT),
            k = (who.t % BEAT) / BEAT;
          press(k < 0.5 ? { ...POSES.coil, nod: 0.05 } : { ...POSES.heave, nod: 0.2 });
          if (k >= 0.5 && who.beats <= n) {
            who.beats = n + 1;
            who.want = Math.max(0, who.want - 0.27);
            say(who, who.want ? 'hold' : 'push', who.want ? 1 : 0.5);
            if (!who.want) say(who, 'sigh', 0.8, 0.5);
          }
          if (!who.want && who.in < 0.01) enter(who, 'rest');
        },
        fall() {
          body.slip = 0.6;
          body.vx = s * 1.5 * Math.exp(-who.t * 5);
          body.set({ ...(who.t < 0.22 ? POSES.flail : POSES.fours), turn: (s * Math.PI) / 2 });
          if (who.t > 0.4) enter(who, 'down');
        },
        down() {
          body.vx *= Math.exp(-dt * 9);
          body.set({ ...POSES.fours, turn: (s * Math.PI) / 2, look: who.t > 0.45 && who.t < 1.1 ? -s * 1.1 : Math.sin(who.t * 9) * 0.15 });
          if (who.t > 1.2) body.set({ ...POSES.rise, turn: (s * Math.PI) / 2 });
          if (who.t > 1.55) enter(who, 'chase');
        },
        chase() {
          const far = go(who, who.wall - s * GAP, who.z, dt, 2.4);
          body.set({ ...POSES.run, turn: (s * Math.PI) / 2 });
          if (far < 0.1) enter(who, who.want > 0.04 ? 'hold' : 'rest');
        },
      };
      act[who.state]();
      settle(who, dt);
      const x = body.x;
      body.step(dt);
      if (['rest', 'hold', 'shove'].includes(who.state)) body.x = x;
      who.last = body.x;
    });
    if (sides.every(w => w.state === 'rest' && w.still > 1 && w.in < 0.01)) edge.busy = false;
  };
  return edge;
}
