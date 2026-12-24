// 길 잃은 일꾼의 연기. 거꾸로 든 지도를 보며 팻말의 둘레를 맴돈다. 화면과 상관없는 계산만 한다.
//   read  지도를 들여다본다          lap   지도대로 걷는다. 한 바퀴 돌아 제자리다   again 제 발자국을 보고 한숨 쉰다
//   found 뒤집혔다. 지도를 내밀어 길을 묻는다    follow 누른 자리로 따라간다   nope 여기도 아니다
//   knock 단추에 다가오면 파란 문을 두드려 본다    door  문이 열렸다. 지도를 바로 들고, 절하고, 달려 나간다
import { clamp, ease } from '../util.js';
import { hands } from '../worker/moves.js';
import { POSES } from './hero.js';
import { POST } from './lost.js';
import { begin, go, make, put, settle, toward } from './troupe.js';

const AWAY = Math.PI, // 지도가 거꾸로다
  START = 0.5, // 맴도는 길에서 멈추는 자리(각도)
  EAR = 0.5, // 문 앞에서 종이까지의 거리
  stand = POSES.stand;
const round = a => [POST.x + Math.sin(a) * POST.r, POST.z + Math.cos(a) * POST.r];

export function createWanderer() {
  const [x, z] = round(START),
    hero = { ...make({ ...stand, turn: 0.25 }, x, z), sounds: [], near: false, met: false, open: 0, done: false },
    { body } = hero,
    map = (hero.map = { x, y: 0.4, z, turn: 0, tilt: 0, roll: AWAY, lost: false });
  let clock = 0,
    eye = 0, // 커서가 있는 쪽(방의 x)
    aim = null, // 누른 자리
    from = 0, // 바퀴를 시작한 각도
    knocks = 0;
  const enter = state => {
      hero.state = state;
      hero.t = 0;
      knocks = 0;
    },
    say = event => hero.sounds.push({ event, who: hero }),
    once = (at, t, dt) => t >= at && t - dt < at,
    halt = dt => ((body.vx *= Math.exp(-dt * 14)), (body.vz *= Math.exp(-dt * 14)));
  // 두 손으로 지도를 든다. far는 몸에서 떨어진 거리, high는 높이, tilt는 뒤로 눕힌 정도
  function hold(dt, { far = 0.24, high = 0.35, tilt = -0.5, roll = AWAY } = {}) {
    const s = Math.sin(body.now.turn),
      c = Math.cos(body.now.turn),
      f = Math.min(1, dt * 16);
    map.x = body.x + s * far;
    map.z = body.z + c * far;
    map.y += (body.hip() + body.hop + high - 0.23 - map.y) * f;
    map.turn = body.now.turn;
    map.tilt += (tilt - map.tilt) * f;
    map.roll += (roll - map.roll) * Math.min(1, dt * 7);
    for (const i of [0, 1]) {
      const side = i ? -0.185 : 0.185;
      put(hero, i, map.x + c * side, map.y - 0.03, map.z - s * side, dt);
    }
  }
  // 한 손에 늘어뜨린다
  function dangle(dt) {
    const s = Math.sin(body.now.turn),
      c = Math.cos(body.now.turn),
      f = Math.min(1, dt * 12);
    map.x += (body.x + c * 0.27 + s * 0.03 - map.x) * f;
    map.z += (body.z - s * 0.27 + c * 0.03 - map.z) * f;
    map.y += (0.2 - map.y) * f;
    map.turn = body.now.turn + 0.9;
    map.tilt += (0.12 - map.tilt) * f;
    put(hero, 0, map.x, map.y + 0.12, map.z, dt);
  }
  const breath = () => Math.sin(clock * 1.8) * 0.01;

  const play = {
    read(t, dt) {
      halt(dt);
      // 들여다보다가, 옆으로 돌려 보고, 도로 거꾸로 든다. 사이사이 이쪽저쪽을 본다
      const roll = t > 2.2 && t < 3.6 ? AWAY + Math.PI / 2 : AWAY,
        around = t > 4.1 && t < 5.7;
      body.set({ ...stand, turn: 0.2, shrug: breath(), nod: 0.42, roll: t > 2.4 && t < 3.6 ? 0.16 : 0, look: 0 });
      if (around) body.set({ nod: -0.12, look: Math.sin((t - 4.1) * 4) * 0.95 });
      hold(dt, { roll });
      if (once(2.2, t, dt) || once(3.6, t, dt)) say('paper');
      if (hero.near) return enter('knock');
      if (t > 6.2) {
        from = Math.atan2(body.x - POST.x, body.z - POST.z);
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
      if (hero.near) return enter('knock');
      if (a - from > Math.PI * 2) enter('again');
    },
    again(t, dt) {
      halt(dt);
      // 바닥의 발자국 → 제 발 → 한숨
      body.set({ ...stand, turn: 0.3, nod: 0.7, look: t < 1 ? 0.7 : t < 1.9 ? 0 : 0.7, lean: 0.1 });
      dangle(dt);
      if (t > 2.6 && t < 3.3) body.set({ ...POSES.inhale, turn: 0.3 });
      if (once(3.0, t, dt)) say('sigh');
      if (t >= 3.3) body.set({ ...POSES.slump, turn: 0.3 });
      if (hero.near) return enter('knock');
      if (t > 5) enter('read');
    },
    found(t, dt) {
      halt(dt);
      if (t < 1.4) (body.set({ ...stand, turn: 0.2, nod: 0.42, shrug: breath() }), hold(dt));
      else if (t < 2.5) {
        if (once(1.4, t, dt)) say('gasp');
        body.set({ nod: -0.12, look: -0.2, shrug: 0.03 });
        hold(dt);
      } else if (t < 5.4) {
        // 지도를 이쪽으로 뒤집어 내밀고 고개를 갸웃한다
        const k = ease(clamp((t - 2.5) / 0.5, 0, 1));
        if (once(2.6, t, dt)) (say('paper'), (body.vh = 0.7));
        body.set({ ...stand, turn: 0, look: 0, lean: 0.1, nod: -0.1, roll: t > 3.4 ? 0.17 : 0, shrug: t > 3.4 ? 0.035 : 0 });
        hold(dt, { far: 0.24 + k * 0.07, high: 0.35, tilt: -0.5 + k * 0.42 });
      } else enter('read');
    },
    // 눌러 준 자리를 믿고 따라간다
    follow(t, dt) {
      if (t < 0.25) return (halt(dt), body.set({ nod: -0.15, look: 0.2, shrug: 0.03 }), hold(dt));
      const far = go(hero, aim.x, aim.z, dt, 1.7);
      body.stride = 0.14;
      body.set({ ...stand, turn: far > 0.2 ? toward(hero, aim.x, aim.z) : body.to.turn, lean: 0.14, nod: 0, look: 0 });
      hold(dt, { high: 0.32, tilt: -0.8 });
      if (far < 0.08) enter('nope');
    },
    nope(t, dt) {
      halt(dt);
      body.set({ ...stand, turn: 0.1, look: 0, nod: t < 0.9 ? 0.5 : -0.08 });
      if (t > 0.9 && t < 2) body.set({ look: Math.sin((t - 0.9) * 13) * 0.42, shrug: 0.03 }); // 절레절레
      hold(dt);
      if (hero.near && t > 1) return enter('knock');
      if (t > 2.3) enter('read');
    },
    // 문 앞까지 와서 두드린다. 아무 대답이 없으면 이쪽을 돌아본다
    knock(t, dt) {
      const x = clamp(eye, -1.2, 1.2),
        far = go(hero, x, 0.3 + EAR, dt, 1.9);
      dangle(dt);
      if (!hero.near && t > 0.8) return enter('read');
      if (far > 0.25) {
        hero.t = Math.min(t, 0.9);
        body.stride = 0.13;
        return void body.set({ ...stand, turn: toward(hero, x, 0.3 + EAR), lean: 0.12, nod: 0 });
      }
      const s = (t - 0.9) % 5.2,
        beat = clamp(Math.floor(s / 0.3), 0, 3),
        hit = s < 0.9 ? Math.abs(Math.sin((s / 0.3) * Math.PI)) : 0;
      body.set({ ...stand, turn: Math.PI, nod: 0.25, look: 0, lean: 0.12 });
      if (s < 0) return;
      if (s < 0.9) {
        put(hero, 1, body.x + 0.1, 0.55, 0.52 - hit * 0.12, dt);
        if (beat >= knocks) (knocks++, say('knock'));
      } else if (s < 2.7)
        body.set({ y: 0.25, lean: 0.35, nod: 0.05, look: 1.45, roll: 0.06, ...hands(0.02, -0.05, 0.16) }); // 귀를 댄다
      else body.set({ turn: Math.PI - 1.9, look: -1.1, nod: -0.1, lean: 0, shrug: s > 3.3 && s < 4.4 ? 0.06 : 0 }); // 으쓱
      if (s > 5) knocks = 0;
    },
    door(t, dt) {
      const x = clamp(body.x, -1.1, 1.1),
        far = Math.hypot(body.x - x, body.z - 1.45);
      if (t < 0.45) {
        halt(dt);
        if (once(0.12, t, dt)) (say('gasp'), (body.vh = 1.2));
        body.set({ ...stand, shrug: 0.05, nod: -0.1, look: clamp(-body.x, -1, 1), wide: 0.1 });
        return hold(dt);
      }
      if (t < 3.0) {
        // 문을 보고, 지도를 보고, 지도를 바로 돌린다
        go(hero, x, 1.45, dt, 2.6);
        if (far > 0.4) hero.t = Math.min(hero.t, 0.9);
        body.stride = 0.13;
        const ready = far < 0.4 && t > 0.9;
        body.set({ ...stand, look: 0, turn: ready ? 2.5 : toward(hero, x, 1.45), nod: ready && t > 1.2 ? 0.5 : -0.05 });
        if (t < 2.1) hold(dt, { roll: t > 1.5 ? 0 : AWAY });
        else ((map.roll *= Math.exp(-dt * 7)), dangle(dt)); // 절할 때는 옆으로 내린다
        if (once(1.5, t, dt)) say('paper');
        if (t > 2.1) body.set({ turn: 0, nod: -0.05 });
        if (t > 2.5) body.set({ lean: 1.0, nod: 0.55, y: 0.29 }); // 꾸벅
        return;
      }
      // 지도는 이제 필요 없다
      if (!map.lost) ((map.lost = true), (map.fall = 0), say('cloth'));
      go(hero, x, -0.75, dt, 2.7);
      body.stride = 0.11;
      body.set({ ...POSES.run, turn: Math.PI, y: body.z < 1.15 ? 0.17 : 0.28, lean: body.z < 1.15 ? 1.05 : 0.3, nod: 0 });
      if (body.z < -0.55) enter('gone');
    },
    gone: (t, dt) => halt(dt),
  };

  hero.on = (name, value) => {
    if (name === 'move') eye = value.x;
    else if (name === 'near') hero.near = true;
    else if (name === 'leave') hero.near = false;
    else if (name === 'point' && !['door', 'gone'].includes(hero.state)) {
      aim = { x: clamp(value.x, -4.9, 5), z: clamp(value.z, 0.8, 3.2) };
      // 물건 속으로는 들어가지 않는다
      if (aim.x > 2.4 && aim.z < 1.75) aim.z = 1.75;
      const far = Math.hypot(aim.x - POST.x, aim.z - POST.z);
      if (far < 0.4) aim.z = POST.z + 0.45;
      enter('follow');
    } else if (name === 'open' && !['door', 'gone'].includes(hero.state)) {
      enter('door');
      hero.since = 0;
      say('shutter');
    }
  };
  hero.flipped = () => {
    if (hero.met || hero.since !== undefined) return;
    hero.met = true;
    if (['read', 'lap', 'again'].includes(hero.state)) enter('found');
  };
  hero.step = dt => {
    clock += dt;
    begin(hero, dt);
    play[hero.state](hero.t, dt);
    if (hero.since !== undefined) {
      hero.since += dt;
      hero.open = Math.min(1, hero.open + dt / 0.55);
      hero.done = hero.state === 'gone' && hero.t > 0.7;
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
