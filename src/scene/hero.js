// 주인공의 연기. 단추를 온몸으로 받치는 사람. 화면과 상관없는 계산만 한다. 1은 일꾼의 키.
//   lean  단추에 등을 기대 쉰다(가끔 이마를 닦고, 벽의 그림을 본다)   sit   단추를 등지고 앉아 그림을 본다
//   brace 누군가 단추에 다가왔다. 등으로 버틴다                      fly   눌려서 나가떨어진다
//   down  바닥에 넘어져 있다        run   단추로 뛰어간다            push  온몸으로 단추를 도로 밀어 넣는다
//   sigh  한숨                      pant  무릎을 짚고 헐떡인다        chalk 판에 몇 번 눌렸는지 적는다
//   found 처음 뒤집혔다. 들켰다
//   come  404에서 길을 찾아 온 날. 천장에서 사다리를 타고 미끄러져 내려와, 가방을 내려놓고 뛰어간다
import { clamp } from '../util.js';
import { createBody } from '../worker/body.js';
import { glide, hands, tremble } from '../worker/moves.js';
import { BAG, BOARD, PAST } from './opening.js';

const LIP = 0.3, // 단추의 뒤가 종이에서 나온 두께
  TRAVEL = 0.62, // 눌렀을 때 밀려 나오는 거리
  HALF = 0.58, // 손을 떼면 저절로 돌아가는 데까지. 용수철이 끊어져 나머지는 사람이 민다
  FAR = 2.5; // 아무리 떠밀려도 넘지 않는 자리
const LADDER = { x: 5.62, z: 1.75 }, // 천장으로 이어지는 사다리(opening.js)
  TOP = 5.2, // 천장의 구멍
  WAIT = 0.9; // 화면이 밝아질 때까지
export const faceAt = depth => LIP + depth * TRAVEL;

const at = (...p) => hands(...p),
  base = { roll: 0, look: 0, nod: 0, turn: 0, shrug: 0, grip: 0, gx: 0.3, gy: 0.5, cross: 0 };
// 머리가 크고 팔다리가 짧다. 헬멧이 단추를 뚫지 않으려면 등질 때는 윗몸을 세우고, 밀 때는 고개를 옆으로 돌려야 한다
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
const GAP = { lean: 0.23, sit: 0.225, brace: 0.17, push: 0.37, sigh: 0.4, pant: 0.55 };
// 처음 들켰을 때의 차례(초). 0은 종이가 옆으로 선 순간이고, 0.6초쯤 뒤에 다 돌아온다
export const FOUND = { notice: 1.5, stare: 3.1, up: 4.3, peek: 6.1, over: 7.4 };

export function createHero() {
  const body = createBody(POSES.sit, BUILD);
  body.z = faceAt(0) + GAP.sit;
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
    before = 0; // 어느 자세에서 쉬고 있었는가

  const enter = state => {
    hero.state = state;
    hero.t = 0;
    hero.sounds.push({ state, who: hero });
    if (state === 'chalk') done = heaves = before = 0;
    body.slip = 0;
    body.stride = 0.17;
  };
  const back = (gap, dt, fast = 6, most = 1) => glide(body, 'z', faceAt(hero.depth) + gap, dt, fast, most),
    home = dt => glide(body, 'x', 0, dt, 6, 1.2),
    breath = (rate, size) => Math.sin(clock * rate) * size;
  // 한숨. 어깨가 올라갔다가 툭 떨어지고 팔이 덜렁거린다. 끝나면 true
  const sigh = (t, turn) => {
    if (t < 0.12) return false; // 정말 갔나, 한 박자 굳어 있다
    if (t < 0.72) return (body.set({ ...POSES.inhale, turn }), false);
    const z = POSES.slump.lz + Math.sin((t - 0.72) * 6) * 0.05 * Math.exp(-(t - 0.72) * 1.4);
    if (t < 2.3) body.set({ ...POSES.slump, turn, lz: z, rz: z });
    return t >= 2.3;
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
    lean(t, dt) {
      const p = POSES.lean,
        round = t % 15;
      body.set({ ...p, shrug: breath(1.9, 0.01), nod: p.nod + breath(1.9, 0.04) });
      // 이마를 닦는다
      if (round > 3.4 && round < 5.3) {
        const wipe = Math.sin((round - 3.4) * 7) * 0.045;
        body.set({ nod: 0.2, look: 0.1 - wipe, cross: 0.6, rx: -0.01 + wipe, ry: 0.2, rz: 0.12 });
      }
      // 그림이 있는 쪽을 가만히 본다. 고개가 조금 기운다
      if (round > 7.5 && round < 12) body.set({ look: 1.25, nod: -0.16, roll: -0.03 });
      back(GAP.lean, dt, 5, 0.9);
      home(dt);
      if (hero.chalked < hero.presses && calm > 1.5) return enter('chalk');
      if (calm > 24) enter('sit');
    },
    sit(t, dt) {
      const p = POSES.sit;
      body.set({ ...p, shrug: breath(1.6, 0.01), look: 1.15 + breath(0.5, 0.05), nod: -0.2 + breath(1.6, 0.025), roll: -0.04 });
      back(GAP.sit, dt, 5, 0.8);
      home(dt);
    },
    brace(t, dt) {
      const look = side * 1.35,
        nod = clamp((0.6 - high) * 0.35, -0.45, 0.3);
      body.set({ look, nod });
      if (t < 0.1) return; // 고개가 먼저 홱 돈다
      if (t - dt < 0.1) {
        body.vh = 0.95;
        body.stride = 0.1;
      }
      const k = Math.min(1, t / 2.5); // 오래 버틸수록 더 떤다
      hero.shake = 0.25 + k * 0.4;
      body.set({ ...POSES.brace, look, nod, shrug: 0.02 + tremble(clock, 0.006 + k * 0.005), y: POSES.brace.y - k * 0.025 + tremble(clock, 0.004, 0.8), roll: tremble(clock, 0.012 + k * 0.012, 0.5) }); // prettier-ignore
      back(t < 0.45 ? GAP.brace + 0.05 : GAP.brace, dt, 14, 3); // 윗몸을 세운 다음에 붙는다
      glide(body, 'x', 0, dt);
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
      back(GAP.push, dt, 12, 3);
      glide(body, 'x', 0, dt);
      if (hero.held) {
        // 누르고 있으면 아무리 밀어도 꿈쩍하지 않는다. 발만 헛돈다
        heaves = 0;
        hero.t = 0;
        hero.shake = 0.8;
        const slide = (clock * 2.4) % 1;
        body.set({ ...POSES.heave, look: POSES.heave.look * side, ahead: -0.12 - slide * 0.09, y: 0.225 - slide * 0.015 + tremble(clock, 0.004), shrug: 0.02 + tremble(clock, 0.007), nod: tremble(clock, 0.03, 0.5) }); // prettier-ignore
        return;
      }
      if (aim > 0) {
        const beat = 0.62 + hero.tired * 0.34,
          count = Math.floor(t / beat),
          k = (t % beat) / beat;
        // 몸을 당겼다가, 온몸을 던져 민다
        const now = k < 0.52 ? POSES.coil : POSES.heave;
        body.set({ ...now, look: now.look * side });
        hero.shake = k > 0.6 ? 0.5 : 0;
        if (k >= 0.6 && heaves <= count) {
          heaves = count + 1;
          aim = aim > 0.25 ? aim - (hero.tired > 0.5 ? 0.15 : 0.2) : 0;
          hero.sounds.push({ event: aim ? 'heave' : 'shut', who: hero });
        }
        done = 0;
        return;
      }
      body.set({ ...POSES.heave, look: POSES.heave.look * side, shrug: 0.02 + tremble(clock, 0.004) });
      done += dt;
      if (done > 0.5) enter(hero.near ? 'brace' : hero.tired > 0.55 ? 'pant' : 'sigh');
    },
    sigh(t, dt) {
      if (hero.near) return enter('brace');
      back(GAP.sigh, dt, 6, 1.1);
      if (sigh(t, -0.35)) enter('lean');
    },
    pant(t, dt) {
      if (hero.near && t > 0.8) return enter('brace');
      const heavy = Math.sin(t * 7.5);
      body.set({
        ...POSES.knees,
        turn: -0.35,
        y: POSES.knees.y + heavy * 0.01,
        shrug: 0.01 + heavy * 0.025,
        nod: 0.25 - heavy * 0.1,
        lean: POSES.knees.lean - heavy * 0.05,
      });
      back(GAP.pant, dt, 6, 1.1);
      if (t > 3.4) enter('sigh');
    },
    // 분필로 눌린 횟수를 적고 돌아온다
    chalk(t, dt) {
      if (hero.near && t > 0.25) return enter(Math.abs(body.x) > 0.3 ? 'run' : 'brace');
      const column = Math.floor((PAST + hero.chalked) / 5) % 9,
        spot = BOARD.x + ((90 + column * 104) / 1024 - 0.5) * BOARD.w - 0.15, // 적을 자리가 오른손 앞에 온다
        there = Math.abs(body.x - spot) < 0.08;
      body.stride = 0.2;
      if (!there && !done) {
        glide(body, 'x', spot, dt, 5, 0.95);
        glide(body, 'z', 0.95, dt, 5, 0.8);
        body.set({ ...POSES.stand, turn: -Math.PI / 2 + 0.1, nod: 0.12 });
        before = t;
        return;
      }
      glide(body, 'x', spot, dt, 5, 0.6);
      glide(body, 'z', 0.34, dt, 5, 0.8);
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
      if (rest < 1.5) return body.set({ lean: -0.06, nod: -0.05, ...at(0.04, -0.23, 0.03) });
      done = 0;
      heaves = 0;
      enter('back');
    },
    back(t, dt) {
      if (hero.near) return enter('run');
      glide(body, 'z', faceAt(hero.depth) + GAP.lean + 0.15, dt, 4, 0.7);
      body.stride = 0.2;
      body.set({ ...POSES.stand, turn: Math.PI / 2 - 0.1, nod: 0.16 });
      if (glide(body, 'x', 0, dt, 5, 0.95) < 0.06) enter('lean');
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
      enter('run');
    },
    // 앉아 있다가 들켰다: 정적 → 고개만 돌려 이쪽을 본다 → 벌떡 → 열심히 버티는 척 → 흘끔 → 한숨
    found(t, dt) {
      const F = FOUND;
      if (t < F.notice) return body.set({ ...POSES.sit, look: 1.15, nod: -0.2, roll: -0.04 });
      if (t < F.up) {
        body.set({ ...POSES.sit, look: 0.05, nod: t < F.stare ? -0.16 : -0.02, shrug: 0.02 });
        if (t > F.stare) body.set({ look: -0.75, nod: 0.05 }); // 못 본 척 딴 데를 본다
        return;
      }
      if (t - dt < F.up) {
        body.vh = 0.8;
        body.stride = 0.1;
      }
      const show = Math.sin(t * 5);
      hero.shake = 0.3;
      body.set({
        ...POSES.brace,
        look: -0.9,
        nod: 0.35,
        y: POSES.brace.y + show * 0.012,
        shrug: 0.03 + tremble(clock, 0.012),
        roll: tremble(clock, 0.02, 0.5),
      });
      back(GAP.brace, dt, 12, 3);
      home(dt);
      if (t > F.peek) body.set({ look: 0.05, nod: -0.05, y: POSES.brace.y, roll: 0, shrug: 0.02 });
      if (t > F.peek + 0.75) body.set({ look: -0.9, nod: 0.3 });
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
      if (['lean', 'sigh', 'sit'].includes(hero.state) || (hero.state === 'found' && hero.t > FOUND.up)) enter('brace');
    } else if (name === 'leave') hero.near = false;
    else if (name === 'release') hero.held = false;
    else if (name === 'press') {
      hero.held = true;
      hero.presses++;
      hero.tired = Math.min(1, hero.tired + 0.13);
      calm = 0;
      aim = HALF;
      done = 0;
      heaves = 0;
      if (hero.state === 'come') return; // 아직 받칠 사람이 없다
      const gap = body.z - faceAt(hero.depth),
        close = gap < 0.72 && Math.abs(body.x) < BUTTON_REACH;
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
    if (met || hero.held || !['sit', 'lean'].includes(hero.state)) return (met = true);
    met = true;
    enter('found');
  };
  // 출근한다. 받칠 사람이 없어 단추는 밀려 나와 있다
  hero.arrive = () => {
    met = true;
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
    if (!met && hero.state === 'lean') enter('sit');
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
    play[hero.state](hero.t, dt);
    body.tip *= Math.exp(-dt * 2);
    // 가까운 쪽으로 돈다
    const spin = body.to.turn - body.now.turn;
    if (Math.abs(spin) > Math.PI) body.now.turn += Math.sign(spin) * Math.PI * 2;
    body.step(dt);
    const wall = faceAt(hero.depth) + 0.135;
    if (body.z < wall && Math.abs(body.x) < BUTTON_REACH) {
      body.z = wall;
      body.vz = Math.max(0, body.vz);
    }
    body.z = Math.min(FAR + 0.3, body.z);
  };
  return hero;
}
const BUTTON_REACH = 1.85;
