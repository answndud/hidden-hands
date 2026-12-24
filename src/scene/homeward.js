// 마지막 장면의 연기. 끄면 모두 집에 가고, 받칠 사람이 없는 글자가 내려앉는다. 화면과 상관없는 계산만 한다.
//   wait   주인공은 ㅁ의 선반에 올라 파란 획을 받치고, 짐을 챙긴 동료들이 아래에서 기다린다. 힘에 부쳐 획이 조금씩 처지면 다시 밀어 올린다
//   brace  단추에 누가 다가왔다. 버릇처럼 버틴다
//   sink   이번에는 떠밀리지 않는다. 획이 살며시 들어가고, 다 들어가면 불이 꺼진다
//   dark → lower(획을 두 손으로 내려놓는다) → see → bag → climb → reach → leap → show → tuck → walk → last → gone
//   모두 나가면 잠깐 아무 일도 없다가 글자가 내려앉는다. 그 움직임은 off-letters.js에 있다
import { clamp, ease } from '../util.js';
import { hands, tremble } from '../worker/moves.js';
import { faceAt, HOLD, LIFT, POSES } from './hero.js';
import { UNDER } from './letters.js';
import { LEDGE, PLACES } from './off.js';
import { LAYOUTS, slump, SPAN } from './off-letters.js';
import { begin, go, make, put, settle, toward } from './troupe.js';

const at = hands,
  SINK = 2.3, // 획이 들어가는 시간
  SAG = 0.15, // 힘에 부칠 때 처지는 깊이
  GATE = 2.18, // 열린 문의 z
  PATH = 1.95; // 문까지 걷는 길의 z
export const FOUND = { stare: 1.1, up: 3.4 },
  HUSH = 2.2, // 모두 나간 뒤 아무 일도 없는 시간
  REST = 5; // 다 내려앉은 뒤 조용히 보여 주는 시간

const P = {
  wait: { ...POSES.stand, y: 0.295, lean: 0.06, nod: 0.22 },
  tip: { ...POSES.stand, y: 0.33, lean: 0.02, nod: -0.5, turn: Math.PI },
  climb: { ...POSES.stand, turn: Math.PI, y: 0.27, lean: 0.06, wide: 0.13, ahead: 0.08, nod: 0.15, shrug: 0.03 },
};
// 구도마다 다른 자리: 가방을 둔 선반 위, 기다리는 동료들, 그림을 떼는 동안 둘러선 자리. 나르기는 셋째 장면에서 주인공이 일으켜 준 그 사람이다
export const SPOTS = {
    wide: { bag: { x: 2.35, z: 1.05 }, pals: [[2.3, 2.95], [4.7, 2.6], [6.15, 2.7]], round: [[2.3, 2.95], [4.7, 1.75], [7.5, 1.75]] },
    tall: { bag: { x: 1.35, z: 1.05 }, pals: [[1.05, 2.95], [3.35, 2.7], [4.75, 2.6]], round: [[1.05, 2.95], [3.55, 1.6], [5.3, 1.6]] },
  }; // prettier-ignore
const PALS = ['porter', 'pusher', 'holder'];

export function createHomeward(kind = 'wide') {
  const night = { sounds: [], quick: false };
  let clock = 0,
    met = false,
    found = -1,
    from = null,
    place = null, // 지금 구도의 자리들
    heavy = 0, // 힘에 부쳐 처진 정도. 0은 똑바로, 1은 다 처졌다
    pull = 0,
    tired = 0; // 처지려는 쪽

  const strokes = Object.fromEntries(['left', 'right', 'bar', 'mieum'].map(id => [id, { x: 0, y: 0, tilt: 0 }])),
    late = { left: [0, 0], right: [0, 0] }; // ㄲ은 용수철에 얹혀 조금 늦게 따라온다
  night.sway = { strokes };

  // 구도를 고른다. 이야기 도중에 화면을 돌려도 하던 일을 이어서 한다
  night.fit = next => {
    const was = place;
    night.kind = kind = next;
    place = { ...PLACES[next], ...SPOTS[next], deck: LAYOUTS[next].deck };
    if (!was || was.deck === place.deck) return;
    const k = place.room.right / was.room.right;
    for (const { body, home } of night.all) {
      if (body.x > 0 || home) body.x *= k;
      body.up *= place.deck / was.deck;
      body.plant();
    }
    night.pals.forEach((p, i) => (p.home = place.pals[i]));
    if (from) from.up *= place.deck / was.deck;
    if (!night.picture.held) Object.assign(night.picture, { x: place.drawing.x, y: place.drawing.y });
    lay(0);
  };

  function reset() {
    const { pals: spots, drawing, deck } = place,
      hero = Object.assign(make({ ...LIFT.hold }, 0, HOLD, deck), { state: 'wait' }),
      pals = PALS.map((name, i) => {
        const [x, z] = spots[i];
        return Object.assign(make({ ...P.wait, turn: Math.atan2(-x, HOLD - z) }, x, z), { name, i, home: spots[i], state: 'wait' });
      });
    Object.assign(night, {
      hero,
      pals,
      all: [hero, ...pals],
      depth: 0,
      low: 0, // 획을 내려놓은 정도
      fall: 0, // 글자가 내려앉은 정도
      shake: 0,
      lamp: 1,
      moon: 0,
      near: false,
      off: false, // 불이 꺼졌다
      since: 0, // 꺼진 뒤 지난 시간
      empty: 0, // 모두 나간 뒤 지난 시간
      done: false,
      picture: { x: drawing.x, y: drawing.y, z: 0.05, turn: 0, tilt: 0.045, fold: 0, held: false, kept: false },
      bag: 0, // 가방을 등에 멘 정도
    });
    clock = heavy = pull = tired = 0;
    for (const id in late) late[id].fill(0);
    met = false;
    found = -1;
    from = null;
    for (const w of night.all) w.body.tip = 0;
    lay(0);
  }

  // 획마다의 자리를 적는다. 앞면과 뒷면이 이 값을 함께 쓴다
  function lay(dt) {
    if (night.fall > 0) {
      const now = slump(kind, night.fall);
      for (const id in strokes) Object.assign(strokes[id], now[id]);
      return;
    }
    const up = 1 - night.low,
      w = tired < heavy ? 13 : 5; // 천천히 처지고, 한 번에 밀어 올린다
    pull += (w * w * (tired - heavy) - 1.25 * w * pull) * dt;
    heavy += pull * dt;
    const sag = heavy * up,
      gap = LAYOUTS[kind].strokes.left.up;
    Object.assign(strokes.bar, { x: 0, y: -UNDER * night.low - SAG * sag + night.shake * tremble(clock, 0.004), tilt: 0.011 * sag });
    Object.assign(strokes.mieum, { x: 0, y: -0.02 * sag, tilt: 0 });
    ['left', 'right'].forEach((id, i) => {
      const l = late[id];
      l[1] += (64 * (heavy - l[0]) - 9 * l[1]) * dt;
      l[0] += l[1] * dt;
      const y = -UNDER * night.low - SAG * (l[0] + (i ? 0.12 : -0.1) * l[0]) * up;
      Object.assign(strokes[id], { x: 0, y, tilt: (i ? 0.02 : -0.026) * l[0] * up, peg: Math.max(0.05, gap + y - strokes.bar.y) });
    });
  }

  const enter = (who, state) => {
      who.state = state;
      who.t = 0;
      who.body.slip = 0;
      from = { x: who.body.x, z: who.body.z, up: who.body.up };
      night.sounds.push({ state, who });
    },
    breath = (rate, size, shift = 0) => Math.sin(clock * rate + shift) * size,
    halt = ({ body }, dt) => ((body.vx *= Math.exp(-dt * 9)), (body.vz *= Math.exp(-dt * 9))),
    walk = (who, x, z, dt, most = 1) => {
      const far = go(who, x, z, dt, most);
      who.body.stride = 0.2;
      if (far > 0.14) who.body.set({ ...POSES.stand, turn: toward(who, x, z), lean: 0.07, nod: 0.1, ...at(0.03, -0.225, 0.03) });
      return far;
    },
    // 획의 밑을 두 손으로 받친다. 앞을 보면 1, 획을 마주 보면 -1. 두 손 가운데 하나만 댈 수도 있다
    lift = (dt, facing = 1, only = [1, 1]) => {
      const { hero } = night;
      only.forEach((k, i) => {
        if (!k) return;
        put(hero, i, hero.body.x + (i ? -0.26 : 0.26) * facing, place.deck + UNDER + strokes.bar.y, faceAt(night.depth) - 0.01, dt, true);
        hero.hands[i].palm = facing;
      });
    },
    // 그림을 두 손으로 든다. high는 바닥에서 가운데까지의 높이
    carry = (dt, high, ahead = 0.19) => {
      const { hero, picture: p } = night,
        { body } = hero,
        { turn } = body.now,
        [s, c] = [Math.sin(turn), Math.cos(turn)],
        f = Math.min(1, dt * 11),
        half = 0.36 - ease(clamp(p.fold * 1.3, 0, 1)) * 0.27;
      p.x += (body.x + s * ahead - p.x) * f;
      p.z += (body.z + c * ahead - p.z) * f;
      p.y += (body.up + body.hop + high - p.y) * f;
      p.tilt += (0 - p.tilt) * f;
      for (const i of [0, 1]) {
        const k = i ? -half : half;
        put(hero, i, p.x + c * k, p.y + 0.02, p.z - s * k, dt);
      }
    };

  /* ---------- 주인공 ---------- */
  const ROUND = 14;
  const act = {
    wait(t, dt) {
      const { hero, pals } = night,
        { body } = hero,
        r = t % ROUND,
        p = LIFT.hold;
      // 천천히 처지다가 한 번에 밀어 올린다. 한 바퀴에 두 번
      tired = r > 0.9 && r < 5.3 ? (r - 0.9) / 4.4 : r > 8.6 && r < 13 ? ((r - 8.6) / 4.4) * 0.8 : 0;
      go(hero, 0, HOLD, dt, 0.9);
      const down = SAG * heavy;
      body.set({ ...p, y: p.y - down * 0.9 + breath(1.9, 0.004), lean: p.lean + heavy * 0.1, nod: p.nod + heavy * 0.24 + breath(1.9, 0.03), shrug: p.shrug + breath(1.9, 0.007) + tremble(clock, 0.005 * heavy), wide: p.wide + heavy * 0.03 }); // prettier-ignore
      lift(dt);
      if (heavy > 0.75) night.shake = 0.22;
      if (r > 6.3 && r < 8.2) body.set({ look: 0.95, nod: 0.36, roll: -0.03 }); // 벽의 그림이 있는 쪽을 본다
      // 동료가 손짓하면 고개를 젓는다. 이걸 놓고는 못 간다
      if (r > 10.7 && r < 12.4) body.set({ look: 0.75 + Math.sin((r - 10.7) * 8.5) * 0.35, nod: 0.3 });
      pals.forEach(q => (q.call = q.i === 1 && r > 8.4 && r < 10.8));
      if (night.near) enter(hero, 'brace');
    },
    brace(t, dt) {
      const { hero } = night,
        p = LIFT.brace;
      tired = -0.12;
      go(hero, 0, HOLD, dt, 2);
      night.shake = 0.3;
      hero.body.set({ ...p, look: t < 0.8 ? 0.35 : 0, nod: t < 0.8 ? 0.1 : p.nod, shrug: p.shrug + tremble(clock, 0.007), roll: tremble(clock, 0.012, 0.5) }); // prettier-ignore
      lift(dt);
      if (!night.near && t > 0.6) enter(hero, 'wait');
    },
    sink(t, dt) {
      const { hero } = night,
        { body } = hero,
        k = clamp((t - 0.55) / SINK, 0, 1);
      tired = 0;
      night.depth = ease(k);
      // 나가떨어질 줄 알고 웅크린다
      if (t < 0.95) {
        body.set({ ...LIFT.brace, look: 0, nod: 0.72, shrug: 0.11 + tremble(clock, 0.008), roll: tremble(clock, 0.014, 0.5) });
        night.shake = t < 0.55 ? 0.35 : 0;
        // 떠밀리지 않는다. 어깨가 풀리고, 획이 밀려 나오는 만큼 순순히 물러선다
      } else body.set({ ...LIFT.hold, look: t < 1.9 ? 0.9 : 0.25, nod: t < 1.9 ? 0.05 : -0.1 });
      body.stride = 0.16;
      go(hero, 0, faceAt(night.depth) + 0.09, dt, 2);
      lift(dt);
      if (k >= 1 && t > SINK + 0.75) {
        const s = t - SINK - 0.75;
        // 필라멘트가 한 번 깜박이고 식는다
        night.lamp = s < 0.05 ? 0.25 : s < 0.13 ? 0.7 : Math.max(0, 0.45 - (s - 0.13) * 1.5);
        if (!night.off) ((night.off = true), night.sounds.push({ event: 'off', who: hero }));
        if (!night.lamp) enter(hero, 'dark');
      }
    },
    // 어둠에 눈이 익는다. 꺼진 등을 올려다본다
    dark(t, dt) {
      const { hero } = night;
      tired = 0.3;
      go(hero, 0, faceAt(1) + 0.09, dt, 1);
      hero.body.set({ ...LIFT.hold, y: LIFT.hold.y - 0.03, look: t > 0.9 ? 0.75 : 0, nod: t > 0.9 ? -0.35 : 0.05, shrug: LIFT.hold.shrug + breath(1.4, 0.01) }); // prettier-ignore
      lift(dt);
      if (t > 2.7) enter(hero, 'lower');
    },
    // 돌아서서, 하루 종일 들고 있던 획을 두 손으로 내려놓는다. 벽 쪽으로 붙여 주고 두 번 토닥인다
    lower(t, dt) {
      const { hero } = night,
        { body } = hero,
        turned = clamp(t / 1.1, 0, 1),
        k = ease(clamp((t - 1.5) / 2.9, 0, 1)),
        snug = ease(clamp((t - 5.4) / 1.3, 0, 1)),
        { coil, heave } = LIFT;
      tired = 0.3 * (1 - turned);
      night.low = k;
      night.depth = 1 - snug;
      const face = faceAt(night.depth);
      body.stride = 0.16;
      if (t < 1.1) {
        // 한 손씩 바꿔 쥐며 돌아선다
        go(hero, 0.06, face + 0.24, dt, 1);
        body.set({ ...LIFT.hold, turn: turned > 0.3 ? Math.PI : 0.5, lean: 0.14, nod: 0, look: 0 });
        lift(dt, t < 0.38 ? 1 : -1, t < 0.38 ? [1, 0] : [0, 1]);
        return;
      }
      if (t < 5.1) {
        // 무릎부터 굽히고, 마지막에는 손끝으로 놓는다
        const low = Math.max(0, k * 1.15 - 0.15);
        go(hero, 0, face + 0.33 + low * 0.06, dt, 1);
        body.set({ ...heave, y: coil.y + 0.03 - k * 0.125, lean: 0.3 + low * 0.72, nod: 0.05 + low * 0.3, look: 0, ahead: -0.12 - low * 0.06, wide: 0.13, shrug: 0.03 - low * 0.03 }); // prettier-ignore
        const y = place.deck + Math.max(0.05, UNDER + strokes.bar.y);
        for (const i of [0, 1]) put(hero, i, body.x + (i ? 0.2 : -0.2), y, face + 0.02, dt, k < 0.7);
        return;
      }
      if (t < 7) {
        // 두 손으로 등을 밀어 제자리에 붙인다
        go(hero, 0, face + 0.33, dt, 1.2);
        body.set({ ...POSES.heave, turn: Math.PI, grip: 0, y: 0.27, lean: 0.34, look: 0, nod: 0.05, ahead: -0.14 });
        for (const i of [0, 1]) put(hero, i, body.x + (i ? 0.15 : -0.15), place.deck + 0.46, face + 0.03, dt, true);
        return;
      }
      go(hero, 0, face + 0.36, dt, 0.8);
      body.set({ ...POSES.stand, turn: Math.PI, y: 0.305, nod: 0.2, shrug: -0.01 });
      const pat = Math.max(0, Math.sin((t - 7.35) * 7)) * 0.05;
      if (t < 8.6) put(hero, 1, body.x + 0.12, place.deck + 0.55, face + 0.035 + (t > 7.35 && t < 8.25 ? pat : 0), dt, true);
      if (t > 9) enter(hero, 'see');
    },
    // 이쪽을 잠시 본다. 꾸벅, 인사한다
    see(t, dt) {
      const { hero } = night,
        bow = t > 1.8 && t < 3 ? Math.sin(((t - 1.8) / 1.2) * Math.PI) : 0;
      go(hero, 0.1, 1.1, dt, 0.7);
      hero.body.set({ ...POSES.stand, turn: 0, nod: -0.02 + bow * 0.5, lean: bow * 0.42, shrug: breath(1.4, 0.008) });
      if (t > 3.8) enter(hero, 'bag');
    },
    // 가방을 등에 멘다
    bag(t, dt) {
      const { hero } = night,
        { body } = hero,
        { x, z } = place.bag,
        far = walk(hero, x - 0.3, z + 0.02, dt, 1);
      if (far > 0.1 && !night.bag) return void (hero.t = 0);
      const down = t < 0.75;
      body.set({ ...POSES.stand, turn: Math.PI / 2 - 0.3, y: down ? 0.17 : 0.315, lean: down ? 0.5 : 0, nod: down ? 0.4 : 0.05 });
      if (t > 0.35 && t < 0.8) put(hero, 1, x - 0.1, place.deck + 0.28, z + 0.08, dt);
      if (t > 0.7) night.bag = Math.min(1, night.bag + dt * 2.4);
      if (t > 0.8 && t < 1.3) body.set({ rx: 0.08, ry: 0.06, rz: -0.04, roll: 0.05 });
      if (t > 1.7) enter(hero, 'climb');
    },
    // 사다리를 내려간다
    climb(t, dt) {
      const { hero } = night,
        { body } = hero,
        { deck, ladder } = place,
        top = LEDGE + 0.09,
        rail = y => 2.62 - ((2.62 - top) / deck) * y; // 사다리가 기운 만큼
      if (body.up > deck - 0.01 && !hero.on) {
        if (walk(hero, ladder, LEDGE - 0.22, dt, 1.05) > 0.1) return void (hero.t = 0);
        body.set({ ...P.climb, y: 0.25 });
        if (t > 0.6) ((hero.on = true), (hero.t = 0));
        return;
      }
      if (hero.on === true) {
        const k = clamp(t / 0.55, 0, 1),
          speed = deck / (deck > 4 ? 4.3 : 3.1);
        if (k >= 1) body.up = Math.max(0, body.up - speed * dt * (0.75 + 0.5 * Math.sin(clock * 9) ** 2));
        const far = (deck - body.up) / 0.4,
          rung = u => Math.floor(u) + ease(clamp((u % 1) * 2 - 1, 0, 1));
        body.vx = body.vz = 0;
        body.x += (ladder - body.x) * Math.min(1, dt * 10);
        body.z = LEDGE - 0.22 + (rail(body.up) + 0.235 - LEDGE + 0.22) * ease(k);
        body.plant();
        body.set({ ...P.climb, roll: Math.sin(far * Math.PI) * 0.05, nod: body.up < 1.2 ? 0.35 : 0.15 });
        // 두 발도 번갈아 디딘다
        hero.tread = [0, 1].map(i => Math.max(0, Math.sin((far + i) * Math.PI)) * 0.13);
        if (k < 0.6) return;
        for (const i of [0, 1]) {
          const y = deck + 0.36 - 0.4 * (rung(far + i * 0.5) - i * 0.5);
          put(hero, i, ladder + (i ? 0.24 : -0.24), y, rail(y) + 0.04, dt);
        }
        if (body.up) return;
        hero.on = 'down';
        hero.t = 0;
        return;
      }
      body.set({ ...POSES.stand, turn: Math.PI / 2, y: t < 0.25 ? 0.24 : 0.315, nod: 0.1 });
      go(hero, ladder + 0.1, 3.0, dt, 0.8);
      if (t > 0.7) enter(hero, 'reach');
    },
    // 벽의 그림. 손끝이 조금 모자란다. 동료를 돌아보고, 동료가 고개를 끄덕인다
    reach(t, dt) {
      const { hero } = night,
        { body } = hero,
        { x } = place.drawing,
        far = walk(hero, x, 0.42, dt, 1.1);
      if (far > 0.1) return void (hero.t = 0);
      if (t < 0.9) return void body.set({ ...POSES.stand, turn: Math.PI, nod: -0.4 });
      if (t < 2.4) {
        const s = Math.sin((t - 0.9) * 9);
        body.set({ ...P.tip, y: 0.325 + s * 0.008 });
        for (const i of [0, 1]) put(hero, i, body.x + (i ? 0.13 : -0.13), body.up + 0.72 + (i ? s : -s) * 0.012, 0.2, dt, true);
        return;
      }
      if (t < 3.4) return void body.set({ ...POSES.stand, turn: Math.PI + 0.5, look: -1, nod: 0 });
      enter(hero, 'leap');
    },
    leap(t, dt) {
      const { hero, picture: p } = night,
        { body } = hero;
      go(hero, place.drawing.x, 0.42, dt, 0.7);
      if (t < 0.3) return void body.set({ ...P.tip, y: 0.2, lean: 0.12, nod: -0.4, ...at(0.05, -0.12, -0.08) });
      if (t - dt < 0.3) body.vh = 1.75;
      body.set({ ...P.tip });
      if (!p.held)
        for (const i of [0, 1]) put(hero, i, p.x + (i ? 0.17 : -0.17), Math.min(body.up + body.hop + 0.58, p.y - 0.28), 0.2, dt, true);
      if (t > 0.5 && !p.held) ((p.held = true), night.sounds.push({ event: 'tear', who: hero }));
      if (p.held) carryBack(dt);
      if (t > 1.3) enter(hero, 'show');
    },
    // 돌아서서 동료에게 보여 준다. 큰 사람과 작은 사람이 집 앞에 서 있는 그림이다
    show(t, dt) {
      const { hero, picture: p } = night,
        { body } = hero;
      go(hero, place.drawing.x, 0.8, dt, 0.6);
      body.set({ ...POSES.stand, turn: -0.12, nod: t < 2.4 ? 0.1 : 0.6, look: t < 2.4 ? -0.3 : 0 });
      p.turn = body.now.turn;
      carry(dt, 0.29);
      if (t > 4) enter(hero, 'tuck');
    },
    // 반으로, 또 반으로 접어 품에 넣고 손으로 덮는다
    tuck(t, dt) {
      const { hero, picture: p } = night,
        { body } = hero;
      halt(hero, dt);
      body.set({ ...POSES.stand, turn: -0.12, nod: 0.55, lean: 0.05 });
      p.turn = body.now.turn;
      if (t < 3.3) {
        const into = ease(clamp((t - 2.7) / 0.6, 0, 1));
        p.fold = clamp((t - 0.2) / 2.6, 0, 1);
        return carry(dt, 0.4 + into * 0.07, 0.19 - into * 0.06);
      }
      p.kept = true;
      for (const i of [0, 1]) put(hero, i, body.x + (i ? -0.035 : 0.035), body.up + 0.43 - i * 0.04, body.z + 0.135, dt, true);
      if (t > 4.6) enter(hero, 'walk');
    },
    walk(t, dt) {
      const { hero } = night,
        { body } = hero,
        far = walk(hero, place.room.right - 0.95, PATH, dt, 0.9);
      body.set({ ...at(0.03, -0.225, 0.02), lean: 0.05 });
      if (far < 0.12) enter(hero, 'last');
    },
    // 문 앞에서 글자를 돌아본다. 손을 한 번 들고 간다
    last(t, dt) {
      const { hero } = night,
        { body } = hero,
        { right } = place.room;
      if (t < 3.2) {
        halt(hero, dt);
        body.set({ ...POSES.stand, turn: -1.15, look: t > 0.4 ? -0.25 : 0, nod: -0.3 });
        if (t > 1.4 && t < 2.6) body.set({ lx: 0.1, ly: 0.2, lz: 0.09 + Math.sin((t - 1.4) * 10) * 0.03 });
        return;
      }
      // 모두 나가기를 기다렸다가 마지막으로 나간다
      if (body.x < right - 0.7 && night.pals.some(p => p.state !== 'gone')) return halt(hero, dt);
      walk(hero, right + 1.3, GATE, dt, 0.95);
      if (body.x > right + 1.1) enter(hero, 'gone');
    },
    gone() {},
  };
  // 벽을 본 채 떼어 낸 그림을 몸 앞에 든다. 그림의 겉은 등 뒤, 곧 보는 쪽을 향한다
  function carryBack(dt) {
    const { hero, picture: p } = night,
      { body } = hero,
      f = Math.min(1, dt * 30);
    p.x += (body.x - p.x) * f;
    p.z += (body.z - 0.19 - p.z) * f;
    p.y += (body.up + body.hop + 0.5 - p.y) * f;
    p.turn = 0;
    p.tilt += -p.tilt * f;
    for (const i of [0, 1]) put(hero, i, p.x + (i ? 0.2 : -0.2), Math.min(p.y - 0.08, body.up + body.hop + 0.58), p.z, dt);
  }

  /* ---------- 동료들 ---------- */
  function pal(who, dt) {
    const { hero } = night,
      { body, i, t } = who,
      s = hero.state,
      { right } = place.room,
      face = toward(who, hero.body.x, hero.body.z),
      // 선반 위의 주인공을 올려다보는 만큼 고개를 든다
      up = -clamp(Math.atan2(hero.body.up, Math.hypot(hero.body.x - body.x, hero.body.z - body.z)) * 0.72, 0, 0.62);
    if (who.state === 'gone') return;
    // 문을 나선다
    if (who.state === 'leave') {
      if (t < who.wait) return void (halt(who, dt), body.set({ ...P.wait, turn: face, nod: 0.05 }));
      const inside = body.x < right - 0.7;
      walk(who, inside ? right - 0.55 : right + 1.3, inside ? GATE + 0.2 : GATE, dt, 1.02 + i * 0.04);
      if (body.x > right + 1.1) who.state = 'gone';
      return;
    }
    // 그림을 접어 넣으면 문에 가까운 사람부터 나간다
    if ((s === 'tuck' && hero.t > 3.6) || ['walk', 'last', 'gone'].includes(s)) {
      who.wait = [0.9, 0.45, 0][i];
      who.state = 'leave';
      who.t = 0;
      return;
    }
    // 사다리를 내려오는 동안 하나가 붙들어 준다
    if (i === 0 && ['bag', 'climb'].includes(s)) {
      const far = walk(who, place.ladder - 0.42, 2.8, dt, 1);
      if (far > 0.14) return;
      body.set({ ...POSES.stand, turn: Math.PI - 0.75, nod: up, lean: 0.05 });
      put(who, 1, place.ladder - 0.27, 0.5, 2.58, dt);
      return;
    }
    // 그림을 떼는 동안에는 양옆으로 비켜서서 지켜본다
    const near = ['reach', 'leap', 'show', 'tuck'].includes(s);
    if (walk(who, ...(near ? place.round[i] : who.home), dt, 0.8) > 0.14 && near) return;
    const r = (t + i * 4.7) % 12;
    body.set({ ...P.wait, turn: face, shrug: breath(1.5, 0.012, i), nod: up + breath(1.5, 0.03, i) });
    if (near) {
      if (s === 'reach' && i === 1 && hero.t > 2.5) body.set({ nod: Math.sin((hero.t - 2.5) * 11) * 0.28 }); // 끄덕끄덕
      if (s === 'show') body.set({ lean: 0.12, nod: 0.02 + Math.sin(hero.t * 1.3 + i) * 0.05 });
      return;
    }
    if (night.off || s === 'sink') return void body.set({ shrug: s === 'sink' ? 0.03 : 0.005 }); // 숨죽여 본다
    // 기다리다 지쳐 고개를 떨구고, 기지개를 켜고, 어서 가자고 손짓한다
    if (i === 0 && r > 5 && r < 9) body.set({ nod: 0.5 + Math.sin((r - 5) * 3) * 0.1, lean: 0.14 });
    if (i === 2 && r > 4 && r < 6) body.set({ y: 0.325, lean: -0.2, nod: -0.55, shrug: 0.04, ...at(0.1, 0.2, 0.02) });
    if (who.call) body.set({ nod: up, lx: 0.07, ly: 0.17, lz: 0.11 + Math.sin(clock * 9) * 0.06 });
    if (night.near) body.set({ nod: up - 0.05, shrug: 0.03, lean: 0.1 });
  }

  /* ---------- 처음 들켰을 때 ---------- */
  function caught(t, dt) {
    const seen = i => t > FOUND.stare + i * 0.25,
      p = LIFT.hold;
    tired = 0.45;
    night.hero.body.set({ ...p, y: p.y - SAG * heavy * 0.9, look: 0, nod: seen(0) ? 0.02 : 0.5, shrug: p.shrug + (seen(0) ? 0.02 : 0) });
    lift(dt);
    night.pals.forEach((q, i) => {
      const turn = toward(q, night.hero.body.x, night.hero.body.z),
        eye = Math.atan2(Math.sin(-turn), Math.cos(-turn)); // 이쪽을 돌아보려면 고개를 이만큼 돌려야 한다
      q.body.set({
        ...P.wait,
        turn: turn + (seen(i + 1) ? eye * 0.4 : 0),
        look: seen(i + 1) ? eye * 0.55 : 0,
        nod: seen(i + 1) ? -0.08 : -0.35,
      });
    });
  }

  night.on = event => {
    if (event === 'near') night.near = true;
    else if (event === 'leave') night.near = false;
    else if (event === 'press' && !night.off && night.hero.state !== 'sink') {
      found = -1;
      night.near = false;
      enter(night.hero, 'sink');
    }
  };
  night.flipped = () => {
    if (!met && night.hero.state === 'wait') found = 0;
    met = true;
  };
  night.reset = reset;
  night.step = dt => {
    const { hero, all, pals } = night;
    clock += dt;
    night.shake = 0;
    if (night.off) {
      night.since += dt;
      if (!night.lamp) night.moon = ease(clamp((hero.state === 'dark' ? hero.t - 0.35 : 3) / 2.2, 0, 1));
    }
    for (const who of all) begin(who, dt);
    if (found >= 0 && found < FOUND.up) {
      found += dt;
      caught(found, dt);
      hero.t = pals[0].t = 0;
    } else {
      act[hero.state](hero.t, dt);
      for (const who of pals) pal(who, dt);
    }
    // 모두 나갔다. 잠깐 아무 일도 없다가, 글자가 지친 사람처럼 내려앉는다
    if (hero.state === 'gone' && pals.every(p => p.state === 'gone')) {
      const long = night.quick ? 1.4 : SPAN;
      night.empty += dt;
      night.fall = clamp((night.empty - HUSH) / long, 0, 1);
      if (night.empty > HUSH + long + REST) night.done = true;
    }
    lay(dt);
    for (const who of all) if (who.state !== 'gone') (settle(who, dt), who.body.step(dt));
    hero.tread?.forEach((y, i) => (hero.body.feet[i].y = y));
    hero.tread = null;
  };
  night.fit(kind);
  reset();
  return night;
}
