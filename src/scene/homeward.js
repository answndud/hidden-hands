// 마지막 장면의 연기. 끄면 모두 집에 간다. 화면과 상관없는 계산만 한다.
//   wait   주인공은 단추에 기대 있고, 짐을 챙긴 동료들이 기다린다. 어서 가자고 손짓하면 고개를 젓고 단추를 두드려 보인다
//   brace  단추에 누가 다가왔다. 버릇처럼 버틴다
//   sink   이번에는 떠밀리지 않는다. 단추가 등을 살며시 밀며 들어가고, 다 들어가면 불이 꺼진다
//   dark → free → see → bench → climb → tiptoe → leap → show → tuck → hop → bag → walk → last → gone
import { clamp, ease } from '../util.js';
import { hands, tremble } from '../worker/moves.js';
import { faceAt, POSES } from './hero.js';
import { BAG, BENCH, ROOM } from './night.js';
import { DRAWING } from './workshop.js';
import { begin, go, make, put, settle, toward } from './troupe.js';

const at = hands,
  GAP = 0.23,
  SINK = 2.3, // 단추가 들어가는 시간
  ON = { x: BENCH.x + 0.02, z: 0.37 }, // 작업대 위에서 서는 자리
  GATE = { x: ROOM.left, z: 2.18 }, // 열린 문
  PATH = 1.84; // 문까지 걷는 길의 z
export const FOUND = { stare: 1.1, up: 3.4 };

const P = {
  lean: { ...POSES.lean, look: 0, turn: 0 },
  stand: { ...POSES.stand },
  wait: { ...POSES.stand, y: 0.295, lean: 0.06, nod: 0.22 },
  tip: { ...POSES.stand, y: 0.33, lean: 0.02, nod: -0.5, turn: Math.PI },
  look: { ...POSES.stand, lean: 0.12, nod: 0.6 },
};
// 짐을 챙긴 동료들. 나르기는 셋째 장면에서 주인공이 일으켜 준 그 사람이다
const PALS = [
  { name: 'porter', x: 4.0, z: 1.75, turn: -Math.PI / 2 + 0.45 },
  { name: 'pusher', x: -3.45, z: 1.75, turn: Math.PI / 2 - 0.45 },
  { name: 'holder', x: -2.5, z: 1.6, turn: Math.PI / 2 - 0.75 },
];

export function createHomeward() {
  const night = { sounds: [] };
  let clock = 0,
    met = false,
    found = -1,
    from = null;

  function reset() {
    const hero = Object.assign(make({ ...P.lean }, 0, faceAt(0) + GAP), { state: 'wait' }),
      pals = PALS.map((p, i) => Object.assign(make({ ...P.wait, turn: p.turn }, p.x, p.z), { ...p, i, state: 'wait' }));
    Object.assign(night, {
      hero,
      pals,
      all: [hero, ...pals],
      depth: 0,
      shake: 0,
      lamp: 1,
      moon: 0,
      near: false,
      off: false, // 불이 꺼졌다
      since: 0, // 꺼진 뒤 지난 시간. 뒤에서 보고 있을 때만 흐른다
      empty: 0, // 모두 나간 뒤 지난 시간
      done: false,
      picture: { x: DRAWING.x, y: DRAWING.y, z: 0.058, turn: 0, tilt: 0.045, fold: 0, held: false, kept: false },
      bag: 0, // 가방을 손에 든 정도
    });
    clock = 0;
    met = false;
    found = -1;
    for (const w of night.all) w.body.tip = 0;
  }
  reset();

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
  const act = {
    wait(t, dt) {
      const { hero, pals } = night,
        { body } = hero,
        r = t % 13;
      go(hero, 0, faceAt(night.depth) + GAP, dt, 0.9);
      body.set({ ...P.lean, shrug: breath(1.6, 0.012), nod: 0.2 + breath(1.6, 0.04) });
      if (r > 1.5 && r < 4) body.set({ look: 1.25, nod: -0.16, roll: -0.03 }); // 벽의 그림을 본다
      // 동료가 손짓하면 고개를 젓고, 단추를 두드려 보인 뒤 이쪽을 본다. 꺼 주어야 갈 수 있다
      if (r > 6.6 && r < 8.2) body.set({ look: -1.1 + Math.sin((r - 6.6) * 8.5) * 0.35, nod: 0.05 });
      if (r > 8.2 && r < 10.6) {
        const pat = Math.max(0, Math.sin((r - 8.2) * 9)) * 0.045;
        body.set({ look: r > 9 ? 0.02 : 0.7, nod: r > 9 ? -0.08 : 0.2, cross: 0 });
        put(hero, 0, body.x + 0.27, 0.52, faceAt(night.depth) + 0.05 + pat, dt, true);
      }
      pals.forEach(p => (p.call = p.i === 2 && r > 4.4 && r < 6.6));
      if (night.near) enter(hero, 'brace');
    },
    brace(t, dt) {
      const { hero } = night;
      go(hero, 0, faceAt(night.depth) + (t < 0.45 ? 0.22 : 0.17), dt, 2);
      night.shake = 0.3;
      hero.body.set({ ...POSES.brace, look: 0.3, nod: 0.3, shrug: 0.03 + tremble(clock, 0.007), roll: tremble(clock, 0.012, 0.5) });
      if (!night.near && t > 0.6) enter(hero, 'wait');
    },
    sink(t, dt) {
      const { hero } = night,
        { body } = hero,
        k = clamp((t - 0.55) / SINK, 0, 1);
      night.depth = ease(k);
      // 나가떨어질 줄 알고 웅크린다
      if (t < 0.95) {
        body.set({ ...POSES.brace, look: 0, nod: 0.62, shrug: 0.05 + tremble(clock, 0.008), roll: tremble(clock, 0.014, 0.5) });
        night.shake = t < 0.55 ? 0.35 : 0;
      } else {
        // 떠밀리지 않는다. 어깨가 풀리고, 돌아보며 등을 맡긴다
        body.set({ ...P.lean, cross: 0, y: 0.3, shrug: 0, look: t < 1.9 ? 1.05 : 0.5, nod: t < 1.9 ? 0.05 : -0.2 });
      }
      body.stride = 0.16;
      go(hero, 0, faceAt(night.depth) + (t < 0.95 ? 0.18 : GAP), dt, 2);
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
      go(hero, 0, faceAt(1) + GAP, dt, 1);
      hero.body.set({ ...P.lean, cross: 0, look: t > 0.9 ? 0.75 : 0, nod: t > 0.9 ? -0.5 : 0.05, shrug: breath(1.4, 0.01) });
      if (t > 2.9) enter(hero, 'free');
    },
    // 단추에서 등을 뗀다. 도로 튀어나올까 봐 돌아서서 손을 내민 채 기다린다. 가만히 있다. 두 번 토닥인다
    free(t, dt) {
      const { hero } = night,
        { body } = hero,
        far = go(hero, 0.02, t < 3.1 ? 1.62 : 1.25, dt, 0.9);
      if (t < 0.7) return void body.set({ ...POSES.stand, turn: 0.2, nod: 0.1 });
      body.set({ ...POSES.stand, turn: Math.PI, y: 0.27, lean: 0.14, wide: 0.1, nod: 0.1, shrug: 0.02, ...at(0.05, 0.0, 0.18) });
      if (t > 2.4) body.set({ ...POSES.stand, turn: Math.PI, nod: 0.12, shrug: -0.015 });
      if (t > 3.5 && far < 0.1) {
        const pat = Math.max(0, Math.sin((t - 3.5) * 7)) * 0.05;
        body.set({ y: 0.29, nod: 0.3 });
        put(hero, 1, body.x + 0.1, 0.5, faceAt(1) + 0.045 + (t < 4.5 ? pat : 0), dt, true);
      }
      if (t > 5.2) enter(hero, 'see');
    },
    // 이쪽을 본다. 꾸벅, 고맙다고 한다
    see(t, dt) {
      const { hero } = night,
        bow = t > 1.7 && t < 2.9 ? Math.sin(((t - 1.7) / 1.2) * Math.PI) : 0;
      go(hero, 0.1, 1.6, dt, 0.7);
      hero.body.set({ ...POSES.stand, turn: 0, nod: -0.06 + bow * 0.5, lean: bow * 0.42, shrug: breath(1.4, 0.008) });
      if (t > 3.9) enter(hero, 'bench');
    },
    bench(t, dt) {
      const { hero } = night;
      if (walk(hero, ON.x, 1.38, dt, 1.05) < 0.1) {
        hero.body.set({ ...POSES.stand, turn: Math.PI, nod: -0.55 }); // 그림을 올려다본다
        if (hero.look ? (hero.look += dt) > 1.1 && night.pals[0].there : (hero.look = dt)) enter(hero, 'climb');
      }
    },
    climb(t, dt) {
      const { hero } = night,
        { body } = hero,
        k = clamp((t - 0.15) / 0.75, 0, 1);
      body.up = from.up + (BENCH.y - from.up) * ease(clamp(k * 1.35, 0, 1));
      glideTo(body, ON.x, from.z + (0.62 - from.z) * ease(clamp(k * 1.35 - 0.35, 0, 1)));
      body.set({ ...POSES.rise, turn: Math.PI, y: 0.2 + k * 0.08, lean: 0.75 - k * 0.5, nod: -0.1 });
      if (k < 0.7) hero.kneel = 1;
      if (t > 1.2) enter(hero, 'tiptoe');
    },
    // 손끝이 조금 모자란다. 동료를 내려다보고, 동료가 고개를 끄덕인다
    tiptoe(t, dt) {
      const { hero } = night,
        { body } = hero;
      go(hero, ON.x, ON.z, dt, 0.7);
      if (t < 0.6) return void body.set({ ...POSES.stand, turn: Math.PI, nod: -0.4 });
      if (t < 2.3) {
        const s = Math.sin((t - 0.6) * 9);
        body.set({ ...P.tip, y: 0.325 + s * 0.008 });
        for (const i of [0, 1]) put(hero, i, body.x + (i ? 0.13 : -0.13), body.up + 0.72 + (i ? s : -s) * 0.012, 0.2, dt, true);
        return;
      }
      if (t < 3.4) return void body.set({ ...POSES.stand, turn: Math.PI - 0.5, look: 1.0 * Math.sign(1), nod: 0.5 });
      enter(hero, 'leap');
    },
    leap(t, dt) {
      const { hero, picture: p } = night,
        { body } = hero;
      go(hero, ON.x, ON.z, dt, 0.7);
      if (t < 0.3) return void body.set({ ...P.tip, y: 0.2, lean: 0.12, nod: -0.4, ...at(0.05, -0.12, -0.08) });
      if (t - dt < 0.3) body.vh = 1.75;
      body.set({ ...P.tip });
      if (!p.held)
        for (const i of [0, 1]) put(hero, i, p.x + (i ? 0.17 : -0.17), Math.min(body.up + body.hop + 0.7, p.y - 0.28), 0.14, dt, true);
      if (t > 0.5 && !p.held) ((p.held = true), night.sounds.push({ event: 'tear', who: hero }));
      if (p.held) {
        p.turn = Math.PI + 0; // 그림은 아직 벽을 등지고 있다
        carryBack(dt);
      }
      if (t > 1.3) enter(hero, 'show');
    },
    // 돌아서서 동료에게 보여 준다. 큰 사람과 작은 사람이 집 앞에 서 있는 그림이다
    show(t, dt) {
      const { hero, picture: p } = night,
        { body } = hero;
      go(hero, ON.x, 0.62, dt, 0.6);
      body.set({ ...POSES.stand, turn: 0.12, nod: t < 2.4 ? 0.1 : 0.6, look: t < 2.4 ? 0.35 : 0 });
      p.turn = body.now.turn;
      carry(dt, 0.29);
      if (t > 4.2) enter(hero, 'tuck');
    },
    // 반으로, 또 반으로 접어 품에 넣고 손으로 덮는다
    tuck(t, dt) {
      const { hero, picture: p } = night,
        { body } = hero;
      halt(hero, dt);
      body.set({ ...POSES.stand, turn: 0.12, nod: 0.55, lean: 0.05 });
      p.turn = body.now.turn;
      if (t < 3.3) {
        p.fold = clamp((t - 0.2) / 2.6, 0, 1);
        return carry(dt, 0.4 + ease(clamp((t - 2.7) / 0.6, 0, 1)) * 0.07, 0.19 - ease(clamp((t - 2.7) / 0.6, 0, 1)) * 0.06);
      }
      p.kept = true;
      for (const i of [0, 1]) put(hero, i, body.x + (i ? -0.035 : 0.035), body.up + 0.43 - i * 0.04, body.z + 0.135, dt, true);
      if (t > 4.6) enter(hero, 'hop');
    },
    hop(t, dt) {
      const { hero } = night,
        { body } = hero;
      if (t < 0.45) return void (go(hero, ON.x - 0.05, 0.85, dt, 1), body.set({ ...POSES.rise, turn: 0, y: 0.17, nod: 0.3 }));
      const k = clamp((t - 0.45) / 0.42, 0, 1);
      body.up = BENCH.y * (1 - k * k);
      glideTo(body, ON.x - 0.05, 0.85 + (1.4 - 0.85) * k);
      body.set({ ...POSES.stand, turn: 0, y: k < 1 ? 0.3 : 0.2, lean: 0.15, ...at(0.13, -0.02, 0.05) });
      if (t > 1.15) enter(hero, 'bag');
    },
    bag(t, dt) {
      const { hero } = night,
        { body } = hero,
        far = walk(hero, BAG.x + 0.3, BAG.z + 0.06, dt, 1);
      if (far > 0.1 && !night.bag) return void (hero.t = 0);
      body.set({
        ...POSES.stand,
        turn: -Math.PI / 2 + 0.35,
        y: t < 0.75 ? 0.17 : 0.315,
        lean: t < 0.75 ? 0.5 : 0,
        nod: t < 0.75 ? 0.4 : 0.05,
      });
      if (t > 0.4 && t < 0.8) put(hero, 0, BAG.x + 0.1, 0.3, BAG.z + 0.08, dt);
      if (t > 0.7) night.bag = Math.min(1, night.bag + dt * 5);
      if (t > 1.6) enter(hero, 'walk');
    },
    walk(t, dt) {
      const { hero } = night,
        { body } = hero,
        far = walk(hero, GATE.x + 0.85, PATH, dt, 0.98);
      body.set({ ...at(0.03, -0.225, 0.02), lean: 0.05 });
      if (Math.abs(body.x - 0.1) < 0.9) body.set({ look: 0.95, nod: 0.12 }); // 지나며 단추를 한 번 본다
      if (far < 0.12) enter(hero, 'last');
    },
    // 문 앞에서 돌아본다. 손을 한 번 들고 간다
    last(t, dt) {
      const { hero } = night,
        { body } = hero;
      if (t < 3) {
        halt(hero, dt);
        body.set({ ...POSES.stand, turn: 0.75, look: t > 0.4 ? -0.35 : 0, nod: -0.06 });
        if (t > 1.3 && t < 2.5) body.set({ rx: 0.1, ry: 0.2, rz: 0.09 + Math.sin((t - 1.3) * 10) * 0.03 });
        return;
      }
      walk(hero, GATE.x - 1.3, GATE.z, dt, 0.95);
      if (body.x < GATE.x - 1.1) enter(hero, 'gone');
    },
    gone() {},
  };
  function glideTo(body, x, z) {
    body.vx = body.vz = 0;
    body.x += (x - body.x) * 0.2;
    body.z = z;
  }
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
    for (const i of [0, 1]) put(hero, i, p.x + (i ? 0.2 : -0.2), Math.min(p.y - 0.08, body.up + body.hop + 0.66), p.z, dt);
  }

  /* ---------- 동료들 ---------- */
  function pal(who, dt) {
    const { hero } = night,
      { body, i, t } = who,
      s = hero.state,
      face = toward(who, hero.body.x, hero.body.z);
    if (who.state === 'gone') return;
    // 문을 나선다
    if (who.state === 'leave') {
      if (t < who.wait) return void (halt(who, dt), body.set({ ...P.wait, turn: face, nod: 0.05 }));
      const inside = body.x > GATE.x + 0.7;
      walk(who, inside ? GATE.x + 0.55 : GATE.x - 1.3, inside ? (i ? PATH : PATH - 0.3) : GATE.z, dt, 1.02 + i * 0.04);
      if (body.x < GATE.x - 1.1) who.state = 'gone';
      return;
    }
    if (i === 0) {
      // 작업대 곁에서 지켜 준다
      if (['bench', 'climb', 'tiptoe', 'leap', 'show', 'tuck', 'hop'].includes(s)) {
        const x = ON.x + (s === 'show' || s === 'tuck' ? 0.95 : 0.6),
          z = s === 'show' || s === 'tuck' ? 1.55 : 1.36,
          far = walk(who, x, z, dt, 1.25);
        who.there = far < 0.15;
        if (!who.there) return;
        const look = { ...POSES.stand, turn: toward(who, ON.x, 0.5), nod: -0.45 };
        body.set(look);
        if (s === 'climb') body.set({ y: 0.25, lean: 0.3, nod: -0.2, ...at(-0.02, 0.1, 0.19) });
        if (s === 'tiptoe') body.set({ nod: hero.t > 2.7 ? -0.2 + Math.sin((hero.t - 2.7) * 11) * 0.28 : -0.5, ...at(0.03, 0.06, 0.17) }); // 끄덕끄덕
        if (s === 'leap') body.set({ y: 0.28, wide: 0.11, ...at(0.06, 0.15, 0.17) }); // 떨어지면 받으려고
        if (s === 'show') body.set({ nod: -0.3, lean: 0.12, look: Math.sin(hero.t * 1.3) * 0.12 });
        if (s === 'hop') body.set({ y: 0.27, lean: 0.12, ...at(0.02, 0.08, 0.18) });
        return;
      }
      if (s === 'bag') return void (halt(who, dt), body.set({ ...P.wait, turn: face, nod: 0.1 }));
      if (['walk', 'last', 'gone'].includes(s)) {
        // 나란히 걷다가 문 앞에서 먼저 나간다
        const ahead = hero.body.x < -3.6 || s !== 'walk';
        if (ahead) return void ((who.wait = 0), (who.state = 'leave'), (who.t = 0));
        walk(who, Math.max(GATE.x + 0.8, hero.body.x - 0.62), PATH - 0.5, dt, 1.5);
        return;
      }
    } else if (s === 'walk' && hero.body.x < 1.2) {
      who.wait = i === 1 ? 0.2 : 0.9;
      who.state = 'leave';
      who.t = 0;
      return;
    }
    go(who, who.x, who.z, dt, 0.8);
    const r = (t + i * 4.7) % 12;
    body.set({ ...P.wait, turn: who.turn, shrug: breath(1.5, 0.012, i), nod: 0.2 + breath(1.5, 0.04, i) });
    if (!night.off && s !== 'sink') {
      if (i === 1 && r > 4 && r < 6) body.set({ y: 0.325, lean: -0.2, nod: -0.55, shrug: 0.04, ...at(0.1, 0.2, 0.02) }); // 기지개
      if (i === 0 && r > 5 && r < 9) body.set({ nod: 0.6 + Math.sin((r - 5) * 3) * 0.1, lean: 0.14 }); // 존다
      if (who.call) body.set({ turn: face, nod: -0.05, lx: 0.07, ly: 0.14, lz: 0.13 + Math.sin(clock * 9) * 0.06 }); // 어서 가자
      if (night.near) body.set({ turn: face, nod: -0.1, shrug: 0.03, lean: 0.12 });
      return;
    }
    // 꺼지는 것을 숨죽여 본다
    body.set({ turn: face, nod: -0.05, look: 0, shrug: s === 'sink' ? 0.03 : 0.005 });
    if (s === 'dark') body.set({ look: hero.t > 0.7 + i * 0.25 ? 0.2 : 0, nod: hero.t > 0.7 + i * 0.25 ? -0.45 : 0 });
  }

  /* ---------- 처음 들켰을 때 ---------- */
  function caught(t) {
    const seen = i => t > FOUND.stare + i * 0.25;
    night.hero.body.set({ ...P.lean, look: 0, nod: seen(0) ? -0.12 : 0.25, shrug: seen(0) ? 0.03 : 0 });
    night.pals.forEach((p, i) =>
      p.body.set({ ...P.wait, turn: p.turn, look: seen(i + 1) ? -p.turn * 0.75 : 0, nod: seen(i + 1) ? -0.08 : 0.25 }),
    );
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
  // watched는 뒤에서 보고 있는가. 끈 뒤의 이야기는 보는 사람이 있을 때만 흐른다
  night.step = (dt, watched = true) => {
    const { hero, all, pals } = night;
    if (night.off && !night.lamp && !watched) return;
    clock += dt;
    night.shake = 0;
    if (night.off) {
      night.since += dt;
      if (!night.lamp) night.moon = ease(clamp((hero.state === 'dark' ? hero.t - 0.35 : 3) / 2.2, 0, 1));
    }
    for (const who of all) begin(who, dt);
    if (found >= 0 && found < FOUND.up) {
      found += dt;
      caught(found);
      hero.t = pals[0].t = 0;
    } else {
      act[hero.state](hero.t, dt);
      for (const who of pals) pal(who, dt);
    }
    if (hero.state === 'gone' && pals.every(p => p.state === 'gone')) {
      night.empty += dt;
      if (night.empty > 9.5) night.done = true;
    }
    for (const who of all) if (who.state !== 'gone') (settle(who, dt), who.body.step(dt));
  };
  return night;
}
