// 네 번째 장면의 연기. 하루 종일 일한 네 사람이 0과 요금판을 붙들고 있다가, 끝내 손을 놓는다. 화면과 상관없는 계산만 한다.
//   세 사람  층마다 한 명씩, 지렛대로 요금판을 들어 올린다. 들고 있는 동안에만 할인된 값이 보인다
//   주인공   밑이 둥근 커다란 0이 구르지 않게 붙들어 둔다. 놓으면 추에 끌려 네 사람만큼(4) 기운다
//   파업     그림 팻말을 들고 앞으로 나온다. 주인공이 가장 먼저 팻말을 접어 가방에 넣고, 혼자 0을 밀어 세운다
import { clamp, ease } from '../util.js';
import { hands, tremble } from '../worker/moves.js';
import { POSES } from './hero.js';
import { MOST, PLACES, START } from './price-letters.js';
import { begin, freeze, go, make, put, settle, toward } from './troupe.js';

const at = hands,
  BAR = { y: 0.15, z: 1 }, // 지렛대에서 손으로 잡는 자리. 바닥에서 잰다
  STAY = 0.84, // 지렛대 뒤에 서는 z
  SIT = 1.02, // 지렛대에 걸터앉는 z
  WALL = 0.44, // 팻말을 기대어 둔 z
  DEEP = 0.36, // 0의 두께 한가운데. 주인공이 붙드는 z
  FRONT = 0.67, // 밀 때 서는 z. 0보다 앞으로 나와야 헬멧이 옆구리에 걸리지 않는다
  STROKE = 0.25, // 한 번에 미는 만큼. 네 번 밀어야 한 사람이 준다
  HEAVY = [0.5, 0.75, 1.15], // 판의 무게. 비쌀수록 무겁다
  LATE = [0.1, 0.3, 0.55],
  LONG = 7.5; // 파업하는 시간
// 지렛대의 가운데를 들므로 판이 오르는 높이의 반만큼 든다
export const barAt = (h, row = 1) => BAR.y + (row / 2) * h;
export const FOUND = { stare: 1.1, up: 3.3, tire: 9.5 };

const P = {
  seat: { ...POSES.sit, y: 0.215, lean: 0.34, nod: 0.62, look: 0, wide: 0.1, ahead: 0.13, ...at(-0.035, -0.12, 0.14) },
  low: { ...POSES.stand, y: 0.165, lean: 0.62, nod: -0.15, wide: 0.12, ahead: 0.02 },
  mid: { ...POSES.stand, y: 0.2, lean: 0.06, nod: -0.15, wide: 0.13, ahead: 0.03 },
  high: { ...POSES.stand, y: 0.31, lean: -0.02, nod: -0.25, wide: 0.13, ahead: 0 },
  rest: { ...POSES.lean, y: 0.27, lean: 0.6, nod: -0.1, look: 0, turn: -Math.PI / 2, wide: 0.1, ahead: 0.13, cross: 0, ...at(0.06, -0.13, -0.14) }, // 0을 등지고, 접은 윗몸으로 둥근 옆구리를 떠받친다
  haul: { ...POSES.stand, y: 0.3, lean: 0.03, nod: 0.1, wide: 0.09, ahead: -0.19, shrug: 0.04, turn: Math.PI / 2 },
  march: { ...POSES.stand, y: 0.3, lean: -0.03, nod: -0.08, wide: 0.09, shrug: 0.02 },
  watch: { ...POSES.stand, y: 0.3, lean: 0.06, nod: 0.15 },
}; // prettier-ignore
// 한 번 미는 길의 어디쯤인가
const phase = count => (((-count / STROKE) % 1) + 1) % 1;
const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map(n => [n, a[n] + (b[n] - a[n]) * k]));

export function createUnion(kind = 'wide') {
  let S = PLACES[kind];
  const lifters = S.PLANS.map(({ x, up }, i) => {
      const who = make({ ...P.seat }, x, SIT, up);
      return Object.assign(who, { state: 'sit', i, h: 0, v: 0, tired: 0, slip: 0 });
    }),
    hero = Object.assign(make({ ...P.rest }, S.flank(0, 0.6) - 0.3, DEEP, S.base), { state: 'hold', i: 3 }),
    all = [...lifters, hero];
  const union = {
    kind,
    hero,
    lifters,
    all,
    annual: false,
    count: 0, // 0이 몇 사람만큼 기울었는가. 앞면의 0과 사람 수도 이 값을 그대로 쓴다
    speed: 0,

    mode: 'work', // work → strike → back → work
    t: 0, // 지금 형편이 된 뒤 지난 시간
    tired: 0.4, // 1이 되면 손을 놓는다. 이미 하루를 일했다
    strikes: 0,
    show: false, // 들켜서 시키지 않은 할인판까지 들어 보인다
    folded: 0, // 주인공이 팻말을 접은 정도. 2면 가방에 들어 있다
    near: false,
    push: [0, 0], // 사람 늘리기와 줄이기 단추가 뒤로 튀어나온 정도
    calm: 0,
    sounds: [],
    // 팻말. k는 손에 든 정도
    signs: all.map((_, i) => ({ x: S.LEAN[i], y: 0, z: WALL, tilt: -0.2, k: 0 })),
  };
  const { signs } = union,
    wanted = () => union.annual || union.show;
  let clock = 0,
    met = false,
    found = -1,
    doubt = 0, // 다 함께 외친 시간
    knocked = false; // 놓친 0이 옆 단추의 기둥에 부딪혔다

  const enter = (who, state) => {
    who.state = state;
    who.t = 0;
    union.sounds.push({ state, who });
  };
  const breath = (rate, size, shift = 0) => Math.sin(clock * rate + shift) * size,
    mode = to => ((union.mode = to), (union.t = 0)),
    // 하던 걸음을 멈춘다
    halt = ({ body }, dt) => {
      body.vx *= Math.exp(-dt * 9);
      body.vz *= Math.exp(-dt * 9);
    },
    planX = who => S.PLANS[who.i].x,
    // 손의 높이는 제가 선 층의 바닥에서 잰다
    grip = (who, i, x, y, z, dt, open) => put(who, i, x, y + who.body.up, z, dt, open),
    // 0을 붙들 때 서는 자리. y는 몸이 닿는 높이
    beside = (gap, y = 0.6) => S.flank(union.count, y) - gap,
    walk = (who, x, z, dt, most = 1.3) => {
      const far = go(who, x, z, dt, most);
      who.body.stride = 0.15;
      if (far > 0.14) who.body.set({ ...POSES.stand, turn: toward(who, x, z), lean: 0.14, nod: 0.2, ...at(0.03, -0.21, 0.04) });
      return far;
    };

  /* ---------- 요금판 ---------- */
  const bar = (who, dt) => {
    for (const s of [0, 1]) {
      const x = s ? -0.2 : 0.2; // 지렛대는 굴대 쪽이 낮다
      grip(who, s, planX(who) + x, barAt(who.h, S.BOARD.row) - (x * S.BOARD.row * who.h) / S.LEVER.long, BAR.z, dt);
    }
  };
  const actLifter = {
    // 막대에 걸터앉아 고개를 떨구고 있다
    sit(who, t, dt) {
      const { body, i } = who,
        far = go(who, planX(who), SIT, dt, 1.2),
        r = (t + i * 3.1) % 11;
      if (far > 0.1) body.set({ ...POSES.stand, turn: toward(who, planX(who), SIT) });
      else {
        body.set({ ...P.seat, turn: 0, shrug: breath(1.5, 0.014, i), nod: 0.62 + breath(1.5, 0.06, i) });
        // 어깨를 두드린다
        if (r > 6 && r < 8.4) body.set({ nod: 0.35, roll: 0.05, rx: -0.13, ry: 0.05 + Math.abs(Math.sin(t * 8)) * 0.05, rz: 0.08 });
        if (union.near) body.set({ nod: -0.1, shrug: 0.03 });
      }
      if (wanted() && t > LATE[i]) enter(who, 'grab');
    },
    // 막대를 넘어 서서 허리를 굽혀 잡는다
    grab(who, t, dt) {
      const far = go(who, planX(who), STAY, dt, 1.4);
      who.body.set({ ...P.low, turn: 0 });
      if (far < 0.06) bar(who, dt);
      if (t > 0.35 && far < 0.05) enter(who, 'lift');
      if (!wanted()) enter(who, 'sit');
    },
    // 역도: 가슴까지 훅, 한 번 멈췄다가 머리 위로
    lift(who, t, dt) {
      const { body, i } = who,
        heavy = HEAVY[i] * (0.8 + who.tired * 0.5);
      if (!wanted()) return enter(who, 'lower');
      const to = t < 0.45 * heavy + 0.15 ? 0.5 : t < 0.95 * heavy + 0.3 ? 0.46 : 1;
      who.v += ((to - who.h) * 13 - who.v) * Math.min(1, dt * (7 / heavy));
      who.h = clamp(who.h + who.v * dt, 0, 1.03);
      stance(who, dt);
      body.set({ shrug: 0.03 + tremble(clock + i, 0.006 * heavy), roll: tremble(clock + i, 0.018 * heavy, 0.4) });
      bar(who, dt);
      union.tired += dt * 0.012 * heavy;
      if (who.h > 0.97 && Math.abs(who.v) < 0.1) enter(who, 'hold');
    },
    // 들고 버틴다. 오래 들면 팔이 처지고, 할인된 값도 함께 처진다
    hold(who, t, dt) {
      const { body, i } = who,
        heavy = HEAVY[i];
      if (!wanted()) return enter(who, 'lower');
      who.tired = Math.min(1, who.tired + (dt * heavy) / 11);
      if (who.tired >= 1 && !who.slip) ((who.slip = 0.7), (who.tired = 0.35), union.sounds.push({ event: 'slip', who }));
      who.slip = Math.max(0, who.slip - dt);
      const to = who.slip ? 0.45 : 1 - ease(who.tired) * 0.24;
      who.v += ((to - who.h) * 11 - who.v) * Math.min(1, dt * 9);
      who.h = clamp(who.h + who.v * dt + tremble(clock + i, who.tired * 0.0012), 0, 1.03);
      stance(who, dt);
      body.set({
        shrug: 0.02 + tremble(clock + i, 0.004 + who.tired * 0.012),
        roll: tremble(clock + i, 0.008 + who.tired * 0.03, 0.4),
        nod: -0.25 + who.tired * 0.75,
      });
      bar(who, dt);
      union.tired += dt * 0.01 * heavy;
    },
    lower(who, t, dt) {
      who.v = Math.max(who.v - (5 + HEAVY[who.i] * 6) * dt, -3.4);
      who.h += who.v * dt;
      if (who.h <= 0) {
        who.h = who.v = 0;
        union.sounds.push({ event: 'clang', who });
        enter(who, 'pant');
      } else if (wanted() && who.h > 0.3) enter(who, 'lift');
      stance(who, dt);
      bar(who, dt);
    },
    // 무릎을 짚고 헐떡인다
    pant(who, t, dt) {
      who.body.set({ ...POSES.knees, turn: 0, shrug: Math.sin(t * 8) * 0.02, lean: 0.62 + Math.sin(t * 8) * 0.05 });
      who.tired = Math.max(0, who.tired - dt * 0.48);
      if (wanted()) return t > 0.3 && enter(who, 'grab');
      if (t > 1.4 + who.i * 0.3) enter(who, 'sit');
    },
    /* 파업 */
    // 놓은 판을 돌아보지 않고 팻말을 가지러 간다
    fetch(who, t, dt) {
      if (t < who.wait) {
        halt(who, dt);
        // 옆 사람이 손을 놓는 것을 본다
        if (who.h > 0) (stance(who, dt), bar(who, dt));
        else who.body.set({ ...P.watch, turn: 0, look: 0.2, nod: who.i === 2 ? 0.1 : 0.55 });
        return;
      }
      const sign = signs[who.i],
        far = walk(who, S.LEAN[who.i], WALL + 0.42, dt, 1.5);
      if (far > 0.12) return;
      who.body.set({ ...POSES.stand, turn: Math.PI, lean: 0.3, nod: 0.3 });
      take(who, sign, dt);
      if (sign.k >= 1) enter(who, 'march');
    },
    march(who, t, dt) {
      if (union.mode === 'back') {
        // 구호를 멈추고, 주인공이 무엇을 하는지 한 명씩 돌아본다
        halt(who, dt);
        const seen = union.t > 0.6 + (2 - who.i) * 0.35;
        who.body.set({
          ...P.watch,
          turn: seen ? toward(who, hero.body.x, hero.body.z) * 0.6 : 0,
          look: seen ? 0.35 : 0,
          nod: seen ? peer(who) : 0.12,
        });
        return carry(who, signs[who.i], 0, dt);
      }
      march(who, t, dt);
    },
    // 주인공이 혼자 0을 미는 것을 보다가, 팻말을 내리고 한 명씩 돌아간다
    doubt(who, t, dt) {
      const { body, i } = who,
        sign = signs[i];
      body.set({ ...P.watch, turn: toward(who, S.ZERO.x, 0.6) * 0.75, nod: peer(who), look: 0.1 });
      halt(who, dt);
      if (t < who.wait) return carry(who, sign, 0, dt);
      if (t < who.wait + 1.1) {
        // 팻말을 내리고 고개를 떨군다
        body.set({ nod: 0.6, lean: 0.24, shrug: -0.02 });
        return carry(who, sign, 0, dt);
      }
      if (sign.k > 0) {
        const far = sign.k === 1 ? walk(who, S.LEAN[i], WALL + 0.42, dt, 1.1) : 0;
        if (far > 0.12) return carry(who, sign, 0, dt);
        body.set({ ...POSES.stand, turn: Math.PI, lean: 0.3, nod: 0.45 });
        if (Math.cos(body.now.turn) > -0.98 || far > 0.05) return carry(who, sign, 0, dt);
        return take(who, sign, dt, -1);
      }
      if (walk(who, planX(who), SIT, dt, 1.1) < 0.12) enter(who, 'sit');
    },
  };
  // 주인공이 있는 층을 내려다보거나 올려다보는 고개
  const peer = who => clamp((who.body.up - S.base) * 0.12, -0.45, 0.45);
  // 막대의 높이에 맞춘 자세
  function stance(who, dt) {
    go(who, planX(who), STAY, dt, 1);
    const { h } = who;
    who.body.set({ ...(h < 0.5 ? mix(P.low, P.mid, h * 2) : mix(P.mid, P.high, h * 2 - 1)), turn: 0 });
  }

  /* ---------- 팻말 ---------- */
  function take(who, sign, dt, way = 1) {
    sign.k = clamp(sign.k + way * dt * 2.4, 0, 1);
    sign.x += (S.LEAN[who.i] - sign.x) * Math.min(1, dt * 10);
    sign.held = false;
    const { body } = who;
    go(who, S.LEAN[who.i], WALL + 0.38, dt, 1);
    grip(who, 0, sign.x - 0.02, 0.36, WALL + 0.16, dt);
    grip(who, 1, sign.x + 0.02, 0.45, WALL + 0.16, dt);
    sign.z = WALL + ease(sign.k) * (body.z - 0.24 - WALL);
    sign.y = ease(sign.k) * 0.1;
    sign.tilt = -0.2 * (1 - sign.k);
  }
  function carry(who, sign, pump, dt) {
    sign.held = true;
    const { body } = who,
      { turn } = body.now,
      [s, c] = [Math.sin(turn), Math.cos(turn)],
      f = Math.min(1, dt * 16),
      x = body.x + s * 0.17 - c * 0.05,
      z = body.z + c * 0.17 + s * 0.05;
    sign.x += (x - sign.x) * f;
    sign.z += (z - sign.z) * f;
    sign.y += (0.12 + pump * 0.1 + body.hop - sign.y) * f;
    sign.tilt = breath(3.4, 0.06, who.i * 1.7) * (pump ? 1 : 0.2);
    grip(who, 0, sign.x, sign.y + 0.3, sign.z, dt);
    grip(who, 1, sign.x, sign.y + 0.41, sign.z, dt);
  }
  function march(who, t, dt) {
    const { body, i } = who,
      sign = signs[i],
      far = i < 3 ? walk(who, planX(who), S.MARCH.deck, dt, 1.25) : walk(who, S.MARCH.x, S.MARCH.z, dt, 1.25);
    if (far > 0.14) return carry(who, sign, 0, dt);
    // 넷이 박자를 맞춰 팻말을 들었다 놓는다. 발도 번갈아 구른다
    const beat = clock * 4.6 + i * 0.12,
      up = Math.max(0, Math.sin(beat));
    body.set({ ...P.march, turn: i < 3 ? 0.06 : -0.06, look: 0, y: 0.3 + up * 0.015 });
    who.lift = [Math.max(0, Math.sin(beat * 0.5)) * 0.06, Math.max(0, -Math.sin(beat * 0.5)) * 0.06];
    // 앞면에서 누가 만지면 고개를 젓는다
    if (union.calm < 1.1 && union.t > 3) body.set({ look: Math.sin(union.calm * 15) * 0.55 });
    carry(who, sign, up, dt);
  }

  /* ---------- 0 ---------- */
  // 두 손바닥으로 0의 옆구리를 민다
  const palms = dt => {
    grip(hero, 0, S.flank(union.count, 0.5) - 0.02, 0.5, DEEP + 0.05, dt, true);
    grip(hero, 1, S.flank(union.count, 0.6) + 0.02, 0.6, DEEP + 0.13, dt, true);
  };
  const actHero = {
    // 등으로 기대어 0명에 붙들어 둔다. 가끔 조금 밀리면 발로 버틴다
    hold(t, dt) {
      const { body } = hero,
        x = beside(0.13),
        far = go(hero, x, DEEP, dt, 1.2),
        r = t % 12;
      body.set({ ...P.rest, nod: -0.1 + breath(1.6, 0.05), shrug: breath(1.6, 0.012) });
      if (far > 0.2) body.set({ turn: toward(hero, x, DEEP) });
      if (r > 3 && r < 5) {
        const wipe = Math.sin((r - 3) * 7) * 0.045; // 땀을 닦는다
        body.set({ nod: 0.15, look: 0.5 - wipe, rx: -0.01 + wipe, ry: 0.2, rz: 0.12 });
      }
      if (r > 6.5 && r < 9.5) body.set({ look: 1.1, nod: 0.05 }); // 이쪽을 본다
      // 0이 조금 밀려온다. 이를 악물고 되민다. 앞면의 0도 이만큼 기운다
      const slip = r > 9.6 && r < 11.4 ? Math.sin(((r - 9.6) / 1.8) * Math.PI) : 0;
      if (slip) body.set({ y: 0.235, lean: 0.74, nod: 0.1, ahead: 0.19, shrug: 0.03 + tremble(clock, 0.006) });
      if (!union.kick && union.count < 0.4) union.count += (slip * 0.36 - union.count) * Math.min(1, dt * 8);
      if (union.near) body.set({ look: 0.9, nod: -0.05, shrug: 0.03, y: 0.265, ahead: 0.17 });
      if (union.count > 0.4) enter(hero, 'toss');
    },
    // 0이 굴러와 등을 떠밀었다
    toss(t, dt) {
      const { body } = hero;
      if (t - dt <= 0) ((body.vh = 1.9), (body.vx = -1.5), (body.vz = 0.25), union.sounds.push({ event: 'toss', who: hero }));
      body.vz *= Math.exp(-dt * 3);
      body.vx *= Math.exp(-dt * 3);
      body.slip = 1;
      body.set({ ...(t < 0.35 ? POSES.flail : POSES.rise), turn: -Math.PI / 2, lean: 0.5 });
      if (t > 0.62) ((body.slip = 0), enter(hero, 'haul'));
    },
    // 돌아서서 두 손으로 밀어 세운다
    haul(t, dt) {
      const { body } = hero,
        k = phase(union.count),
        x = beside(0.15 - Math.sin(k * Math.PI) * 0.03),
        far = Math.abs(body.x - x) + Math.abs(body.z - FRONT);
      go(hero, x, FRONT, dt, 2.4);
      if (far > 0.2)
        return void ((hero.t = Math.min(hero.t, 0.2)), body.set({ ...POSES.run, turn: far > 0.4 ? toward(hero, x, FRONT) : Math.PI / 2 }));
      body.set({
        ...P.haul,
        y: 0.29 - k * 0.03,
        lean: 0.24 + Math.sin(k * Math.PI) * 0.22,
        nod: 0.05 + k * 0.4,
        shrug: 0.04 + tremble(clock, 0.005),
      });
      palms(dt);
      const slow = union.mode === 'back' ? 0.62 : 1;
      // 미는 중에 앞에서 또 누르면 그 한 칸부터 구른다
      if (t > 0.25 && !union.kick) {
        union.count = Math.max(0, union.count - (0.15 + Math.sin(k * Math.PI) * 1.2) * slow * dt);
        union.speed = 0;
        union.tired += dt * 0.012;
      }
      if (union.count <= 0.001 && !union.kick) {
        union.count = 0;
        enter(hero, union.mode === 'back' ? 'spent' : 'hold');
        if (union.mode === 'back') mode('work');
      }
    },
    // 다 세웠다. 0에 이마를 대고 숨을 고른다
    spent(t, dt) {
      go(hero, beside(0.11), FRONT, dt, 1);
      hero.body.set({ ...P.haul, y: 0.28, lean: 0.3, nod: 0.6, ahead: -0.13, shrug: breath(3, 0.025) });
      if (t < 1.8) palms(dt);
      if (t > 2.4) enter(hero, 'hold');
    },
    /* 파업 */
    // 셋이 나서는 것을 본다. 한 번 0을 돌아보고, 손을 뗀다
    look(t, dt) {
      const { body } = hero;
      go(hero, beside(0.13), DEEP, dt, 1);
      body.set({ ...P.rest, look: t < 1.7 ? 0.5 : 1.3, nod: t < 1.7 ? (S.base ? 0.5 : -0.35) : 0.1 });
      if (t > 2.6) {
        body.set({ ...POSES.stand, turn: -0.9 });
        body.vz = 1.2;
        enter(hero, 'let');
      }
    },
    let(t, dt) {
      const far = go(hero, S.flank(START, 0.6) - 0.5, 1.75, dt, 1.4);
      hero.body.set({ ...POSES.stand, turn: far > 0.5 ? -0.5 : 2.4, nod: -0.4 }); // 돌아서서 0이 기우는 것을 올려다본다
      if (t > 2) enter(hero, union.folded ? 'idle' : 'fetch');
    },
    fetch(t, dt) {
      const sign = signs[3];
      if (sign.k <= 0 && walk(hero, S.LEAN[3], WALL + 0.42, dt, 1.5) > 0.12) return;
      hero.body.set({ ...POSES.stand, turn: Math.PI, lean: 0.3, nod: 0.3 });
      take(hero, sign, dt);
      if (sign.k >= 1) enter(hero, 'march');
    },
    march: (t, dt) => march(hero, t, dt),
    // 팻말은 이미 가방에 있다. 다음부터는 곁에 서 있기만 한다
    idle(t, dt) {
      if (walk(hero, S.MARCH.x, S.MARCH.z, dt, 1.2) < 0.14)
        hero.body.set({ ...POSES.stand, turn: 0.2, nod: 0.2, shrug: breath(1.6, 0.012) });
    },
    // 팔을 내리고 기운 0을 한참 돌아본다
    turn(t, dt) {
      const { body } = hero,
        sign = signs[3];
      halt(hero, dt);
      const face = toward(hero, S.ZERO.x, 0.4);
      if (t < 0.9) body.set({ ...POSES.stand, turn: 0, nod: 0.4 });
      else body.set({ ...POSES.stand, turn: face * 0.8, look: face * 0.2, nod: -0.35 });
      if (union.folded < 2) carry(hero, sign, 0, dt);
      if (t > 2.7) enter(hero, union.folded < 2 ? 'fold' : 'haul');
    },
    // 팻말을 반으로, 또 반으로 접는다
    fold(t, dt) {
      const { body } = hero,
        sign = signs[3];
      walk(hero, S.BAG.x + 0.32, S.BAG.z + 0.18, dt, 1);
      if (Math.hypot(body.x - S.BAG.x - 0.32, body.z - S.BAG.z - 0.18) > 0.15) {
        hero.t = 0;
        return carry(hero, sign, 0, dt);
      }
      body.set({ ...POSES.stand, turn: -0.5, nod: 0.5, lean: 0.16 });
      union.folded = Math.max(union.folded, clamp((t - 0.35) / 1.5, 0, 1));
      const f = Math.min(1, dt * 10),
        k = Math.sin(clamp((t - 0.35) / 0.75, 0, 2) * Math.PI) ** 2,
        cx = body.x + Math.sin(-0.5) * 0.2,
        cz = body.z + Math.cos(-0.5) * 0.2;
      sign.x += (cx - sign.x) * f;
      sign.z += (cz - sign.z) * f;
      sign.y += (0.4 - sign.y) * f;
      sign.tilt *= 1 - f;
      for (const s of [0, 1]) grip(hero, s, cx + (s ? -0.09 : 0.09) * (1 - k * 0.5), 0.4, cz + (s ? -0.04 : 0.04), dt);
      if (t > 2.1) enter(hero, 'stow');
    },
    // 도시락이 든 가방에 넣고 덮개를 토닥인다
    stow(t, dt) {
      const { body } = hero,
        sign = signs[3],
        k = ease(clamp(t / 0.6, 0, 1)),
        f = Math.min(1, k * dt * 24);
      go(hero, S.BAG.x + 0.24, S.BAG.z + 0.14, dt, 1);
      body.set({ ...POSES.stand, turn: -0.95, y: 0.2, lean: 0.62, nod: 0.45 });
      sign.x += (S.BAG.x - sign.x) * f;
      sign.z += (S.BAG.z - sign.z) * f;
      sign.y += (0.17 - sign.y) * f;
      const pat = t > 0.75 ? Math.abs(Math.sin((t - 0.75) * 7)) * 0.05 : 0;
      grip(hero, 1, S.BAG.x + 0.09, 0.27 + pat, S.BAG.z + 0.05, dt, t > 0.7);
      if (t > 0.65) union.folded = 2;
      if (t > 1.8) enter(hero, 'haul');
    },
  };

  function roll(dt) {
    const { state } = hero;
    if (state === 'haul' && hero.t > 0.25 && !union.kick) return;
    if (union.kick) {
      // 앞에서 한 칸 굴렸다
      union.count += (union.kick - union.count) * Math.min(1, dt * 16);
      if (Math.abs(union.kick - union.count) < 0.02) ((union.count = union.kick), (union.kick = 0));
      return;
    }
    if (['let', 'fetch', 'march', 'idle', 'turn', 'fold', 'stow'].includes(state)) {
      // 추에 끌려 진짜 수만큼 기울고, 몇 번 흔들리다 선다
      union.speed += ((START - union.count) * 4 - union.speed * 1.7) * dt;
      union.count = clamp(union.count + union.speed * dt, 0, MOST + 0.2);
      if (!knocked && union.count > START) ((knocked = true), union.sounds.push({ event: 'lean', who: hero }));
      return;
    }
    if (state !== 'hold') return;
    const r = hero.t % 12,
      push = r > 9.8 && r < 11.2 ? Math.sin(((r - 9.8) / 1.4) * Math.PI) * 0.16 : 0; // 조금 밀렸다가 되민다
    union.count += (push - union.count) * Math.min(1, dt * 9);
  }

  /* ---------- 파업의 차례 ---------- */
  function strike() {
    mode('strike');
    union.strikes++;
    union.show = false;
    // 가장 무거운 판을 든 사람이 먼저 놓는다
    lifters.forEach((who, i) => ((who.wait = [2.1, 1.3, 0.35][i]), enter(who, 'fetch')));
    enter(hero, 'look');
  }
  function lead(dt) {
    union.t += dt;
    if (union.mode === 'work') knocked = false;
    if (union.mode === 'work') {
      union.tired += dt * 0.0025; // 가만히 두어도 지친다
      if (union.tired >= 1 && ['hold', 'haul'].includes(hero.state)) strike();
    } else if (union.mode === 'strike') {
      // 놓은 판은 떨어진다
      const lined = all.every(w => ['march', 'idle'].includes(w.state) && w.body.z > (w === hero ? S.MARCH.z : S.MARCH.deck) - 0.25);
      if (lined) doubt += dt;
      if (doubt > LONG) {
        doubt = 0;
        mode('back');
        enter(hero, 'turn');
      }
    } else if (hero.state === 'haul' && union.count < 2.7 && lifters[0].state === 'march') {
      lifters.forEach((who, i) => ((who.wait = [1.5, 0.2, 2.6][i]), enter(who, 'doubt')));
    }
    if (union.mode !== 'work')
      for (const who of lifters)
        if (who.h > 0 && !(who.state === 'fetch' && who.t < who.wait)) {
          who.v = Math.max(who.v - 9 * dt, -4);
          who.h = Math.max(0, who.h + who.v * dt);
          if (!who.h) ((who.v = 0), union.sounds.push({ event: 'clang', who }));
        }
    if (union.mode === 'work' && union.t < dt * 1.5 && union.strikes) union.tired = 0.25;
  }

  /* ---------- 처음 들켰을 때 ---------- */
  function caught(t) {
    if (t > FOUND.up) return false;
    const seen = i => t > FOUND.stare + i * 0.32;
    hero.body.set({ ...P.rest, look: seen(0) ? 1.3 : 0, nod: seen(0) ? -0.12 : 0.35, shrug: seen(0) ? 0.03 : 0 });
    lifters.forEach((who, i) => who.body.set({ ...P.seat, turn: 0, nod: seen(3 - i) ? -0.12 : 0.62, shrug: seen(3 - i) ? 0.025 : 0 }));
    return true;
  }

  /* ---------- 앞면의 사건 ---------- */
  union.on = (event, value) => {
    if (event === 'near') return void (union.near = true);
    if (event === 'leave') return void (union.near = false);
    union.calm = 0;
    if (event === 'term') {
      if (union.annual === value) return;
      union.annual = value;
      if (found > FOUND.up) union.show = false; // 이제부터는 시키는 대로 한다
      if (union.mode === 'work') union.tired += 0.07;
    } else if (event === 'more' || event === 'less') {
      union.push[event === 'more' ? 0 : 1] = 1;
      if (union.mode !== 'work') return;
      const from = union.kick || Math.round(union.count),
        to = clamp(from + (event === 'more' ? 1 : -1), 0, MOST);
      if (event === 'more') union.tired += 0.08;
      union.kick = to;
      if (to === 0) union.count = Math.min(union.count, 0.3);
    }
  };
  union.flipped = () => {
    if (met) return;
    met = true;
    if (union.mode === 'work' && !union.annual && hero.state === 'hold' && !union.strikes)
      ((found = 0), all.forEach(freeze), union.sounds.push({ event: 'found', who: hero }));
  };

  union.step = dt => {
    clock += dt;
    union.calm += dt;
    union.push = union.push.map(p => p * Math.exp(-dt * 7));
    for (const who of all) {
      begin(who, dt);
      who.lift = null;
    }
    let frozen = false;
    if (found >= 0) {
      found = Math.max(found + dt, union.annual || union.kick ? FOUND.up : 0); // 앞에서 시키면 바로 일한다
      frozen = caught(found);
      if (!frozen && found - dt <= FOUND.up) {
        for (const w of all) w.body.vh = 0.7;
        union.show = true;
      }
      if (found > FOUND.tire) {
        found = -1;
        union.tired = Math.max(union.tired, 1);
      }
    }
    if (!frozen) {
      lead(dt);
      for (const who of lifters) actLifter[who.state](who, who.t, dt);
      actHero[hero.state](hero.t, dt);
      roll(dt);
    }
    for (const who of all) {
      const { body } = who;
      settle(who, dt);
      body.step(dt);
      if (who.lift) body.feet.forEach((f, i) => (f.y = who.lift[i]));
    }
  };
  // 화면을 돌려 구도가 바뀌면, 하던 일은 그대로 두고 자리만 옮긴다
  union.fit = to => {
    if (to === union.kind) return;
    const was = S;
    S = PLACES[(union.kind = to)];
    const flank = p => p.flank(union.count, 0.6),
      move = (who, x, up) => {
        const [dx, dy] = [x - who.body.x, up - who.body.up];
        for (const h of who.hands) if (h.k) ((h.x += dx), (h.y += dy));
        Object.assign(who.body, { x, up });
        who.body.plant();
      };
    signs.forEach((sign, i) => (sign.x += S.LEAN[i] - was.LEAN[i]));
    lifters.forEach((who, i) => move(who, who.body.x + S.PLANS[i].x - was.PLANS[i].x, S.PLANS[i].up));
    const by = ['hold', 'toss', 'haul', 'spent', 'look', 'let'].includes(hero.state) ? flank(S) - flank(was) : S.MARCH.x - was.MARCH.x;
    move(hero, hero.body.x + by, S.base);
  };
  return union;
}
