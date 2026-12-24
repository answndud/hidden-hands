// 주인공의 연기. "무"의 파란 가로획을 떠받치는 사람. ㅜ의 다리는 앞판뿐이라, 이 사람이 다리다. 화면과 상관없는 계산만 한다. 1은 일꾼의 키.
//   hold  두 손과 목덜미로 획을 떠받친다(가끔 한 손으로 이마를 닦고, 벽의 그림을 본다)
//   sit   획 밑에 앉아 헬멧으로 받치고 그림을 본다. 쉬어도 놓지는 못한다
//   brace 누군가 획에 다가왔다. 이를 악물고 버틴다                fly   눌려서 나가떨어진다
//   down  바닥에 넘어져 있다        run   획으로 뛰어간다            push  온몸으로 획을 밀어 넣으며 받쳐 올린다
//   sigh  받친 채로 한숨             pant  받친 채로 헐떡인다         chalk 막대를 괴어 놓고, 판에 몇 번 눌렸는지 적는다
//   found 처음 뒤집혔다. 들켰다
//   come  404에서 길을 찾아 온 날. 천장에서 사다리를 타고 미끄러져 내려와, 가방을 내려놓고 뛰어간다
//   다시 켠 아침에는 글자가 누워 있다. come → rope(줄에 매달려 ㅣ와 ㅇ을 세운다) → under(바닥의 획을 ㅁ째 들어 올린다) → push
import { clamp, ease } from '../util.js';
import { createBody } from '../worker/body.js';
import { glide, hands, tremble } from '../worker/moves.js';
import { between, FALLEN } from './fallen.js';
import { createSway, LAYOUTS, UNDER } from './letters.js';
import { BAG, BOARD, PAST } from './opening.js';

const LIP = 0.3, // 단추의 뒤가 종이에서 나온 두께
  TRAVEL = 0.62, // 눌렀을 때 밀려 나오는 거리
  HALF = 0.58, // 손을 떼면 저절로 돌아가는 데까지. 용수철이 끊어져 나머지는 사람이 민다
  FAR = 2.5; // 아무리 떠밀려도 넘지 않는 자리
const LADDER = { x: 5.62, z: 1.75 }, // 천장으로 이어지는 사다리(opening.js)
  TOP = 5.2, // 천장의 구멍
  WAIT = 0.9; // 화면이 밝아질 때까지
export const ROPE = { x: -4.1, z: 1.02 }; // 다시 켠 아침에만 내려와 있는 줄
const GRAB = -3.94, // 줄을 당기려고 선 자리
  BEAT = 0.72, // 한 번 매달려 당기는 시간
  // 몇 번째 당김에 무엇이 얼마나 서는가. ㅣ는 무거워서 세 번 만에 선다
  PULLS = [{ i: 0.34 }, { i: 0.7 }, { i: 1 }, { ieung: 0.6, nieun: 1 }, { ieung: 1 }],
  LOWEND = -2.3, // 바닥에 닿은 쪽 끝. 여기부터 들어야 획이 반듯해진다
  // 획을 들어 올리는 차례: [시각, 들린 정도]. 두 번은 조금 내려앉았다가 다시 든다
  RAISE = [
    [0.75, 0],
    [1.25, 0.34],
    [1.55, 0.27],
    [2.15, 0.7],
    [2.5, 0.64],
    [3.15, 1],
  ];
const along = (list, t) => {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    const [[a, p], [b, q]] = [list[i - 1], list[i]];
    if (t < b) return p + (q - p) * ease((t - a) / (b - a));
  }
  return list.at(-1)[1];
};
export const faceAt = depth => LIP + depth * TRAVEL;

const at = (...p) => hands(...p),
  base = { roll: 0, look: 0, nod: 0, turn: 0, shrug: 0, grip: 0, gx: 0.3, gy: 0.5, cross: 0 };
// 머리가 크고 팔다리가 짧다. 헬멧이 획을 뚫지 않으려면 등질 때는 윗몸을 세우고, 밀 때는 고개를 옆으로 돌려야 한다
export const BUILD = { leg: 0.234, sole: 0.085, low: 0.095, high: 0.33, step: 0.2 };
export const POSES = {
  lean: { ...base, y: 0.295, lean: -0.13, look: 0.1, nod: 0.12, turn: -0.12, wide: 0.068, ahead: 0.09, cross: 0.6, ...at(0.0, -0.225, 0.05) },
  sit: { ...base, y: 0.095, lean: -0.1, nod: 0.05, wide: 0.085, ahead: 0.19, ...at(-0.01, -0.13, 0.18) },
  brace: { ...base, y: 0.23, lean: 0.05, shrug: 0.03, look: 1.1, nod: -0.05, grip: 1, gx: 0.3, gy: 0.38, wide: 0.13, ahead: 0.13, ...at(0.2, -0.08, -0.08) },
  arch: { ...base, y: 0.29, lean: -0.4, shrug: 0.03, nod: -0.5, wide: 0.09, ahead: 0.02, ...at(0.14, 0.15, 0.12) },
  flail: { ...base, y: 0.28, lean: 0.7, shrug: 0.02, nod: 0.3, wide: 0.1, ahead: 0.04, ...at(0.16, 0.09, 0.08) },
  fours: { ...base, y: 0.18, lean: 1.15, nod: 0.6, wide: 0.1, ahead: -0.17, ...at(0.05, -0.115, 0.13) },
  seat: { ...base, y: 0.095, lean: -0.36, nod: -0.25, shrug: 0.02, wide: 0.15, ahead: 0.18, ...at(0.09, -0.19, -0.12) },
  dazed: { ...base, y: 0.095, lean: 0.1, nod: 0.5, shrug: -0.02, wide: 0.15, ahead: 0.18, ...at(0.02, -0.15, 0.13) },
  rise: { ...base, y: 0.23, lean: 0.6, nod: 0.25, wide: 0.11, ahead: 0, ...at(-0.02, -0.18, 0.11) },
  run: { ...base, y: 0.29, lean: 0.3, nod: -0.05, wide: 0.06, ahead: 0, ...at(0.03, -0.1, 0.16) },
  coil: { ...base, y: 0.25, lean: 0.26, look: 1.2, nod: 0.02, shrug: 0.02, turn: Math.PI, grip: 1, gx: 0.24, gy: 0.42, wide: 0.09, ahead: -0.07, ...at(0, 0, 0.2) },
  heave: { ...base, y: 0.215, lean: 0.66, look: 1.6, nod: -0.02, shrug: 0.02, turn: Math.PI, grip: 1, gx: 0.25, gy: 0.36, wide: 0.11, ahead: -0.19, ...at(0, 0, 0.2) },
  knees: { ...base, y: 0.26, lean: 0.72, nod: 0.25, wide: 0.11, ahead: 0.05, ...at(0.0, -0.19, 0.1) },
  stand: { ...base, y: 0.315, lean: 0, wide: 0.07, ahead: 0, ...at(0.035, -0.235, 0.03) },
  inhale: { ...base, y: 0.325, lean: -0.16, shrug: 0.045, nod: -0.4, wide: 0.075, ahead: 0, ...at(0.09, -0.2, -0.05) },
  slump: { ...base, y: 0.295, lean: 0.42, shrug: -0.03, nod: 0.75, wide: 0.075, ahead: 0.02, ...at(0.01, -0.235, 0.05) },
}; // prettier-ignore
// 획을 받칠 때. 팔이 짧고 머리가 커서, 헬멧은 획 앞에 두고 두 손만 뒤로 돌려 밑을 받친다
export const LIFT = {
  hold: { ...base, y: 0.315, lean: 0.3, nod: 0.34, wide: 0.095, ahead: 0, shrug: 0.075, ...at(0.1, 0.1, -0.05) },
  sit: { ...base, y: 0.095, lean: 0.3, nod: 0.12, wide: 0.12, ahead: 0.2, ...at(-0.02, -0.16, 0.15) },
  brace: { ...base, y: 0.3, lean: 0.44, nod: 0.66, wide: 0.13, ahead: 0.0, shrug: 0.1, ...at(0.1, 0.1, -0.05) },
  slump: { ...base, y: 0.305, lean: 0.36, nod: 0.72, wide: 0.1, ahead: 0.0, shrug: 0.065, ...at(0.1, 0.1, -0.05) },
  coil: { ...base, y: 0.26, lean: 0.12, nod: 0.05, look: 0.5, turn: Math.PI, wide: 0.12, ahead: -0.07, shrug: 0.03, ...at(0.04, 0.2, 0.1) },
  heave: { ...base, y: 0.29, lean: 0.42, nod: -0.2, look: 0.7, turn: Math.PI, wide: 0.13, ahead: -0.17, shrug: 0.05, ...at(0.04, 0.2, 0.1) },
}; // prettier-ignore
export const HOLD = 0.39;
const // 받치고 선 자리(z)
  SEAT = 0.27, // 밑에 앉은 자리
  GAP = { push: 0.33 };
// 처음 들켰을 때의 차례(초). 0은 종이가 옆으로 선 순간이고, 0.6초쯤 뒤에 다 돌아온다
export const FOUND = { notice: 1.5, stare: 3.1, up: 4.3, peek: 6.1, over: 7.4 };

export function createHero(kind = 'wide') {
  const body = createBody(LIFT.sit, BUILD);
  body.z = SEAT;
  body.tip = 0;
  body.plant();
  const hero = {
    body,
    state: 'sit',
    t: 0,
    depth: 0, // 단추가 뒤로 밀려 나온 정도
    near: false,
    held: false,
    shake: 0, // 단추에 전해지는 떨림. 앞면의 단추도 함께 떤다
    presses: 0, // 눌린 횟수
    chalked: 0, // 판에 적은 횟수
    tired: 0, // 0은 기운찬 것, 1은 녹초
    sounds: [],
    prop: 0, // 막대를 괴어 놓은 정도
    sway: createSway(), // 큰 글자의 획마다 흔들리고 처진 정도. 앞면도 이대로 움직인다
    // 다른 탭에 가면 손을 놓고, 획 밑에 앉아 헬멧으로 받친 채 존다(slack.js)
    nap: { z: SEAT, pose: t => ({ ...LIFT.sit, nod: 0.5 + Math.sin(t * 2) * 0.09, roll: 0.05 }) },
    kind, // 구도
    heap: false, // 다시 켠 아침이라 글자가 누워 있다
    risen: { i: 0, ieung: 0, nieun: 0, bar: 0 }, // 저마다 일으켜 세운 정도
    rope: 0, // 줄을 당긴 길이
    slung: 1, // 줄이 천장 위로 걷힌 정도
    // 누워 있던 획이 지금 어디까지 왔는가. ㅁ과 다리는 파란 획과 함께 선다
    lying: id => between(FALLEN.opening[hero.kind][id], hero.heap ? (hero.risen[id] ?? hero.risen.bar) : 1),
    bag: null, // 메고 있거나 던지는 중인 가방: { x, y, z, turn, tilt }. 없으면 제자리에 놓여 있다
  };
  let clock = 0,
    speed = 0,
    aim = 0,
    side = 1, // 커서가 있는 쪽
    high = 0.5,
    forward = 1, // 앞으로 엎어지면 1, 엉덩방아면 -1
    heaves = 0,
    done = 0,
    calm = 0, // 아무 일 없이 지난 시간
    met = false, // 한 번이라도 들켰다
    fall = 0, // 사다리를 내려오는 빠르기
    before = 0, // 어느 자세에서 쉬고 있었는가
    wedge = 0; // 막대를 괴려는가
  const grips = [0, 0], // 두 손이 획의 밑에 닿은 정도
    held = [{ k: 0 }, { k: 0 }]; // 줄이나 바닥의 획을 쥔 손
  hero.hands = held;

  const enter = state => {
    hero.state = state;
    hero.t = 0;
    hero.sounds.push({ state, who: hero });
    if (state === 'chalk') done = heaves = before = 0;
    body.slip = 0;
    body.stride = 0.17;
  };
  const settled = {},
    // 줄이나 바닥의 획을 쥔다
    grab = (i, x, y, z, dt, open = false) => {
      const h = held[i],
        f = h.k > 0.9 ? 1 : Math.min(1, dt * 26);
      if (h.k < 0.05) Object.assign(h, { x, y, z });
      for (const [key, to] of [['x', x], ['y', y], ['z', z]]) h[key] += (to - h[key]) * f; // prettier-ignore
      Object.assign(h, { k: Math.min(1, h.k + dt * 9), open, palm: 0, used: true });
    };
  const wants = [0, 0];
  // 획의 밑을 받친다. 한 손만 받칠 수도 있다
  const lift = (left = 1, right = 1) => ((wants[0] = left), (wants[1] = right)),
    stay = (dt, z = HOLD, most = 1.4) => (glide(body, 'z', z, dt, 8, most), glide(body, 'x', 0, dt, 8, most)),
    back = (gap, dt, fast = 6, most = 1) => glide(body, 'z', faceAt(hero.depth) + gap, dt, fast, most),
    breath = (rate, size) => Math.sin(clock * rate) * size;
  // 받친 채로 한숨. 어깨가 올라갔다가 툭 떨어지고 고개와 한 팔이 꺾인다. 끝나면 true
  const sigh = t => {
    if (t < 0.12) return false; // 정말 갔나, 한 박자 굳어 있다
    if (t < 0.8) return (body.set({ ...LIFT.hold, y: 0.325, lean: 0.2, nod: -0.12, shrug: 0.09 }), false);
    if (t < 2.4)
      (lift(1, 0),
        body.set({
          ...LIFT.slump,
          rx: 0.0,
          ry: -0.235,
          rz: 0.06,
          nod: LIFT.slump.nod + Math.sin((t - 0.8) * 5) * 0.08 * Math.exp(-(t - 0.8) * 1.6),
        }));
    return t >= 2.4;
  };

  // 등에 멘 가방. on이 1이면 등에 있고, 0이면 놓을 자리에 있다
  function strap(on) {
    const back = 0.165,
      s = Math.sin(body.now.turn),
      c = Math.cos(body.now.turn),
      mix = (a, b) => b + (a - b) * on;
    hero.bag = {
      x: mix(body.x - s * back, BAG.x),
      y: mix(body.hip() + body.hop + body.up + 0.01, 0) + Math.sin(on * Math.PI) * 0.16,
      z: mix(body.z - c * back, BAG.z),
      turn: mix(body.now.turn + Math.PI, 0.35),
      tilt: -body.now.lean * on,
    };
  }
  const play = {
    hold(t, dt) {
      const round = t % 15,
        p = LIFT.hold;
      lift();
      body.set({ ...p, shrug: p.shrug + breath(1.9, 0.008), y: p.y + breath(1.9, 0.004), nod: p.nod + breath(1.9, 0.03) });
      // 한 손으로 버티며 이마를 닦는다
      if (round > 3.4 && round < 5.3) {
        const wipe = Math.sin((round - 3.4) * 7) * 0.045;
        lift(1, 0);
        body.set({ nod: 0.2, look: 0.1 - wipe, roll: 0.07, rx: -0.01 + wipe, ry: 0.2, rz: 0.12 });
      }
      // 그림이 있는 쪽을 가만히 본다. 고개가 조금 기운다
      if (round > 7.5 && round < 12) body.set({ look: 1.1, nod: -0.05, roll: -0.03 });
      stay(dt);
      if (grips[0] > 0.9) wedge = 0;
      if (hero.chalked < hero.presses && calm > 1.5 && t > 0.8) return enter('chalk');
      if (calm > 24) enter('sit');
    },
    // 앉으면 키가 꼭 획의 밑변에 맞는다. 헬멧으로 받치고 손을 쉰다
    sit(t, dt) {
      const p = LIFT.sit;
      if (t < 0.5) lift(); // 헬멧이 닿을 때까지는 손을 떼지 않는다
      body.set({ ...p, shrug: breath(1.6, 0.008), look: 0.95 + breath(0.5, 0.05), nod: p.nod + breath(1.6, 0.012) });
      stay(dt, SEAT, 0.8);
    },
    brace(t, dt) {
      const look = side * 0.95,
        nod = clamp((0.6 - high) * 0.3, -0.2, 0.35);
      lift();
      body.set({ look, nod });
      if (t < 0.1) return; // 고개가 먼저 홱 돈다
      if (t - dt < 0.1) body.stride = 0.1;
      const k = Math.min(1, t / 2.5), // 오래 버틸수록 더 떤다
        p = LIFT.brace;
      hero.shake = 0.25 + k * 0.4;
      body.set({ ...p, look: t < 0.9 ? look : look * 0.5, nod: t < 0.9 ? nod : p.nod, shrug: p.shrug + tremble(clock, 0.006 + k * 0.005), y: p.y - k * 0.012 + tremble(clock, 0.004, 0.8), roll: tremble(clock, 0.012 + k * 0.012, 0.5) }); // prettier-ignore
      stay(dt, HOLD, 3);
      if (!hero.near && t > 0.5) enter('sigh');
    },
    fly(t, dt) {
      const facing = forward > 0 ? 0 : Math.PI;
      body.vz *= Math.exp(-dt * (t < 0.12 ? 0.6 : 3.2));
      body.vx *= Math.exp(-dt * 3);
      if (t < 0.12) {
        // 엉덩이가 먼저 떠밀리고 윗몸과 머리는 뒤에 남는다
        body.set({ ...POSES.arch, turn: facing, lean: POSES.arch.lean * forward, nod: POSES.arch.nod * forward });
        body.slip = 1;
        return;
      }
      body.slip = 0;
      body.stride = 0.09;
      const a = t * 22;
      if (t < 0.55) {
        body.set({
          ...POSES.flail,
          turn: facing,
          lean: forward > 0 ? 0.75 : -0.5,
          nod: forward > 0 ? 0.2 : -0.4,
          roll: Math.sin(t * 15) * 0.22,
        });
        body.set({ ly: Math.sin(a) * 0.2, lz: Math.cos(a) * 0.2, ry: -Math.sin(a) * 0.2, rz: -Math.cos(a) * 0.2 });
      } else enter('down');
    },
    down(t, dt) {
      body.slip = 0.8;
      body.vz *= Math.exp(-dt * 9);
      body.vx *= Math.exp(-dt * 9);
      const wait = 0.75 + hero.tired * 0.7,
        facing = forward > 0 ? 0 : Math.PI,
        dizzy = Math.sin(t * 9) * 0.22 * Math.exp(-t * 1.2);
      if (t < wait) {
        body.set({ ...(forward > 0 ? POSES.fours : t < 0.32 ? POSES.seat : POSES.dazed), turn: facing });
        body.set({ look: dizzy });
        return;
      }
      // 단추부터 돌아보고, 그다음 일어난다
      body.set({ ...POSES.rise, turn: forward > 0 ? 0.9 : facing, look: forward > 0 ? 1.3 : 0, nod: -0.1 });
      if (t > wait + 0.42) enter('run');
    },
    run(t, dt) {
      const far = Math.hypot(body.x, body.z - faceAt(hero.depth) - GAP.push);
      if (far < 0.5) lift(0.6, 0.6);
      body.stride = 0.115;
      body.set({ ...POSES.run, turn: Math.PI + clamp(-body.x, -1, 1) * -0.9 });
      if (hero.tired > 0.6) body.set({ lean: 0.45, nod: 0.35, ...at(0.01, -0.22, 0.05) });
      back(GAP.push, dt, 9, 2.6 - hero.tired);
      glide(body, 'x', 0, dt, 9, 2.6 - hero.tired);
      if (far < 0.12 && t > 0.2) {
        heaves = 0;
        enter('push');
      }
    },
    push(t, dt) {
      body.stride = 0.11;
      lift();
      back(GAP.push, dt, 12, 3);
      glide(body, 'x', 0, dt);
      const { coil, heave } = LIFT;
      if (hero.held) {
        // 누르고 있으면 아무리 밀어도 꿈쩍하지 않는다. 발만 헛돈다
        heaves = 0;
        hero.t = 0;
        hero.shake = 0.8;
        const slide = (clock * 2.4) % 1;
        body.set({ ...heave, look: heave.look * side, ahead: -0.1 - slide * 0.09, y: heave.y - slide * 0.012 + tremble(clock, 0.004), shrug: heave.shrug + tremble(clock, 0.007), nod: heave.nod + tremble(clock, 0.03, 0.5) }); // prettier-ignore
        return;
      }
      if (aim > 0) {
        const beat = 0.62 + hero.tired * 0.34,
          count = Math.floor(t / beat),
          k = (t % beat) / beat;
        // 몸을 낮췄다가, 다리를 펴며 온몸으로 밀어 올린다
        const now = k < 0.52 ? coil : heave;
        body.set({ ...now, look: now.look * side });
        hero.shake = k > 0.6 ? 0.5 : 0;
        if (k >= 0.6 && heaves <= count) {
          heaves = count + 1;
          aim = aim > 0.25 ? aim - (hero.tired > 0.5 ? 0.15 : 0.2) : 0;
          hero.sway.kick(aim ? -0.16 : 0.22, side); // 한 번 밀 때마다 글자가 들썩이고, 들어맞을 때 덜컹한다
          hero.sounds.push({ event: aim ? 'heave' : 'shut', who: hero });
        }
        done = 0;
        return;
      }
      body.set({ ...heave, look: heave.look * side, shrug: heave.shrug + tremble(clock, 0.004) });
      done += dt;
      if (done > 0.5) enter(hero.near ? 'brace' : hero.tired > 0.55 ? 'pant' : 'sigh');
    },
    sigh(t, dt) {
      lift();
      if (hero.near) return enter('brace');
      stay(dt);
      if (sigh(t)) enter('hold');
    },
    pant(t, dt) {
      lift();
      if (hero.near && t > 0.8) return enter('brace');
      const heavy = Math.sin(t * 7.5),
        p = LIFT.slump;
      body.set({ ...p, y: p.y + heavy * 0.012, shrug: p.shrug + heavy * 0.022, nod: 0.45 - heavy * 0.12, lean: p.lean - heavy * 0.05 });
      stay(dt);
      if (t > 3.4) enter('sigh');
    },
    // 분필로 눌린 횟수를 적고 돌아온다
    chalk(t, dt) {
      if (hero.near && t > 0.25) return enter(Math.abs(body.x) > 0.3 ? 'run' : 'brace');
      // 막대를 괴고, 버티는지 한 번 보고 간다
      if (t < 1.1) {
        wedge = 1;
        lift(t < 0.55 ? 1 : 0, 0);
        body.set({ ...LIFT.hold, look: 0.7, nod: 0.3, roll: 0.05, lx: 0.16, ly: 0.05, lz: 0.02, rx: 0.02, ry: -0.18, rz: 0.12 });
        if (t > 0.55) (body.set({ ...POSES.stand, look: 0.9, nod: 0.1 }), stay(dt, 0.66));
        before = t;
        return;
      }
      const column = Math.floor((PAST + hero.chalked) / 5) % 9,
        spot = BOARD.x + ((90 + column * 104) / 1024 - 0.5) * BOARD.w - 0.15, // 적을 자리가 오른손 앞에 온다
        there = Math.abs(body.x - spot) < 0.08;
      body.stride = 0.16;
      if (!there && !done) {
        glide(body, 'x', spot, dt, 5, 1.45);
        glide(body, 'z', 1.05, dt, 5, 0.8);
        body.set({ ...POSES.stand, turn: -Math.PI / 2 + 0.1, nod: 0.12 });
        before = t;
        return;
      }
      glide(body, 'x', spot, dt, 5, 0.6);
      glide(body, 'z', BOARD.z + 0.18, dt, 5, 0.8);
      const s = t - before,
        stroke = 0.42;
      body.set({ ...POSES.stand, turn: Math.PI, nod: -0.12, y: 0.325 });
      if (s < 0.6) return;
      const left = hero.presses - hero.chalked,
        k = ((s - 0.6) % stroke) / stroke;
      if (left > 0) {
        body.set({ y: 0.33, rx: 0.02, ry: 0.225 - k * 0.06, rz: 0.14, look: -0.3, nod: -0.3 });
        const count = Math.floor((s - 0.6) / stroke) + 1;
        if (k > 0.75 && done < count) {
          done = count;
          hero.chalked++;
          hero.sounds.push({ event: 'chalk', who: hero });
        }
        if (left > 1 || done < count) heaves = s;
        return;
      }
      // 적은 것을 한 번 바라보고 돌아온다
      const rest = s - heaves;
      if (rest < 0.9) return body.set({ lean: -0.06, nod: -0.05, ...at(0.04, -0.23, 0.03) });
      done = 0;
      heaves = 0;
      enter('back');
    },
    back(t, dt) {
      if (hero.near) return enter('run');
      glide(body, 'z', Math.abs(body.x) > 0.5 ? 1.05 : 0.62, dt, 4, 0.9);
      body.stride = 0.15;
      body.set({ ...POSES.stand, turn: Math.PI / 2 - 0.1, nod: 0.16 });
      if (glide(body, 'x', 0, dt, 5, 1.6) < 0.06) enter('hold');
    },
    come(t, dt) {
      if (body.up > 0 || t < WAIT) {
        if (t > WAIT) fall = Math.min(6, fall + dt * 8);
        body.up = Math.max(0, body.up - fall * dt);
        // 사다리는 벽 쪽으로 기울었다
        const rail = y => LADDER.x + y * 0.166,
          shake = Math.sin(clock * 34) * 0.012;
        body.x = rail(body.up + 0.35) - 0.25;
        body.z = LADDER.z + shake;
        body.vx = body.vz = 0;
        body.plant();
        body.set({
          ...POSES.stand,
          turn: Math.PI / 2,
          y: 0.27,
          wide: 0.13,
          ahead: 0.08,
          nod: -0.1,
          look: t < WAIT ? 0 : -0.5,
          shrug: 0.03,
        });
        body.hands = [-1, 1].map(k => ({ x: rail(body.up + 0.62), y: body.up + 0.62, z: LADDER.z + k * 0.23, k: 1 }));
        strap(1);
        if (body.up) return;
        // 쿵
        before = t;
        body.hands = null;
        body.speed.nod += 9;
        hero.sounds.push({ event: 'land', who: hero });
        return;
      }
      const s = t - before;
      if (s < 0.95) {
        body.slip = 0.8;
        body.vx = -0.5 * Math.exp(-s * 6);
        body.set({ ...(s < 0.3 ? POSES.seat : POSES.dazed), turn: 0.2, look: Math.sin(s * 9) * 0.3 * Math.exp(-s) });
        return strap(1);
      }
      body.slip = 0;
      if (!done) {
        const far = Math.hypot(body.x - BAG.x - 0.3, body.z - 1.62);
        if (s < 1.25)
          body.set({ ...POSES.rise, turn: -1.2 }); // 늦었다
        else {
          body.stride = 0.11;
          body.set({ ...POSES.run, turn: -1.5 });
          glide(body, 'x', BAG.x + 0.3, dt, 9, 2.5);
          glide(body, 'z', 1.62, dt, 9, 1.6);
        }
        strap(1);
        if (far < 0.12) ((done = t), hero.sounds.push({ event: 'bag', who: hero }));
        return;
      }
      // 가방을 벗어 던지면서 벌써 단추를 보고 있다
      const k = Math.min(1, (t - done) / 0.36);
      glide(body, 'x', BAG.x - 0.1, dt, 9, 1.4);
      body.set({ ...POSES.run, turn: -1.9, rx: 0.12, ry: -0.05, rz: 0.1 });
      strap(1 - k);
      if (k < 1) return;
      hero.bag = null;
      done = heaves = before = 0;
      aim = HALF;
      enter(hero.heap ? 'rope' : 'run');
    },
    // 줄로 달려가 온몸으로 매달린다. 한 번 당길 때마다 벽 너머의 획이 조금씩 일어선다
    rope(t, dt) {
      const far = Math.hypot(body.x - GRAB, body.z - ROPE.z);
      if (!done && far > 0.1) {
        body.stride = 0.115;
        body.set({ ...POSES.run, turn: Math.atan2(GRAB - body.x, ROPE.z - body.z) });
        glide(body, 'x', GRAB, dt, 9, 3.3);
        glide(body, 'z', Math.abs(body.x - GRAB) > 1.2 ? 1.5 : ROPE.z, dt, 9, 1.8);
        before = t;
        return;
      }
      done = 1;
      glide(body, 'x', GRAB, dt);
      glide(body, 'z', ROPE.z, dt);
      const s = t - before - 0.25,
        n = Math.floor(s / BEAT),
        k = clamp((s - n * BEAT) / BEAT, 0, 1);
      body.stride = 0.16;
      // 다 세웠다. 고개를 들어 한 번 보고, 줄을 놓고 돌아간다
      if (n >= PULLS.length) {
        const rest = s - PULLS.length * BEAT;
        body.set({ ...POSES.stand, turn: -Math.PI / 2 - 0.35, nod: -0.4, lean: -0.05 });
        if (rest > 0.55) enter('under');
        return;
      }
      if (s < 0) {
        body.set({ ...POSES.stand, turn: -Math.PI / 2, y: 0.33, nod: -0.5 });
        for (const i of [0, 1]) grab(i, ROPE.x, 0.79 - i * 0.09, ROPE.z, dt);
        return;
      }
      // 높이 잡고(0~.3) 몸무게로 끌어내린다(.3~1)
      const pull = ease(clamp((k - 0.28) / 0.62, 0, 1)),
        was = n ? PULLS[n - 1] : {};
      hero.rope = (n + pull) * 0.42;
      for (const [id, to] of Object.entries(PULLS[n]))
        hero.risen[id] = Math.max(hero.risen[id], (was[id] ?? 0) + (to - (was[id] ?? 0)) * pull);
      for (const i of [0, 1])
        grab(
          i,
          ROPE.x + (i ? 0.012 : -0.012),
          0.79 - i * 0.09 - (k < 0.28 ? 0.42 * (1 - ease(k / 0.28)) * (n ? 1 : 0) : pull * 0.42),
          ROPE.z,
          dt,
        );
      body.set({
        ...POSES.stand,
        turn: -Math.PI / 2,
        y: 0.335 - pull * 0.13,
        lean: 0.02 - pull * 0.3,
        nod: -0.5 + pull * 0.35,
        wide: 0.11,
        ahead: 0.02 + pull * 0.09,
        shrug: 0.03 - pull * 0.02,
      });
      if (k > 0.28 && heaves <= n) {
        heaves = n + 1;
        hero.sounds.push({ event: 'pull', who: hero });
      }
      // 제자리에 닿으면 툭
      for (const id of ['i', 'ieung'])
        if (hero.risen[id] > 0.995 && !settled[id]) {
          settled[id] = true;
          hero.sway.jolt(id);
          hero.sounds.push({ event: 'set', who: hero });
        }
    },
    // 바닥에 누운 파란 획의 낮은 쪽 끝을 쥐고, 세 번 만에 ㅁ까지 들어 올린다. 그다음은 늘 하던 일이다
    under(t, dt) {
      const face = faceAt(hero.depth);
      if (!done || done === 1) {
        const far = Math.hypot(body.x - LOWEND, body.z - face - 0.36);
        body.stride = 0.115;
        body.set({ ...POSES.run, turn: Math.atan2(LOWEND - body.x, face + 0.36 - body.z) });
        glide(body, 'x', LOWEND, dt, 9, 2.8);
        glide(body, 'z', Math.abs(body.x - LOWEND) > 0.7 ? 1.4 : face + 0.36, dt, 9, 1.8);
        before = t;
        if (far < 0.1) ((done = 2), (heaves = 0));
        return;
      }
      const s = t - before,
        up = along(RAISE, s),
        low = 1 - up,
        strain = s > 0.75 && s < 3.15 ? 1 : 0,
        { coil, heave } = LIFT;
      hero.risen.bar = up;
      hero.shake = strain * 0.7;
      glide(body, 'x', LOWEND, dt);
      glide(body, 'z', face + 0.32 + low * 0.04, dt);
      body.set({ ...heave, y: coil.y + 0.03 - low * 0.125, lean: 0.3 + low * 0.7, nod: 0.05 + low * 0.3 - strain * 0.12, look: 0, ahead: -0.12 - low * 0.06, wide: 0.13, shrug: 0.03 + tremble(clock, 0.006 * strain) }); // prettier-ignore
      // 손이 놓인 자리의 획의 밑변
      const { x, y, tilt } = hero.sway.strokes.bar,
        { h } = LAYOUTS[hero.kind].strokes.bar;
      for (const i of [0, 1]) {
        const at = body.x + (i ? 0.15 : -0.15),
          u = -at - x;
        grab(i, at, Math.max(0.05, UNDER + h / 2 + y - (h / 2) * Math.cos(tilt) - u * Math.sin(tilt)), face + 0.01, dt, up > 0.25);
      }
      const beat = [0.8, 1.6, 2.55].filter(v => s > v).length;
      if (heaves < beat) {
        heaves = beat;
        hero.sounds.push({ event: 'raise', who: hero });
      }
      if (s < 3.3) return;
      hero.heap = false;
      done = heaves = before = 0;
      aim = HALF;
      hero.sway.kick(0.3, side);
      enter('push');
    },
    // 앉아 있다가 들켰다: 정적 → 고개만 돌려 이쪽을 본다 → 벌떡 → 열심히 버티는 척 → 흘끔 → 한숨
    found(t, dt) {
      const F = FOUND;
      if (t < F.notice) return body.set({ ...LIFT.sit, look: 0.95 });
      if (t < F.up) {
        body.set({ ...LIFT.sit, look: 0.05, nod: 0.02, shrug: 0.02 });
        if (t > F.stare) body.set({ look: -0.75, nod: 0.1 }); // 못 본 척 딴 데를 본다
        return;
      }
      if (t - dt < F.up) body.stride = 0.1;
      lift();
      const show = Math.sin(t * 5);
      hero.shake = 0.3;
      const p = LIFT.brace;
      body.set({ ...p, look: -0.8, nod: 0.35, y: p.y + show * 0.01, shrug: p.shrug + tremble(clock, 0.012), roll: tremble(clock, 0.02, 0.5) }); // prettier-ignore
      stay(dt, HOLD, 3);
      if (t > F.peek) body.set({ look: 0.05, nod: 0, y: p.y, roll: 0, shrug: 0.02 });
      if (t > F.peek + 0.75) body.set({ look: -0.8, nod: 0.3 });
      if (t > F.over) enter(hero.near ? 'brace' : 'sigh');
    },
  };

  hero.on = (name, value) => {
    if (name === 'move') {
      if (value.x > 0.1) side = 1;
      if (value.x < -0.6) side = -1;
      high = value.y;
    } else if (name === 'near') {
      hero.near = true;
      calm = 0;
      if (['hold', 'sigh', 'sit'].includes(hero.state) || (hero.state === 'found' && hero.t > FOUND.up)) enter('brace');
    } else if (name === 'leave') hero.near = false;
    else if (name === 'release') hero.held = false;
    else if (name === 'press') {
      hero.held = true;
      hero.presses++;
      hero.tired = Math.min(1, hero.tired + 0.13);
      calm = 0;
      if (hero.heap) return void hero.sway.kick(0.5, side); // 세우는 일은 끊기지 않는다
      aim = HALF;
      done = 0;
      heaves = 0;
      wedge = 0; // 괴어 둔 막대는 튕겨 나간다
      hero.sway.kick(1, side);
      if (hero.state === 'come') return; // 아직 받칠 사람이 없다
      const gap = body.z - faceAt(hero.depth),
        close = gap < 0.72 && Math.abs(body.x) < 1.85;
      if (!close && ['down', 'fly'].includes(hero.state)) return; // 이미 나가떨어져 있다
      forward = Math.cos(body.now.turn) > 0 ? 1 : -1;
      if (close) {
        enter('fly');
        // 마찰을 빼고 1.1쯤 날아간다. 방 끝에 가까우면 덜 간다
        body.vz = Math.min(5.2, Math.max(0.6, FAR - body.z) / 0.3);
        body.vx = (body.x || side * 0.12) * 1.5;
        body.vh = 1.15;
        body.speed.nod -= 9 * forward;
        body.tip = 0;
      } else {
        // 멀리서 보고 펄쩍 뛰더니 달려온다
        body.vh = 1.1;
        enter('run');
      }
    }
  };
  // 뒤집혔다. 처음에는 긴 정적이 있고, 다음부터는 하던 일을 계속한다
  hero.flipped = () => {
    if (met || hero.held || !['sit', 'hold'].includes(hero.state)) return (met = true);
    met = true;
    enter('found');
  };
  // 출근한다. 받칠 사람이 없어 단추는 밀려 나와 있다
  hero.arrive = (heap = false) => {
    met = true;
    hero.heap = heap;
    if (heap) hero.slung = 0;
    body.up = TOP;
    fall = 0;
    hero.depth = aim = HALF;
    hero.tired = 0.75;
    enter('come');
    play.come(0, 0);
    Object.assign(body.now, body.to);
  };
  // 앞면만 볼 때는 앉아서 쉰다
  hero.alone = () => {
    if (!met && hero.state === 'hold') enter('sit');
  };
  hero.step = dt => {
    hero.t += dt;
    clock += dt;
    hero.shake = 0;
    if (!hero.near) calm += dt;
    hero.tired = Math.max(0, hero.tired - dt * 0.02);
    const pressed = hero.held || (hero.state === 'fly' && hero.t < 0.12),
      w = pressed ? 58 : 26,
      to = pressed ? 1 : aim;
    speed += (w * w * (to - hero.depth) - 1.5 * w * speed) * dt;
    hero.depth = clamp(hero.depth + speed * dt, 0, 1.07);
    wants[0] = wants[1] = 0;
    for (const h of held) h.used = false;
    play[hero.state](hero.t, dt);
    hero.prop += clamp(wedge - hero.prop, -dt * 5, dt * 3.4);
    hero.sway.step(dt, hero.heap ? 0 : clamp(hero.depth * 1.4, 0, 1), side);
    if (hero.heap)
      for (const [id, s] of Object.entries(hero.sway.strokes)) {
        const lay = hero.lying(id);
        for (const key of ['x', 'y', 'tilt']) s[key] += lay[key];
      }
    // 놓은 줄은 천장 위로 걷힌다
    if (hero.slung < 1 && (!hero.heap || hero.state === 'under')) hero.slung = Math.min(1, hero.slung + dt * 0.9);
    body.tip *= Math.exp(-dt * 2);
    // 가까운 쪽으로 돈다
    const spin = body.to.turn - body.now.turn;
    if (Math.abs(spin) > Math.PI) body.now.turn += Math.sign(spin) * Math.PI * 2;
    body.step(dt);
    // 서 있으면 헬멧이 획에 걸린다. 앉으면 밑으로 들어갈 수 있다
    const { bar } = hero.sway.strokes,
      face = faceAt(hero.depth),
      under = body.hip() + body.hop + body.up + 0.65 * Math.cos(body.now.lean) < UNDER + 0.05,
      wall = Math.abs(body.x) > REACH || under ? 0.2 : face + 0.17 - 0.283 * Math.sin(body.now.lean) * Math.cos(body.now.turn);
    if (body.z < wall) {
      body.z = hero.state === 'fly' ? wall : body.z + (wall - body.z) * Math.min(1, dt * 18);
      body.vz = Math.max(0, body.vz);
    }
    // 두 손이 획의 밑에 붙는다. 사다리에서는 난간을 잡는다
    if (hero.state !== 'come' || !body.up) {
      const facing = Math.cos(body.now.turn) < 0 ? -1 : 1;
      wants.forEach((k, i) => (grips[i] += clamp(k - grips[i], -dt * 9, dt * 6)));
      body.hands = grips.map((k, i) =>
        k > 0.02 && held[i].k < 0.05
          ? { x: body.x * 0.5 + (i ? -1 : 1) * facing * 0.26, y: UNDER + bar.y, z: face - 0.01, k, open: true, palm: facing }
          : null,
      );
    }
    for (const [i, h] of held.entries()) {
      if (!h.used) h.k = Math.max(0, h.k - dt * 8);
      if (h.k > 0.02 && body.hands) body.hands[i] = h;
    }
    body.z = Math.min(FAR + 0.3, body.z);
  };
  return hero;
}
const REACH = 3.5; // 획의 반
