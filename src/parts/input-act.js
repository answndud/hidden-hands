// 입력창 뒤의 두 일꾼. 화면과 상관없는 계산만 한다. 1은 일꾼의 키, x는 뒷면에서 본 오른쪽이 +.
//   찍는 이(0)  활자를 들고 글자 자리를 따라다니며 종이 뒤에서 찍는다. 지우면 소매로 문지른다
//   고르는 이(1) 활자 상자를 뒤져 하나씩 던져 준다
// 칠 값은 건드리지 않는다. 늦게 찍히거나 거꾸로 찍히는 것은 앞면에 보이는 모양뿐이다.
import { createBody } from '../worker/body.js';
import { caught, glide, hands, RUSH, SEEN, sigh, STAND, STILL, tremble } from '../worker/moves.js';
import { clamp, random } from '../util.js';

const BEAT = 0.15, // 한 번 찍는 데 걸리는 시간
  FLIGHT = 0.16; // 활자가 날아가는 시간
const IDLE = [
    { ...STAND, y: 0.38, turn: -0.35, nod: 0.3, shrug: -0.02, ...hands(-0.06, -0.2, 0.14) }, // 활자를 배에 안고 섰다
    { ...STAND, y: 0.36, lean: 0.15, turn: -0.9, nod: 0.35, shrug: -0.02, ...hands(-0.04, -0.12, 0.2) }, // 상자에 기대 섰다
  ],
  READY = { ...STAND, y: 0.34, lean: 0.05, turn: Math.PI, shrug: 0.09, nod: -0.05, wide: 0.15, ...hands(-0.03, 0.02, 0.18) },
  RAISE = { ...READY, lean: -0.22, y: 0.38, shrug: 0.05, ...hands(-0.03, 0.2, 0.02) },
  STAMP = { ...READY, lean: 0.42, y: 0.32, nod: 0.3, ahead: -0.12, ...hands(-0.03, 0.05, 0.31) },
  DIG = { ...STAND, y: 0.3, lean: 0.95, turn: Math.PI / 2, nod: 1, shrug: 0.03, wide: 0.12 },
  THROW = { ...STAND, y: 0.4, lean: -0.2, turn: Math.PI / 2, shrug: 0.05, nod: -0.2, wide: 0.14, ...hands(0.05, 0.28, 0.14) };

// 저글링하던 활자. 들키는 순간 두 개는 떨어지고, 하나는 헬멧 위에 얹혔다가 정적 속에서 미끄러져 떨어진다
// 돌려주는 값은 일꾼의 자리에서 잰 [옆, 높이, 앞, 각도]
export const SLIP = STILL + 0.95;
const fall = (from, t) => {
  const land = Math.sqrt((2 * (from - 0.08)) / 9),
    after = t - land;
  if (after < 0) return from - 4.5 * t * t;
  return 0.08 + Math.max(0, 1.1 * after - 4.5 * after * after); // 한 번 튄다
};
export function juggled(i, t) {
  if (t < SEEN) {
    const p = (t * 1.75 + i / 3) % 1,
      way = Math.floor(t * 1.75 + i / 3) % 2 ? 1 : -1;
    return [way * (p - 0.5) * 0.34, 0.62 + 4 * p * (1 - p) * 0.75, 0.26, t * 9 + i];
  }
  const [x, y, z, a] = juggled(i, SEEN - 0.001);
  if (i) {
    const s = t - SEEN,
      k = Math.min(s, 0.6);
    return [x * (1 + k) + (i - 1.5) * k * 0.7, fall(y, s), z + k * 0.4, a + Math.min(s, 0.45) * 5];
  }
  if (t < SLIP) return [0, 1.06, 0.02, 0.2];
  const s = t - SLIP;
  return [Math.min(s, 0.7) * 0.75, fall(1.06, s), 0.1 + Math.min(s, 0.7) * 0.6, 0.2 - Math.min(s, 0.47) * 7];
}

export function createAct({ w, place }) {
  // place(i)는 i번째 글자가 놓일 x. 앞면에서 잰다
  const HOME = [
      { x: w / 2 - 0.7, z: 0.5 },
      { x: -w / 2 + 0.05, z: 0.75 },
    ],
    workers = HOME.map((home, i) => {
      const body = createBody(IDLE[i]);
      Object.assign(body, home);
      body.plant();
      return { body, home, t: 0, state: 'rest' };
    }),
    [stamper, picker] = workers,
    roll = random(7);
  const act = { workers, glyphs: [], version: 0, sounds: [], state: 'rest', near: false, flying: [], seat: 0, spilled: 0, scene: null };
  let clock = 0,
    due = 0, // 다음에 찍을 수 있을 때까지
    dig = 0, // 뒤지는 시간
    toss = 0, // 던지는 시간
    wipe = 0; // 문지르는 시간

  const enter = (worker, state) => {
    worker.state = state;
    worker.t = 0;
    worker.body.stride = 0.12;
    if (worker === stamper) act.state = state;
  };
  const waiting = () => act.glyphs.findIndex(g => !g.shown);

  // next는 글자의 목록
  function type(next) {
    const old = act.glyphs;
    let same = 0;
    while (same < next.length && same < old.length && old[same].ch === next[same]) same++;
    // 한글을 짜 맞추는 동안에는 마지막 글자의 모양만 바뀐다. 새로 찍지 않는다
    if (next.length === old.length && same === next.length - 1) old[same].ch = next[same];
    else {
      if (next.length < old.length) wipe = 0.45;
      const added = next.slice(same),
        paste = added.length > 3; // 붙여 넣기는 큰 판 하나로 한꺼번에 찍는다
      act.glyphs = [...old.slice(0, same), ...added.map(ch => ({ ch, shown: false, paste, tilt: (roll() - 0.5) * 5, drop: (roll() - 0.5) * 2, wrong: 0 }))]; // prettier-ignore
      if (added.length) {
        dig = 0.25;
        toss = 0.2;
        act.flying.push({ t: 0, big: paste });
      }
      for (const worker of workers) if (worker.state !== 'work') enter(worker, 'work');
    }
    act.scene = null;
    act.seat = 0;
    act.version++;
  }

  function stamp() {
    const first = waiting(),
      late = act.glyphs.filter(g => !g.shown).length;
    // 밀리면 서두른다. 서두르면 거꾸로 찍는다
    const count = act.glyphs[first].paste ? late : late > 3 ? 2 : 1;
    for (const g of act.glyphs.slice(first, first + count)) {
      g.shown = true;
      if (!g.paste && g.ch.trim() && roll() < (late > 1 ? 0.3 : 0.08)) g.wrong = 0.55;
    }
    act.sounds.push('stamp');
    act.version++;
  }

  const play = {
    rest(worker, i, dt) {
      const breath = Math.sin(clock * 2 + i * 2);
      worker.body.set({ ...IDLE[i], shrug: IDLE[i].shrug + breath * 0.012, nod: IDLE[i].nod + breath * 0.05 });
      glide(worker.body, 'x', i ? worker.home.x : clamp(place(act.glyphs.length), -w / 2 + 0.6, w / 2 - 0.3), dt, 5, 1);
      glide(worker.body, 'z', worker.home.z, dt, 5, 1);
    },
    tense(worker, i, dt) {
      const { body } = worker,
        shake = tremble(clock + i, 0.012);
      body.set({ look: i ? 1.2 : Math.PI + 0.3 });
      if (worker.t < 0.09 + i * 0.07) return;
      if (worker.t - dt < 0.09 + i * 0.07) body.vh = 1.05;
      if (i) body.set({ ...DIG, lean: 0.5, nod: 0.1, look: 0.9, shrug: 0.11 + shake, ...hands(0.05, -0.12, 0.24) });
      else body.set({ ...READY, shrug: READY.shrug + shake });
      if (!i) glide(body, 'x', place(act.glyphs.length), dt, 9, 4);
      glide(body, 'z', i ? worker.home.z : 0.43, dt);
      if (!act.near && worker.t > 0.5) enter(worker, 'sigh');
    },
    work(worker, i, dt) {
      const { body } = worker;
      if (i) {
        if (toss > 0) body.set(THROW);
        else {
          const a = clock * 26;
          body.set({ ...DIG, lx: 0.05, ly: -0.2 + Math.sin(a) * 0.1, lz: 0.16, rx: 0.05, ry: -0.2 - Math.sin(a) * 0.1, rz: 0.16 });
        }
        glide(body, 'x', worker.home.x, dt);
        glide(body, 'z', worker.home.z, dt);
      } else {
        const at = waiting(),
          far = glide(body, 'x', place(at < 0 ? act.glyphs.length : at), dt, 16, 9);
        glide(body, 'z', 0.43, dt, 14);
        body.stride = 0.08;
        if (wipe > 0) {
          const a = clock * 30;
          body.set({ ...READY, lean: 0.3, lx: Math.sin(a) * 0.12, ly: 0.05 + Math.cos(a) * 0.08, lz: 0.31, rx: 0.06, ry: 0, rz: 0.2 });
        } else if (at >= 0) {
          body.set(due > BEAT * 0.45 ? RAISE : STAMP);
          // 아무리 멀어도 0.3초 안에는 찍는다. 치는 사람을 기다리게 하지 않는다
          if (due <= 0 && (far < 0.35 || worker.t > 0.3)) {
            stamp();
            body.speed.lean += 5;
            due = BEAT;
          }
        } else body.set(due > 0 ? STAMP : READY);
      }
      if (waiting() < 0 && wipe <= 0 && dig <= 0 && worker.t > 0.9) enter(worker, act.near ? 'tense' : 'sigh');
    },
    sigh(worker, i, dt) {
      if (act.near) return enter(worker, 'tense');
      glide(worker.body, 'z', worker.home.z + 0.1, dt, 6, 1.1);
      worker.body.vx *= Math.exp(-8 * dt);
      if (sigh(worker.body, worker.t - i * 0.18)) enter(worker, 'rest');
    },
  };

  /* 들켰을 때. 딴짓: 활자를 깔고 앉아 까딱거리고, 활자로 저글링한다. 일하는 척: 빈 종이를 찍고, 활자를 마구 던진다 */
  const lounge = t => {
    const s = Math.sin(t * 5.5);
    stamper.body.set({ ...STAND, y: 0.25, lean: -0.38, roll: s * 0.05, turn: -0.75, nod: -0.3 + Math.abs(s) * 0.22, look: s * 0.2, shrug: 0, wide: 0.07, ahead: 0.3, ...hands(0.03, 0.17, -0.09) }); // prettier-ignore
  };
  const juggle = t => {
    const a = t * 11;
    picker.body.set({ ...STAND, y: 0.38 + Math.sin(a * 2) * 0.012, turn: 0.3, nod: -0.5, wide: 0.13, lx: 0.05, ly: -0.14 + Math.max(0, Math.sin(a)) * 0.14, lz: 0.22, rx: 0.05, ry: -0.14 + Math.max(0, -Math.sin(a)) * 0.14, rz: 0.22 }); // prettier-ignore
  };
  const pound = (s, dt) => {
    const { body } = stamper;
    body.stride = 0.08;
    body.set((s * 4.5) % 1 < 0.5 ? RAISE : STAMP);
    glide(body, 'x', stamper.home.x - 0.5 + Math.sin(s * 5) * 0.8, dt, 12, 4);
    glide(body, 'z', 0.43, dt, 14);
    if ((s * 4.5) % 1 < 0.5 !== ((s - dt) * 4.5) % 1 < 0.5 && (s * 4.5) % 1 >= 0.5) act.sounds.push('stamp');
  };
  const fling = (s, dt) => {
    const beat = (s * 3.2) % 1,
      a = clock * 26;
    if (beat < 0.45)
      picker.body.set({ ...DIG, lx: 0.05, ly: -0.2 + Math.sin(a) * 0.1, lz: 0.16, rx: 0.05, ry: -0.2 - Math.sin(a) * 0.1, rz: 0.16 });
    else picker.body.set(THROW);
    if (beat >= 0.45 && ((s - dt) * 3.2) % 1 < 0.45) act.flying.push({ t: 0, big: false });
    glide(picker.body, 'x', picker.home.x, dt);
    glide(picker.body, 'z', picker.home.z, dt);
  };

  act.on = (name, value) => {
    if (name === 'value') type(value);
    else if (name === 'near') {
      act.near = true;
      for (const worker of workers) if (!act.scene && (worker.state === 'rest' || worker.state === 'sigh')) enter(worker, 'tense');
    } else if (name === 'leave') act.near = false;
    else if (name === 'press') {
      act.scene = null;
      act.sounds.push('oop');
      for (const { body } of workers) ((body.vh = 1.3), (body.speed.nod -= 5));
    }
  };
  act.caught = scene => {
    act.scene = { t: 0, ...scene };
  };
  act.step = dt => {
    clock += dt;
    for (const g of act.glyphs)
      if (g.wrong > 0 && (g.wrong -= dt) <= 0) {
        // 거꾸로 찍은 것을 슬쩍 돌려놓는다
        g.wrong = 0;
        act.version++;
      }
    if (act.scene) {
      const { first, t } = act.scene;
      act.scene.t += dt;
      // 깔고 앉았던 활자는 일하는 척할 때 집어 든다. 떨어뜨린 활자는 바닥에 남는다
      const { lazy, seen = Infinity } = act.scene;
      act.seat = first || lazy ? clamp(((lazy ? seen + 0.95 : RUSH) + 0.18 - t) / 0.18, 0, 1) : 0;
      if (first) act.spilled = act.scene.t;
      else if (lazy) act.spilled = t < seen ? 0.01 + (t % (2 / 1.75)) : SEEN + t - seen;
      for (const [at, name] of [[SEEN, 'oop'], [SEEN + 0.4, 'thud'], [SLIP + 0.47, 'thud']]) if (first && t < at && t + dt >= at) act.sounds.push(name); // prettier-ignore
    } else {
      // 저글링하다 바로 불려 가면 활자가 그대로 떨어진다
      if (act.spilled) act.spilled = Math.max(SEEN, act.spilled) + dt;
      [due, dig, toss, wipe] = [due - dt, dig - dt, toss - dt, wipe - dt];
    }
    act.flying = act.flying.filter(f => (f.t += dt / FLIGHT) < 1);
    workers.forEach((worker, i) => {
      const { body } = worker;
      worker.t += dt;
      if (act.scene) {
        const { scene } = act,
          over = caught(body, scene, dt, {
            order: scene.order + i,
            slack: t => (i ? juggle(t) : lounge(t)),
            work: s => (i ? fling(s, dt) : pound(s, dt)),
          });
        if (over && i === 1) {
          act.scene = null;
          workers.forEach(w => enter(w, act.near ? 'tense' : scene.first ? 'sigh' : 'rest'));
        }
      } else play[worker.state](worker, i, dt);
      body.step(dt);
      body.z = Math.max(0.24, body.z);
    });
  };
  return act;
}
