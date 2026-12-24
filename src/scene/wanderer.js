// 길 잃은 일꾼의 연기. 문은 머리 위에 있는데, 지도를 거꾸로 들고 있어서 맨 아래에서 찾는다. 화면과 상관없는 계산만 한다.
//   read  지도를 들여다본다          lap   지도대로 걷는다. 한 바퀴 돌아 제자리다   again 제 발자국을 보고 한숨 쉰다
//   found 뒤집혔다. 지도를 내밀어 길을 묻는다    follow 누른 자리로 따라간다   nope 여기도 아니다
//   knock 단추에 다가오면 지도에 그려진 대로 맨 아래의 획을 두드려 본다. 앞면에서는 문이 아니라 ㄴ이 떨린다
//   door  문이 열렸다. 지도를 바로 들고, 그제야 위를 보고, 절하고, 사다리를 올라 나간다
import { clamp, ease } from '../util.js';
import { hands } from '../worker/moves.js';
import { POSES } from './hero.js';
import { LAYOUTS, PLACES, RISE } from './lost-letters.js';
import { DEEP } from './timber.js';
import { begin, go, make, put, settle, toward } from './troupe.js';

const AWAY = Math.PI, // 지도가 거꾸로다
  START = 0.5, // 맴도는 길에서 멈추는 자리(각도)
  EAR = 0.5, // 획 앞에서 종이까지의 거리
  AJAR = 0.07, // 앞에서 누르고 있는 동안 문이 들리는 높이
  STARE = { z: 2.35, turn: 1.4, look: 2.5, bow: 3.45, go: 4.2 }, // 문이 열린 뒤의 차례(초)와, 지도를 바로 드는 자리
  stand = POSES.stand;

export function createWanderer(kind = 'wide') {
  let P = PLACES[kind];
  const round = a => [P.POST.x + Math.sin(a) * P.POST.r, P.POST.z + Math.cos(a) * P.POST.r],
    [x, z] = round(START),
    still = () => ({ x: 0, y: 0, tilt: 0 }),
    hero = {
      ...make({ ...stand, turn: 0.25 }, x, z),
      sounds: [],
      near: false,
      met: false,
      held: false,
      open: 0,
      done: false,
      sway: { strokes: Object.fromEntries(Object.keys(LAYOUTS.wide.strokes).map(id => [id, still()])) },
    },
    { body } = hero,
    { mieum, nieun } = hero.sway.strokes,
    shiver = still(),
    map = (hero.map = { x, y: 0.4, z, turn: 0, tilt: 0, roll: AWAY, lost: false });
  let clock = 0,
    eye = 0, // 커서가 있는 쪽(방의 x)
    aim = null, // 누른 자리
    from = 0, // 바퀴를 시작한 각도
    hears = false, // 문 쪽에서 기척이 났다. 한 번 가서 두드려 본다
    lift = 0, // 눌려서 들린 정도
    rung = 0, // 사다리를 오르는 걸음
    knocks = 0;
  const enter = state => {
      hero.state = state;
      hero.t = 0;
      knocks = 0;
    },
    say = event => hero.sounds.push({ event, who: hero }),
    once = (at, t, dt) => t >= at && t - dt < at,
    halt = dt => ((body.vx *= Math.exp(-dt * 14)), (body.vz *= Math.exp(-dt * 14))),
    curious = () => hears && ((hears = false), enter('knock'), true);
  let held = 1; // 지도를 두 손에 다 든 정도. 늘어뜨렸다가 다시 들 때 몸 앞으로 옮겨 온다
  // 두 손으로 지도를 든다. far는 몸에서 떨어진 거리, high는 높이, tilt는 뒤로 눕힌 정도
  function hold(dt, { far = 0.24, high = 0.32, tilt = -0.5, roll = AWAY } = {}) {
    const s = Math.sin(body.now.turn),
      c = Math.cos(body.now.turn),
      f = Math.min(1, dt * 16);
    held = Math.min(1, held + dt * 4);
    const near = held < 1 ? 1 - (1 - held ** 2 * 0.5) ** (dt * 120) : 1;
    map.x += (body.x + s * far - map.x) * near;
    map.z += (body.z + c * far - map.z) * near;
    map.y += (body.hip() + body.hop + high - 0.23 - map.y) * f;
    map.turn = body.now.turn;
    map.tilt += (tilt - map.tilt) * f;
    map.roll += (roll - map.roll) * Math.min(1, dt * 7);
    for (const i of [0, 1]) {
      const side = i ? -0.2 : 0.2;
      put(hero, i, map.x + c * side, map.y - 0.03, map.z - s * side, dt);
    }
  }
  // 한 손에 늘어뜨린다
  function dangle(dt) {
    held = 0;
    const s = Math.sin(body.now.turn),
      c = Math.cos(body.now.turn),
      f = Math.min(1, dt * 12);
    map.x += (body.x + c * 0.27 + s * 0.03 - map.x) * f;
    map.z += (body.z - s * 0.27 + c * 0.03 - map.z) * f;
    map.y += (0.24 - map.y) * f;
    map.turn = body.now.turn + 0.9;
    map.tilt += (0.12 - map.tilt) * f;
    put(hero, 0, map.x, map.y + 0.16, map.z, dt);
  }
  const breath = () => Math.sin(clock * 1.8) * 0.01;

  const play = {
    read(t, dt) {
      halt(dt);
      // 들여다보다가, 옆으로 돌려 보고, 도로 거꾸로 든다. 사이사이 이쪽저쪽을 본다. 위만 안 본다
      const roll = t > 2.2 && t < 3.6 ? AWAY + Math.PI / 2 : AWAY,
        around = t > 4.1 && t < 5.7;
      body.set({ ...stand, turn: 0.2, shrug: breath(), nod: 0.42, roll: t > 2.4 && t < 3.6 ? 0.16 : 0, look: 0 });
      if (around) body.set({ nod: 0, look: Math.sin((t - 4.1) * 4) * 0.95 });
      hold(dt, { roll });
      if (once(2.2, t, dt) || once(3.6, t, dt)) say('paper');
      if (curious()) return;
      if (t > 6.2) {
        from = Math.atan2(body.x - P.POST.x, body.z - P.POST.z);
        enter('lap');
      }
    },
    lap(t, dt) {
      // 먼저 길로 들어선 다음 한 바퀴를 돈다
      const a = from + Math.max(0, t - 0.8) * 0.95,
        [x, z] = round(a),
        [nx, nz] = round(a + 0.5);
      const far = go(hero, x, z, dt, 1.15);
      if (far > 0.45) hero.t -= dt; // 멀리 있었으면 길까지 먼저 온다
      body.stride = 0.2;
      body.set({ ...stand, turn: toward(hero, nx, nz), lean: 0.08, nod: 0.45, look: 0 });
      hold(dt);
      if (curious()) return;
      if (a - from > Math.PI * 2) enter('again');
    },
    again(t, dt) {
      halt(dt);
      // 바닥의 발자국 → 제 발 → 한숨
      body.set({ ...stand, turn: 0.3, nod: 0.7, look: t < 1 ? 0.7 : t < 1.9 ? 0 : 0.7, lean: 0.1 });
      dangle(dt);
      if (t > 2.6 && t < 3.3) body.set({ ...POSES.inhale, turn: 0.3, nod: -0.05 });
      if (once(3.0, t, dt)) say('sigh');
      if (t >= 3.3) body.set({ ...POSES.slump, turn: 0.3 });
      if (curious()) return;
      if (t > 5) enter('read');
    },
    found(t, dt) {
      halt(dt);
      if (t < 1.4) (body.set({ ...stand, turn: 0.2, nod: 0.42, shrug: breath() }), hold(dt));
      else if (t < 2.5) {
        if (once(1.4, t, dt)) say('gasp');
        body.set({ nod: -0.12, look: -0.2, shrug: 0.03 });
        hold(dt);
      } else if (t < 6) {
        // 지도를 이쪽으로 내밀고 고개를 갸웃한다
        const k = ease(clamp((t - 2.5) / 0.5, 0, 1));
        if (once(2.6, t, dt)) (say('paper'), (body.vh = 0.7));
        body.set({ ...stand, turn: 0, look: 0, lean: 0.1, nod: -0.1, roll: t > 3.4 ? 0.17 : 0, shrug: t > 3.4 ? 0.035 : 0 });
        hold(dt, { far: 0.24 + k * 0.07, tilt: -0.5 + k * 0.42 });
      } else enter('read');
    },
    // 눌러 준 자리를 믿고 따라간다
    follow(t, dt) {
      if (t < 0.25) return (halt(dt), body.set({ nod: -0.15, look: 0.2, shrug: 0.03 }), hold(dt));
      const far = go(hero, aim.x, aim.z, dt, 1.7);
      body.stride = 0.14;
      body.set({ ...stand, turn: far > 0.2 ? toward(hero, aim.x, aim.z) : body.to.turn, lean: 0.14, nod: 0, look: 0 });
      hold(dt, { high: 0.3, tilt: -0.8 });
      if (far < 0.08) enter('nope');
    },
    nope(t, dt) {
      halt(dt);
      body.set({ ...stand, turn: 0.1, look: 0, nod: t < 0.9 ? 0.5 : -0.08 });
      if (t > 0.9 && t < 2) body.set({ look: Math.sin((t - 0.9) * 13) * 0.42, shrug: 0.03 }); // 절레절레
      hold(dt);
      if (t > 1 && curious()) return;
      if (t > 2.3) enter('read');
    },
    // 맨 아래의 획까지 와서 두드린다. 아무 대답이 없으면 이쪽을 돌아본다
    knock(t, dt) {
      const x = clamp(eye, ...P.KNOCK),
        far = go(hero, x, DEEP + EAR, dt, 2.2);
      dangle(dt);
      if (far > 0.25 && t < 5) {
        hero.t = Math.min(t, 0.5);
        body.stride = 0.13;
        return void body.set({ ...stand, turn: toward(hero, x, DEEP + EAR), lean: 0.12, nod: 0 });
      }
      const s = t - 0.6,
        hit = s < 0.9 ? Math.abs(Math.sin((s / 0.3) * Math.PI)) : 0;
      body.set({ ...stand, turn: Math.PI, nod: 0.25, look: 0, lean: 0.12 });
      if (s < 0) return;
      if (s < 0.9) {
        put(hero, 1, body.x + 0.1, 0.55, DEEP + 0.22 - hit * 0.12, dt);
        if (s > 0.12 + knocks * 0.3 && knocks < 3) (knocks++, say('knock'), (shiver.y -= 1), (shiver.tilt += knocks % 2 ? 0.2 : -0.2));
      } else if (s < 2.5)
        body.set({ y: 0.25, lean: 0.35, nod: 0.05, look: 1.45, roll: 0.06, ...hands(0.02, -0.05, 0.16) }); // 귀를 댄다
      else body.set({ turn: Math.PI - 1.9, look: -1.1, nod: -0.05, lean: 0, shrug: s > 3 && s < 4 ? 0.06 : 0 }); // 으쓱
      if (s > 4.4) enter('read');
    },
    door(t, dt) {
      const x = P.LADDER.x - 1.15,
        far = Math.hypot(body.x - x, body.z - STARE.z);
      if (t < 0.85) {
        // 어디선가 빛이 든다. 왼쪽, 오른쪽
        halt(dt);
        if (once(0.12, t, dt)) (say('gasp'), (body.vh = 1.2));
        body.set({ ...stand, shrug: 0.05, nod: -0.02, look: t < 0.45 ? 0.9 : -0.9, wide: 0.1 });
        return hold(dt);
      }
      if (t < STARE.go) {
        // 지도를 보고, 지도를 바로 돌린다. 문은 맨 위였다. 그제야 위를 본다
        go(hero, x, STARE.z, dt, 2.8);
        if (far > 0.35) hero.t = Math.min(hero.t, 1);
        body.stride = 0.13;
        const ready = far < 0.5;
        body.set({ ...stand, look: 0, lean: ready ? 0.02 : 0.16, turn: ready ? 0.1 : toward(hero, x, STARE.z), nod: ready ? 0.36 : -0.05 });
        if (t < STARE.look) hold(dt, { roll: t > STARE.turn ? 0 : AWAY, tilt: ready ? -0.2 : -0.5, high: ready ? 0.34 : 0.32 });
        else (dangle(dt), (map.roll *= Math.exp(-dt * 7)));
        if (once(STARE.turn, t, dt)) say('paper');
        if (t > STARE.look) body.set({ turn: Math.PI - 0.5, nod: -0.62, lean: -0.12, shrug: 0.03 });
        if (once(STARE.look + 0.35, t, dt)) (say('gasp'), (body.vh = 1.3));
        if (t > STARE.bow) body.set({ turn: 0, nod: -0.05, lean: 0 });
        if (t > STARE.bow + 0.28) body.set({ lean: 1.0, nod: 0.55, y: 0.29 }); // 꾸벅
        return;
      }
      // 지도는 이제 필요 없다
      if (!map.lost) ((map.lost = true), (map.fall = 0), say('cloth'));
      const { x: lx, foot, head } = P.LADDER,
        rail = y => foot + ((head - foot) * y) / P.DECK + 0.3;
      if (!body.up) {
        const left = go(hero, lx, rail(0), dt, 2.8);
        body.stride = 0.11;
        body.set({ ...POSES.run, turn: left > 0.3 ? toward(hero, lx, rail(0)) : Math.PI, nod: -0.4 });
        if (left < 0.1) ((body.up = 0.001), (body.x = lx));
        return;
      }
      if (body.up < P.DECK) {
        // 손을 번갈아 뻗으며 오른다
        rung += dt * 8.5;
        body.up = Math.min(P.DECK, body.up + dt * 2.5 * (0.35 + 1.3 * Math.sin(rung) ** 2));
        Object.assign(body, { x: lx, z: rail(body.up), vx: 0, vz: 0 });
        body.plant();
        const beat = Math.cos(rung);
        if (beat * Math.cos(rung - dt * 8.5) < 0) say('rung');
        body.set({ ...stand, turn: Math.PI, y: 0.27, wide: 0.12, ahead: 0.08, nod: -0.5, look: 0, roll: beat * 0.09, lean: 0.12 });
        for (const i of [0, 1]) {
          const y = body.up + 0.6 + (i ? -beat : beat) * 0.12;
          put(hero, i, lx + (i ? 0.2 : -0.2), y, rail(y) - 0.28, dt);
        }
        return;
      }
      body.up = P.DECK;
      go(hero, P.DOOR.x, -0.75, dt, 2.2);
      body.stride = 0.12;
      body.set({ ...POSES.run, turn: Math.PI, y: 0.24, lean: 0.55, nod: 0.1, roll: 0 });
      if (body.z < -0.5) enter('gone');
    },
    gone: (t, dt) => halt(dt),
  };

  // 화면을 돌리면 방이 바뀐다. 하던 일을 새 자리에서 처음부터 한다
  hero.fit = next => {
    if (next === kind) return;
    kind = next;
    P = PLACES[kind];
    [body.x, body.z] = round(START);
    if (['door', 'gone'].includes(hero.state)) return void (body.up && (body.x = P.LADDER.x)); // 이미 올라가 있으면 사다리 곁이다
    Object.assign(body, { vx: 0, vz: 0, up: 0 });
    body.plant();
    enter('read');
  };
  hero.on = (name, value) => {
    const leaving = ['door', 'gone'].includes(hero.state);
    if (name === 'move') eye = value.x;
    else if (name === 'near') hero.near = hears = true;
    else if (name === 'leave') hero.near = hears = false;
    else if (name === 'press') hero.held = true;
    else if (name === 'release') hero.held = false;
    else if (name === 'point' && !leaving) {
      aim = { x: clamp(value.x, ...P.WALK), z: clamp(value.z, 0.8, 3.2) };
      // 물건 속으로는 들어가지 않는다
      for (const { x, wide } of [{ x: P.CAMP.x, wide: 1 }, { x: P.LADDER.x, wide: 0.5 }]) if (Math.abs(aim.x - x) < wide) aim.z = Math.max(2, aim.z); // prettier-ignore
      const far = Math.hypot(aim.x - P.POST.x, aim.z - P.POST.z);
      if (far < 0.4) aim.z = P.POST.z + 0.45;
      enter('follow');
    } else if (name === 'open' && !leaving) {
      enter('door');
      hero.since = 0;
      say('shutter');
    }
  };
  hero.flipped = () => {
    if (hero.met || hero.since !== undefined) return;
    hero.met = true;
    if (hero.state !== 'follow') enter('found');
  };
  hero.step = dt => {
    clock += dt;
    begin(hero, dt);
    play[hero.state](hero.t, dt);
    if (hero.since !== undefined) {
      hero.since += dt;
      hero.open = Math.min(1, hero.open + dt / 0.7);
      hero.done = hero.state === 'gone' && hero.t > 1;
    }
    lift += ((hero.held ? AJAR : 0) - lift) * Math.min(1, dt * 22);
    mieum.y = Math.max(lift, ease(hero.open) * RISE);
    // 두드린 획이 파르르 떨다 멎는다
    for (const key of ['y', 'tilt']) {
      shiver[key] += (-900 * nieun[key] - 9 * shiver[key]) * dt;
      nieun[key] += shiver[key] * dt;
      if (Math.abs(nieun[key]) + Math.abs(shiver[key]) * 0.03 < 1e-5) nieun[key] = shiver[key] = 0;
    }
    if (map.lost) {
      // 팔랑 떨어져 바로 놓인다
      map.fall = Math.min(1, map.fall + dt / 0.8);
      map.y += (0.02 - map.y) * Math.min(1, dt * 5);
      map.tilt += (-Math.PI / 2 - map.tilt) * Math.min(1, dt * 6);
      map.turn += Math.sin(map.fall * Math.PI * 3) * dt * 1.2;
      map.roll += (0 - map.roll) * Math.min(1, dt * 7);
    }
    settle(hero, dt);
    body.step(dt);
  };
  enter('read');
  return hero;
}
