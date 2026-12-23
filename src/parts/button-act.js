// 단추를 받치는 일꾼의 연기. 화면과 상관없는 계산만 한다. 1은 일꾼의 키.
//   rest  단추에 기대 쉰다          tense 커서가 가까이 왔다. 등으로 버틴다
//   hit   눌려서 밀려난다           push  돌아서서 단추를 도로 밀어 넣는다
//   sigh  커서가 떠났다. 한숨을 쉰다
import { createBody } from '../worker/body.js';
import { caught, glide, hands, sigh, tremble as shiver } from '../worker/moves.js';
import { clamp } from '../util.js';

const LIP = 0.14, // 단추의 뒤가 벽에서 나온 두께
  TRAVEL = 0.5, // 눌렀을 때 뒤로 밀려 나오는 거리
  HALF = 0.55, // 손을 떼면 저절로 돌아가는 데까지. 나머지는 일꾼이 민다
  HEAVE = 0.36; // 영차 한 번의 길이(초)
const EDGE = 1.9; // 아무리 떠밀려도 넘지 않는 선반의 끝
export const faceAt = depth => LIP + depth * TRAVEL;

export const POSES = {
  rest: { y: 0.37, lean: -0.38, roll: 0, shrug: -0.01, look: 0.15, nod: 0.12, turn: -0.3, grip: 0, gx: 0.3, gy: 0.45, wide: 0.07, ahead: 0.17, cross: 1, ...hands(-0.07, -0.17, 0.15) }, // prettier-ignore
  tense: { y: 0.27, lean: -0.16, roll: 0, shrug: 0.12, look: 1.9, nod: -0.1, turn: 0, grip: 1, gx: 0.36, gy: 0.5, wide: 0.23, ahead: 0.12, cross: 0, ...hands(0.3, -0.1, -0.1) }, // prettier-ignore
  arch: { y: 0.36, lean: -0.55, roll: 0, shrug: 0.06, look: 0, nod: -0.7, turn: 0, grip: 0, gx: 0.3, gy: 0.5, wide: 0.1, ahead: 0.02, cross: 0, ...hands(0.2, 0.22, 0.18) }, // prettier-ignore
  stumble: { y: 0.34, lean: 0.75, roll: 0, shrug: 0.04, look: 0, nod: 0.35, turn: 0, grip: 0, gx: 0.3, gy: 0.5, wide: 0.1, ahead: 0.08, cross: 0, ...hands(0.2, 0.1, 0.1) }, // prettier-ignore
  caught: { y: 0.27, lean: 0.35, roll: 0, shrug: 0.03, look: 2.1, nod: 0, turn: 0, grip: 0, gx: 0.3, gy: 0.5, wide: 0.22, ahead: 0, cross: 0, ...hands(0.3, 0.06, 0.06) }, // prettier-ignore
  run: { y: 0.36, lean: 0.4, roll: 0, shrug: 0.02, look: 0, nod: 0.1, turn: Math.PI, grip: 0, gx: 0.15, gy: 0.55, wide: 0.08, ahead: 0, cross: 0, ...hands(0.02, -0.05, 0.3) }, // prettier-ignore
  strain: { y: 0.3, lean: 0.85, roll: 0, shrug: 0.05, look: 0, nod: 0.75, turn: Math.PI, grip: 1, gx: 0.15, gy: 0.52, wide: 0.1, ahead: -0.24, cross: 0, ...hands(0, 0, 0.3) }, // prettier-ignore
};
// 자세마다 엉덩이가 단추의 뒤에서 떨어진 거리
const GAP = { rest: 0.22, tense: 0.13, push: 0.47, sigh: 0.3 };

export function createAct() {
  const body = createBody(POSES.rest);
  body.z = faceAt(0) + GAP.rest;
  body.plant();
  const act = { body, state: 'rest', t: 0, depth: 0, near: false, held: false, workers: [{ body }], sounds: [], scene: null };
  let speed = 0, // 단추가 움직이는 빠르기
    aim = 0, // 손을 뗀 단추가 머무는 자리
    clock = 0,
    side = 1, // 커서를 돌아보는 쪽
    high = 0.5, // 커서의 높이
    back = 1, // 밀릴 때 단추를 등졌으면 1, 마주 봤으면 -1
    heaves = 0,
    done = 0; // 단추를 다 밀어 넣은 뒤 지난 시간

  const enter = state => {
    act.state = state;
    act.t = 0;
    if (state === 'tense') act.sounds.push('oop');
    if (state === 'hit') act.sounds.push('hit');
    if (state === 'sigh') act.sounds.push('sigh');
    body.slip = 0;
    body.stride = 0.17;
  };
  // 엉덩이를 단추의 뒤에서 gap만큼 떨어진 자리로 옮긴다. 남은 거리를 돌려준다
  const goto = (gap, dt, fast, most) => glide(body, 'z', faceAt(act.depth) + gap, dt, fast, most);
  const tremble = (size, fast) => shiver(clock, size, fast);

  const play = {
    rest(t, dt) {
      const breath = Math.sin(t * 2.1);
      body.set({ ...POSES.rest, shrug: POSES.rest.shrug + breath * 0.012, nod: POSES.rest.nod + breath * 0.05 });
      goto(GAP.rest, dt, 5, 0.9);
    },
    tense(t, dt) {
      const look = side * POSES.tense.look,
        nod = clamp((0.6 - high) * 0.35, -0.45, 0.35);
      // 헬멧이 먼저 홱 돌고, 반 박자 뒤에 몸이 펄쩍 뛴다
      body.set({ look, nod });
      if (t < 0.09) return;
      if (t - dt < 0.09) {
        body.vh = 1.15;
        body.stride = 0.1;
      }
      const { shrug, y } = POSES.tense;
      body.set({ ...POSES.tense, look, nod, shrug: shrug + tremble(0.012), y: y + tremble(0.008, 0.8), roll: tremble(0.03, 0.6) });
      goto(GAP.tense, dt, 14);
      if (!act.near && t > 0.4) enter('sigh');
    },
    hit(t, dt) {
      const turn = back > 0 ? 0 : Math.PI;
      if (t < 0.11) {
        // 엉덩이가 먼저 떠밀리고 윗몸과 헬멧은 뒤에 남는다
        body.set({ ...POSES.arch, turn, lean: POSES.arch.lean * back, nod: POSES.arch.nod * back });
        body.slip = 0.9;
      } else if (t < 0.52) {
        const a = t * 21;
        body.set({ ...POSES.stumble, turn, roll: Math.sin(t * 15) * 0.2 });
        if (back < 0) body.set({ lean: -0.5, nod: -0.3 });
        // 두 팔이 엇갈려 풍차처럼 돈다
        body.set({ ly: Math.sin(a) * 0.29, lz: Math.cos(a) * 0.29, ry: -Math.sin(a) * 0.29, rz: -Math.cos(a) * 0.29 });
        body.slip = 0;
        body.stride = 0.1;
      } else {
        body.set({ ...POSES.caught, turn, look: back > 0 ? POSES.caught.look : 0 });
        if (t > 0.86) enter('push');
      }
      body.vz *= Math.exp(-dt * (t < 0.11 ? 1 : 5));
    },
    push(t, dt) {
      body.stride = 0.11;
      const far = goto(GAP.push, dt, 12);
      if (!heaves && (far > 0.09 || Math.abs(body.now.turn - Math.PI) > 0.5)) {
        act.t = 0;
        body.set(POSES.run);
        return;
      }
      const { ahead, nod, y } = POSES.strain;
      if (act.held) {
        // 누르고 있으면 아무리 밀어도 꿈쩍하지 않는다. 발만 헛돈다
        heaves = 0;
        act.t = 0;
        const slide = ((clock * 2.6) % 1) * 0.12;
        body.set({
          ...POSES.strain,
          ahead: ahead - slide,
          shrug: 0.06 + tremble(0.012),
          nod: nod + tremble(0.05, 0.5),
          y: y + tremble(0.008),
        });
        return;
      }
      if (aim > 0) {
        const beat = (t % HEAVE) / HEAVE,
          count = Math.floor(t / HEAVE);
        // 몸을 당겼다가, 온몸으로 민다
        if (beat < 0.45) body.set({ ...POSES.strain, y: 0.35, lean: 0.45, nod: 0.2, ahead: -0.12 });
        else body.set(POSES.strain);
        if (beat >= 0.45 && heaves <= count) {
          heaves = count + 1;
          aim = aim > 0.35 ? aim - 0.29 : 0;
          act.sounds.push(aim ? 'creak' : 'thud');
        }
        done = 0;
        return;
      }
      body.set(POSES.strain);
      done += dt;
      if (done > 0.26) enter(act.near ? 'tense' : 'sigh');
    },
    sigh(t, dt) {
      if (act.near) return enter('tense');
      goto(GAP.sigh, dt, 6, 1.1);
      if (sigh(body, t)) enter('rest');
    },
  };

  act.on = (name, value) => {
    if (name === 'move') {
      // 경계에서 고개를 까딱거리지 않게 여유를 둔다
      if (value.x > 0.1) side = 1;
      if (value.x < -0.6) side = -1;
      high = value.y;
    } else if (name === 'near') {
      act.near = true;
      if (!act.scene && (act.state === 'rest' || act.state === 'sigh')) enter('tense');
    } else if (name === 'leave') act.near = false;
    else if (name === 'release') act.held = false;
    else if (name === 'press') {
      act.held = true;
      act.scene = null;
      aim = HALF;
      heaves = 0;
      done = 0;
      back = Math.cos(body.now.turn) > 0 ? 1 : -1;
      // 단추에 붙어 있었으면 세게 떠밀리고, 떨어져 있었으면 놀라 뛴다
      const close = body.z - faceAt(act.depth) < 0.75;
      enter('hit');
      // 밀려나는 거리는 빠르기의 0.32배쯤이다. 끝에 가까우면 덜 밀린다
      body.vz = Math.min(close ? 4.5 : 1.8, Math.max(0, EDGE - body.z) / 0.32);
      body.vh = close ? 0.7 : 1.1;
      body.speed.nod -= 9 * back;
    }
  };
  act.caught = scene => {
    act.scene = { t: 0, ...scene };
  };
  act.step = dt => {
    act.t += dt;
    clock += dt;
    // 아주 짧게 눌러도 단추는 끝까지 밀려 나온다
    const pressed = act.held || (act.state === 'hit' && act.t < 0.12),
      w = pressed ? 62 : 30,
      to = pressed ? 1 : aim;
    speed += (w * w * (to - act.depth) - 1.7 * w * speed) * dt;
    act.depth = clamp(act.depth + speed * dt, 0, 1.06);
    if (act.scene) {
      act.scene.t += dt;
      const over = caught(body, act.scene, dt, {
        order: act.scene.order,
        // 단추에 기대 존다. 고개가 떨어지다 홱 들리고, 다시 떨어진다
        slack: t => {
          const doze = (t + 0.4) % 1.5;
          body.set({ ...POSES.rest, y: 0.36 - doze * 0.03, nod: doze < 1.25 ? 0.2 + doze * 0.75 : -0.15, roll: doze * 0.12 });
          goto(GAP.rest, dt, 5, 0.9);
        },
        // 이미 닫힌 단추를 온몸으로 민다. 발이 자꾸 미끄러진다
        work: s => {
          const slide = (s * 3.4) % 1;
          body.stride = 0.08;
          body.set({
            ...POSES.strain,
            lean: 0.75 + slide * 0.25,
            y: 0.33 - slide * 0.06,
            ahead: -0.12 - slide * 0.2,
            shrug: 0.06 + tremble(0.015),
          });
          goto(GAP.push, dt, 12);
        },
      });
      if (over) {
        const { first } = act.scene;
        act.scene = null;
        aim = 0;
        enter(act.near ? 'tense' : first ? 'sigh' : 'rest');
      }
    } else {
      play[act.state](act.t, dt);
      glide(body, 'x', 0, dt);
    }
    body.step(dt);
    // 단추 속으로 들어가지 않는다
    const wall = faceAt(act.depth) + 0.11;
    if (body.z < wall) {
      body.z = wall;
      body.vz = Math.max(0, body.vz);
    }
  };
  return act;
}
