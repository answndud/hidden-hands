// 세 번째 장면의 연기. 앞면을 만지는 대로 난장판이 된다. 화면과 상관없는 계산만 한다.
//   주인공  발판 위에서 날아오는 활자를 받아 글자 칸에 끼운다. 한가하면 발판 끝에 걸터앉아 다리를 흔든다
//   나르기  활자 상자에서 글자를 찾아 던진다. 발판이 흔들리면 아래로 떨어지고, 주인공이 내려와 일으킨다
//   수레    슬라이더에 이어진 무거운 수레를 민다. 앞에서 끌면 매달려 끌려다닌다
//   표시    체크 표시를 장대로 들어 올린다. 오래 들고 있으면 처진다
import { clamp, ease } from '../util.js';
import { hands, tremble } from '../worker/moves.js';
import { POSES } from './hero.js';
import { cartAt, cellAt, CELLS, CHECK, CHEST, DECK, LADDER, PILE, slope, START, TRACK } from './trial.js';
import { begin, go, make, put, settle, toward } from './troupe.js';

const at = hands,
  UP = DECK.y,
  SIDE = -Math.PI / 2 + 0.4, // 활자 상자 쪽을 보며 옆모습으로 선다
  ROW = 0.5, // 글자 칸 앞에 서는 z
  REST = { x: 0.35, z: DECK.z - 0.04 }, // 걸터앉는 자리
  POST = { x: CHEST.x + 0.46, z: CHEST.z }, // 나르는 이의 자리
  FACE = -Math.PI / 2 + 0.12, // 떨어진 이와 마주 보는 옆모습
  FLIGHT = 0.46, // 활자가 나는 시간
  G = 9,
  KEEP = 26; // 바닥에 남겨 두는 활자
export const FOUND = { stare: 1.1, hide: 3.2, up: 4 };

const P = {
  perch: { ...POSES.sit, y: 0.095, lean: -0.04, nod: 0.1, wide: 0.07, ahead: 0.17, ...at(0.05, -0.15, -0.02) },
  ready: { ...POSES.stand, y: 0.285, lean: 0.06, nod: -0.2, wide: 0.1, ...at(0.05, 0.02, 0.17) },
  slam: { ...POSES.stand, y: 0.3, lean: 0.1, nod: -0.05, wide: 0.1, turn: Math.PI },
  doze: { ...POSES.stand, y: 0.25, lean: 0.24, nod: 0.62, wide: 0.08, turn: -Math.PI / 2 + 0.5, ...at(-0.03, -0.1, 0.16) },
  push: { ...POSES.stand, y: 0.25, lean: 0.52, nod: -0.25, wide: 0.08, ahead: -0.13, turn: -Math.PI / 2 + 0.2 },
  lean: { ...POSES.stand, y: 0.285, lean: 0.26, nod: 0.5, wide: 0.08, ahead: -0.05, turn: -Math.PI / 2 + 0.45 },
  brake: { ...POSES.stand, y: 0.25, lean: -0.35, nod: -0.1, wide: 0.1, ahead: 0.14, turn: -Math.PI / 2 + 0.2 },
  mast: { ...POSES.stand, y: 0.3, lean: 0.02, nod: -0.25, wide: 0.09, turn: Math.PI / 2 - 0.5 },
  nap: { ...POSES.stand, y: 0.28, lean: 0.14, nod: 0.6, wide: 0.08, turn: Math.PI / 2 - 0.5 },
}; // prettier-ignore

export function createGang() {
  const hero = make({ ...P.perch }, REST.x, REST.z, UP),
    porter = make({ ...P.doze }, POST.x, POST.z, UP),
    pusher = make({ ...P.lean }, cartAt(START) + 0.38, TRACK.z),
    holder = make({ ...P.nap }, CHECK.x - 0.17, CHECK.z + 0.08),
    all = [hero, porter, pusher, holder];
  hero.state = 'rest';
  porter.state = 'doze';
  pusher.state = 'idle';
  holder.state = 'hold';

  const gang = {
    hero,
    porter,
    pusher,
    holder,
    cells: Array.from({ length: CELLS.count }, () => ({ want: '', since: 9, tile: null })),
    tiles: [], // { ch, x, y, z, rx, rz, tilt, state: 'hold' | 'fly' | 'set' | 'loose' | 'floor' }
    cart: cartAt(START), // 수레의 x. 앞면의 손잡이도 이 값을 그대로 쓴다
    speed: 0,
    drag: null, // 앞면에서 끄는 자리
    checked: false,
    plate: CHECK.rest, // 체크 표시의 높이
    tired: 0,
    shake: 0, // 발판의 흔들림
    helped: 0, // 일으켜 준 횟수
    placed: 0,
    near: false,
    calm: 0,
    sounds: [],
    // 0에서 100 사이. 앞면의 숫자
    get value() {
      return clamp(((gang.cart - TRACK.zero) / (TRACK.full - TRACK.zero)) * 100, 0, 100);
    },
  };
  const { cells, tiles } = gang;
  let clock = 0,
    met = false,
    found = -1,
    home = gang.cart, // 수레가 있어야 할 자리. 마지막으로 놓은 곳
    slide = 0, // 힘이 빠져 밀려난 거리
    spent = 9, // 놓은 뒤 지난 시간
    bumped = -99,
    thrown = 0,
    careful = 0, // 놓친 다음 몇 번은 받을 준비를 보고 던진다
    job = null;

  const enter = (who, state) => {
    who.state = state;
    who.t = 0;
    gang.sounds.push({ state, who });
  };
  const breath = (rate, size, shift = 0) => Math.sin(clock * rate + shift) * size,
    aloft = who => who.body.up > UP - 0.05;

  /* ---------- 활자 ---------- */
  const wrong = c => c.tile && c.tile.ch !== c.want,
    // 한글은 치는 동안 글자가 바뀐다. 다음 글자를 치거나 잠깐 멈추면 다 친 것으로 본다
    sure = i => cells[i].since > 0.4 || cells.slice(i + 1).some(c => c.want),
    empty = c => !c.tile && c.want.trim(),
    waiting = () => cells.filter((c, i) => empty(c) && sure(i)).length,
    flying = i => tiles.some(t => t.to === i && (t.state === 'fly' || t.state === 'hold')),
    busy = () => cells.some(c => wrong(c) || empty(c) || (c.tile && Math.abs(c.tile.tilt) > 0.04));
  const loosen = (tile, vx, vy, vz) => {
    const cell = cells.find(c => c.tile === tile);
    if (cell) cell.tile = null;
    Object.assign(tile, { state: 'loose', to: -1, vx, vy, vz, spin: vx * 4 + 3, tumble: 5 + vz * 2, t: 0 });
  };
  // 같은 씨앗에서 나오는 흔들림. 때마다 조금씩 다르게 던져진다
  const odd = n => Math.sin(n * 12.9898) * 0.5;

  function flyTiles(dt) {
    for (const t of tiles) {
      t.t += dt;
      if (t.state === 'set') {
        const c = cellAt(t.at);
        t.x += (c - t.x) * Math.min(1, dt * 30);
        t.y += (CELLS.y - t.y) * Math.min(1, dt * 30);
        t.z += (0.1 - t.z) * Math.min(1, dt * 30);
        t.rx *= Math.exp(-dt * 30);
        t.rz = t.tilt;
        continue;
      }
      if (t.state !== 'fly' && t.state !== 'loose') continue;
      t.vy -= G * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.z += t.vz * dt;
      t.rz += t.spin * dt;
      t.rx += t.tumble * dt;
      if (t.state === 'fly') continue;
      // 발판이나 바닥에 튀고, 바닥에서는 납작 눕는다
      const deck = t.z < DECK.z && t.x > DECK.x0 && t.y > UP - 0.1,
        base = (deck ? UP : 0) + 0.05;
      if (t.y < base && t.vy < 0) {
        t.y = base;
        t.vy *= -0.32;
        t.vx *= 0.6;
        t.vz = deck ? Math.max(1.1, t.vz) : t.vz * 0.55;
        t.spin *= 0.4;
        t.tumble *= 0.3;
        gang.sounds.push({ event: 'clack' });
        if (!deck && Math.abs(t.vy) < 0.5) Object.assign(t, { state: 'floor', y: 0.05 });
      }
      t.x = clamp(t.x, -5.9, 5.7);
      t.z = Math.min(t.z, 3.5);
    }
    for (const t of tiles)
      if (t.state === 'floor') {
        const flat = Math.round((t.rx + Math.PI / 2) / Math.PI) * Math.PI - Math.PI / 2;
        t.rx += (flat - t.rx) * Math.min(1, dt * 16);
      }
    while (tiles.filter(t => t.state === 'floor').length > KEEP)
      tiles.splice(
        tiles.findIndex(t => t.state === 'floor'),
        1,
      );
  }

  /* ---------- 사다리 ---------- */
  // way는 1이면 위로. 다 오르내리면 true
  function climb(who, way, dt) {
    const { body } = who;
    const foot = way > 0 ? 0 : UP,
      start = slope(foot) + (way > 0 ? 0.2 : 0);
    if (who.step !== way) {
      // 사다리 앞에 선다. 내려갈 때는 뒤로 돌아 발부터 내린다
      const far = go(who, LADDER.x, way > 0 ? start : DECK.z - 0.12, dt, waiting() ? 2.6 : 1.8);
      body.set({ ...POSES.stand, turn: far > 0.12 ? toward(who, LADDER.x, way > 0 ? start : DECK.z - 0.12) : Math.PI, nod: 0.3 });
      if (far > 0.045 || Math.abs(Math.abs(body.now.turn) - Math.PI) > 0.5) return false;
      who.step = way;
    }
    body.vx = (LADDER.x - body.x) * 8;
    body.up = clamp(body.up + way * dt * (waiting() ? 2 : 1.55), 0, UP);
    const z = slope(body.up) + 0.165,
      done = way > 0 ? body.up >= UP : body.up <= 0;
    body.vz = (z - body.z) * 12;
    const beat = body.up * 4;
    for (const i of [0, 1]) {
      const k = Math.abs(((beat + i) % 2) - 1),
        y = Math.min(body.up + 0.42 + k * 0.17, UP + 0.16);
      if (body.up < UP - 0.22) put(who, i, LADDER.x + (i ? 0.13 : -0.13), y, slope(y) + 0.03, dt);
      who.lift = [Math.max(0, Math.sin(beat * Math.PI)) * 0.1, Math.max(0, -Math.sin(beat * Math.PI)) * 0.1];
    }
    body.set({ ...POSES.stand, turn: Math.PI, y: 0.3, lean: 0.12, nod: way > 0 ? -0.35 : 0.25, wide: 0.07 });
    if (done) {
      who.step = who.lift = null;
      body.vz = way > 0 ? -1.6 : 0.4;
    }
    return done;
  }

  /* ---------- 주인공 ---------- */
  // 다음에 할 일: 틀린 글자 빼기 → 날아오는 것 받기 → 비뚤어진 것 바로잡기
  const next = () => {
    const pull = cells.findIndex((c, i) => wrong(c) && (sure(i) || !c.want));
    if (pull >= 0) return { kind: 'pull', i: pull };
    const come = tiles.filter(t => t.state === 'fly').sort((a, b) => b.t - a.t)[0];
    if (come) return { kind: 'catch', i: come.to };
    const need = cells.findIndex((c, i) => empty(c) && sure(i));
    if (need >= 0) return { kind: 'catch', i: need };
    const bent = cells.findIndex(c => c.tile && Math.abs(c.tile.tilt) > 0.04);
    return bent >= 0 ? { kind: 'fix', i: bent } : null;
  };
  const fallen = () => porter.state === 'lie';
  const actHero = {
    rest(t, dt) {
      const { body } = hero;
      if (job || fallen()) {
        body.vh = 0.8;
        return enter(hero, 'work');
      }
      if (go(hero, REST.x, REST.z, dt, 1.2) > 0.08) {
        hero.t = 0;
        return body.set({ ...POSES.stand, turn: toward(hero, REST.x, REST.z), nod: 0.15 });
      }
      // 걸터앉아 다리를 흔들며 창을 본다. 가끔 아래를 굽어본다
      const round = t % 13;
      hero.legs = Math.min(1, t * 2);
      body.set({
        ...P.perch,
        shrug: breath(1.6, 0.008),
        look: round < 7 ? 0.95 : -0.2,
        nod: round < 7 ? -0.15 + breath(1.6, 0.03) : 0.5,
        roll: round < 7 ? 0.03 : 0,
      });
      if (round > 9 && round < 11) body.set({ rx: -0.01 + Math.sin(t * 7) * 0.04, ry: 0.18, rz: 0.12, look: 0.1, nod: 0.15 });
    },
    work(t, dt) {
      const { body } = hero;
      if (fallen() && !waiting()) return enter(hero, 'notice'); // 글자가 밀려 있으면 그것부터 받는다
      if (!job) {
        body.set({ ...POSES.stand, turn: 0.2, nod: -0.05 });
        go(hero, body.x, ROW + 0.15, dt, 1.2); // 사다리를 오른 힘으로 벽까지 미끄러지지 않는다
        if (t > 1.6) enter(hero, 'rest');
        return;
      }
      const x = cellAt(job.i),
        rush = waiting() > 2 ? 3.6 : 2.8,
        far = go(hero, x, ROW, dt, rush);
      body.stride = 0.11;
      hero.t = 0;
      if (far > 0.3) body.set({ ...POSES.run, turn: toward(hero, x, ROW), nod: -0.1 });
      if (job.kind === 'pull') {
        if (far < 0.16) enter(hero, 'pull');
      } else if (job.kind === 'fix') {
        if (far < 0.12) enter(hero, 'fix');
      } else {
        // 날아오는 쪽을 보며 두 손을 든다
        if (far <= 0.3) body.set({ ...P.ready, turn: SIDE, look: 0, roll: tremble(clock, 0.006, 0.4) });
        const tile = tiles.find(a => a.state === 'fly' && a.t >= FLIGHT);
        if (!tile) return;
        const here = Math.abs(body.x - cellAt(tile.to)) < 0.34;
        if (here) {
          Object.assign(tile, { state: 'hold', by: hero });
          hero.tile = tile;
          careful = Math.max(0, careful - 1);
          enter(hero, 'slam');
        } else miss(tile);
      }
    },
    // 받아서 벽에 돌아서며 쾅 끼운다
    slam(t, dt) {
      const { body, tile } = hero,
        i = tile.to,
        x = cellAt(i),
        k = clamp(t / 0.2, 0, 1);
      go(hero, x, ROW - 0.08, dt, 2.4);
      const y = UP + 0.62 + (CELLS.y - 0.1 - UP - 0.62) * k,
        z = body.z - 0.02 + (0.17 - body.z) * ease(k);
      for (const s of [0, 1]) put(hero, s, body.x + (s ? 0.17 : -0.17), y, z + 0.02, dt);
      Object.assign(tile, { x: body.x, y: y + 0.1, z, rx: 0, rz: tile.rz * Math.exp(-dt * 20) });
      body.set({ ...P.slam, lean: 0.02 + k * 0.2 });
      if (t < 0.24) return;
      hero.tile = null;
      const cell = cells[i];
      if (cell.tile || cell.want !== tile.ch) {
        // 그새 마음이 바뀌었다. 어깨 너머로 던져 버린다
        loosen(tile, odd(thrown) * 1.6, 2.2, 2.6);
        return enter(hero, 'work');
      }
      gang.placed++;
      gang.shake = Math.max(gang.shake, 0.12);
      gang.sounds.push({ event: 'slam', who: hero });
      cell.tile = tile;
      const flip = gang.placed % 7 === 4;
      Object.assign(tile, {
        state: 'set',
        at: i,
        to: -1,
        tilt: flip ? Math.PI : gang.placed % 3 === 0 ? 0.2 * Math.sign(odd(thrown) || 1) : 0,
      });
      enter(hero, flip ? 'huh' : 'work');
    },
    // 거꾸로 끼웠다. 고개를 갸웃하고 본다
    huh(t) {
      hero.body.set({ ...POSES.stand, turn: Math.PI, nod: -0.3, roll: ease(clamp((t - 0.25) / 0.3, 0, 1)) * 0.3, ...at(0.04, -0.2, 0.05) });
      if (t > 0.95) enter(hero, 'fix');
    },
    fix(t, dt) {
      const { body } = hero,
        i =
          job?.kind === 'fix' || !job
            ? (job?.i ?? cells.findIndex(c => c.tile && Math.abs(c.tile.tilt) > 0.04))
            : cells.findIndex(c => c.tile && Math.abs(c.tile.tilt) > 1),
        tile = cells[i]?.tile;
      if (!tile) return enter(hero, 'work');
      const away = go(hero, cellAt(i), ROW - 0.08, dt, 2.6);
      body.set({ ...P.slam });
      if (away > 0.2) return void (hero.t = 0); // 손은 다 가서 댄다
      const turned = Math.abs(tile.tilt) > 1;
      for (const s of [0, 1]) {
        const a = tile.tilt * 0.5;
        put(hero, s, cellAt(i) + (s ? 0.17 : -0.17), CELLS.y - 0.12 + (s ? 1 : -1) * Math.sin(a) * 0.1, 0.19, dt);
      }
      if (t > 0.16) tile.tilt += (0 - tile.tilt) * Math.min(1, dt * (turned ? 9 : 22));
      if (Math.abs(tile.tilt) < 0.03 || t > 1) {
        tile.tilt = 0;
        gang.sounds.push({ event: 'tap', who: hero });
        enter(hero, 'work');
      }
    },
    // 뽑아서 어깨 너머로 던진다. 여러 개면 달리면서 잡아 뽑는다
    pull(t, dt) {
      const { body } = hero,
        many = cells.filter(wrong).length > 2,
        cell = cells[job?.kind === 'pull' ? job.i : -1];
      if (!cell?.tile) return enter(hero, 'work');
      const x = cellAt(job.i);
      go(hero, x, ROW - 0.1, dt, 3.6);
      body.set({ ...P.slam, lean: -0.05 - t });
      for (const s of [0, 1]) put(hero, s, x + (s ? 0.15 : -0.15), CELLS.y - 0.1, 0.18 + t * 0.5, dt);
      if (t < (many ? 0.05 : 0.14)) return;
      loosen(cell.tile, odd(thrown++) * 2.2, 1.6 + Math.abs(odd(thrown)) * 1.8, 2.3 + Math.abs(odd(thrown + 3)) * 1.4);
      gang.sounds.push({ event: 'pull', who: hero });
      enter(hero, 'work');
    },
    // 활자에 헬멧을 맞았다
    conk(t) {
      hero.body.tip = Math.sin(t * 22) * 0.28 * Math.exp(-t * 6);
      hero.body.set({ ...P.ready, turn: SIDE, nod: 0.4, y: 0.25, ...at(0.02, 0.1, 0.1) });
      if (t > 0.5) ((hero.body.tip = 0), enter(hero, 'work'));
    },

    /* 떨어진 동료를 일으키러 간다. 글자가 밀려 있어도 간다 */
    notice(t) {
      // 하던 일을 멈추고 발판 아래를 내려다본다
      hero.body.set({ ...POSES.stand, turn: -0.75, lean: 0.3, nod: 0.6, shrug: 0.03 });
      hero.body.vz += (DECK.z - 0.3 - hero.body.z) * 0.12;
      if (waiting()) return enter(hero, 'work');
      if (t > 0.85) enter(hero, 'down');
    },
    down(t, dt) {
      if (waiting() && hero.step !== -1) return enter(hero, 'work'); // 아직 사다리를 타지 않았으면 돌아선다
      if (waiting()) return void (enter(hero, 'back'), (hero.t = 0.7), (hero.step = 1)); // 내려가던 사다리를 도로 오른다
      if (climb(hero, -1, dt)) enter(hero, 'reach');
    },
    reach(t, dt) {
      if (waiting() && t > 0.25) return void (enter(hero, 'back'), (hero.t = 0.7)); // 급한 글자가 왔다. 도로 올라간다
      const x = PILE.x + 0.58,
        far = go(hero, x, PILE.z, dt, 2.2);
      hero.body.set({ ...POSES.run, turn: far > 0.25 ? toward(hero, x, PILE.z) : FACE });
      if (far < 0.1) enter(hero, 'offer');
    },
    // 손을 내민다. 떨어진 이가 고개를 들고, 잠시 뒤 그 손을 잡는다
    offer(t, dt) {
      const { body } = hero;
      if (waiting() && t < 0.9) return void (enter(hero, 'back'), (hero.t = 0.7));
      go(hero, PILE.x + 0.55, PILE.z, dt, 1);
      body.set({ ...POSES.stand, turn: FACE, y: 0.24, lean: 0.4, nod: 0.3, ...at(0.0, -0.2, 0.06) });
      const grab = { x: PILE.x + 0.27, y: 0.43, z: PILE.z + 0.09 };
      put(hero, 1, grab.x, grab.y, grab.z, dt, t < 1.05);
      if (t > 0.95) put(porter, 0, grab.x - 0.02, grab.y - 0.01, grab.z, dt);
      if (t > 1.35) ((porter.state = 'raised'), (porter.t = 0), enter(hero, 'lift'));
    },
    lift(t, dt) {
      const { body } = hero,
        k = ease(clamp(t / 0.7, 0, 1));
      body.set({
        ...POSES.stand,
        turn: FACE,
        y: 0.24 + k * 0.05,
        lean: 0.42 - k * 0.6 + Math.max(0, k - 0.7) * 0.6,
        nod: 0.2,
      });
      const grab = { x: PILE.x + 0.27 + k * 0.04, y: 0.43 + k * 0.07, z: PILE.z + 0.09 };
      if (t < 0.95) {
        put(hero, 1, grab.x, grab.y, grab.z, dt);
        put(porter, 0, grab.x - 0.02, grab.y - 0.01, grab.z, dt);
      }
      if (t > 1.1) enter(hero, 'pat');
    },
    // 먼지를 털어 주고, 비뚤어진 헬멧을 바로 씌워 준다
    pat(t, dt) {
      const { body } = hero,
        { body: pal } = porter,
        top = pal.up + pal.hip();
      go(hero, pal.x + 0.3, pal.z - 0.02, dt, 1);
      pal.up += (0.06 - pal.up) * Math.min(1, dt * 5); // 더미에서 한 발 내려선다
      body.set({ ...POSES.stand, turn: FACE, nod: 0.05, lean: 0.1 });
      if (t < 1.1) put(hero, 0, pal.x + 0.12, top + 0.1 + Math.abs(Math.sin(t * 11)) * 0.06, pal.z + 0.11, dt, true);
      else {
        put(hero, 1, pal.x + 0.13, top + 0.27, pal.z - 0.08, dt, true);
        put(hero, 0, pal.x + 0.12, top + 0.27, pal.z + 0.12, dt, true);
        pal.tip *= Math.exp(-dt * 9);
      }
      if (t > 1.9) {
        pal.tip = 0;
        gang.helped++;
        enter(porter, 'thanks');
        enter(hero, 'back');
      }
    },
    back(t, dt) {
      // 꾸벅하는 것을 보고 먼저 올라간다
      if (t < 0.7) return hero.body.set({ ...POSES.stand, turn: FACE, nod: 0.25 });
      if (climb(hero, 1, dt)) enter(hero, 'work');
    },
  };
  function miss(tile) {
    careful = 3;
    const { body } = hero,
      hit = Math.abs(tile.x - body.x) < 0.75 && aloft(hero) && ['work', 'slam', 'huh', 'fix'].includes(hero.state);
    if (hit) {
      loosen(tile, 0.9, 1.9, 1.7);
      gang.sounds.push({ event: 'conk', who: hero });
      if (hero.state === 'work') enter(hero, 'conk');
      else body.tip = 0.12;
    } else loosen(tile, tile.vx * 0.3, 0.8, 1.6);
  }

  /* ---------- 나르기 ---------- */
  // 다음에 던질 칸
  const order = () => cells.findIndex((c, i) => empty(c) && sure(i) && !flying(i));
  const actPorter = {
    doze(t, dt) {
      const snore = Math.sin(clock * 1.5);
      go(porter, POST.x, POST.z, dt, 1);
      porter.body.set({ ...P.doze, nod: 0.62 + snore * 0.06, shrug: snore * 0.014, look: 0 });
      if (order() >= 0) {
        if (t > 0.8) porter.body.vh = 0.8;
        enter(porter, 'pick');
      }
    },
    pick(t, dt) {
      const i = order(),
        hurry = waiting() > 3 && !careful;
      const far = go(porter, POST.x, POST.z, dt, 1.4);
      if (far > 0.2) return void ((porter.t = 0), porter.body.set({ ...POSES.stand, turn: toward(porter, POST.x, POST.z) }));
      if (i < 0) {
        porter.body.set({ ...POSES.stand, turn: Math.PI / 2 - 0.4, nod: 0, ...at(0.02, -0.2, 0.08) });
        if (t > 2.4) enter(porter, 'doze');
        return;
      }
      // 상자를 뒤진다
      porter.body.set({ ...POSES.stand, turn: -Math.PI / 2 + 0.3, y: 0.24, lean: 0.55, nod: 0.5 });
      for (const s of [0, 1]) put(porter, s, CHEST.x + 0.25, UP + 0.3 + Math.sin(t * 26 + s * 3) * 0.04, CHEST.z + (s ? -0.08 : 0.1), dt);
      const ready = aloft(hero) && !['notice', 'down', 'reach', 'offer', 'lift', 'pat', 'back'].includes(hero.state),
        set = Math.abs(hero.body.x - cellAt(i)) < 0.3 && hero.state === 'work';
      if (t > (hurry ? 0.12 : 0.24) && ready && (!careful || set)) {
        porter.tile = {
          ch: cells[i].want,
          x: CHEST.x + 0.1,
          y: UP + 0.3,
          z: CHEST.z,
          rx: 0,
          rz: 0,
          tilt: 0,
          t: 0,
          state: 'hold',
          to: i,
          id: ++thrown,
        };
        tiles.push(porter.tile);
        enter(porter, 'throw');
      }
    },
    throw(t, dt) {
      const { body, tile } = porter,
        quick = waiting() > 3 && !careful ? 0.72 : 1,
        k = clamp(t / (0.2 * quick), 0, 1);
      go(porter, POST.x, POST.z, dt, 1);
      // 두 손으로 뒤에서 앞으로 휙
      const x = body.x + (-0.12 + ease(k) * 0.3),
        y = UP + 0.3 + Math.sin(k * 2.2) * 0.38;
      body.set({ ...POSES.stand, turn: Math.PI / 2 - 0.45, lean: -0.15 + k * 0.35, nod: -0.2, y: 0.29 });
      if (tile) {
        const side = Math.sin(body.now.turn) * 0.13; // 돌아서는 동안에도 팔이 엇갈리지 않는다
        for (const s of [0, 1]) put(porter, s, x, y, body.z + 0.04 + (s ? side : -side), dt);
        Object.assign(tile, { x, y: y + 0.08, z: body.z + 0.06, rz: -k * 0.6 });
        if (k < 1) return;
        const to = { x: cellAt(tile.to), y: UP + 0.7, z: ROW };
        Object.assign(tile, {
          state: 'fly',
          t: 0,
          vx: (to.x - tile.x) / FLIGHT,
          vy: (to.y - tile.y) / FLIGHT + (G * FLIGHT) / 2,
          vz: (to.z - tile.z) / FLIGHT,
          spin: -Math.round(1 + Math.abs(to.x - tile.x) / 3) * ((Math.PI * 2) / FLIGHT) + 0.6 / FLIGHT,
          tumble: 0,
        });
        porter.tile = null;
        gang.sounds.push({ event: 'throw', who: porter });
        if (body.hop === 0) body.vh = 0.7;
      }
      if (t > 0.38 * quick) enter(porter, 'pick');
    },
    // 발판이 흔들려 앞으로 굴러떨어진다
    fall(t, dt) {
      const { body } = porter;
      if (porter.tile) (loosen(porter.tile, 0.5, 2, 1.5), (porter.tile = null));
      if (t < 0.55) {
        // 한쪽 발로 버티며 팔을 휘젓는다
        const w = t * 17;
        go(porter, POST.x - 0.25, DECK.z - 0.1, dt, 1.4);
        body.set({
          ...POSES.flail,
          turn: -0.5,
          lean: 0.15 + t * 0.5,
          roll: Math.sin(w) * 0.16,
          lx: 0.16,
          ly: Math.sin(w) * 0.16,
          lz: Math.cos(w) * 0.1,
          rx: 0.16,
          ry: -Math.sin(w) * 0.16,
          rz: Math.cos(w) * 0.1,
        });
        return;
      }
      if (t - dt < 0.55) {
        body.hop += body.up - PILE.y;
        body.up = PILE.y;
        body.vh = 1.9;
        body.slip = 1;
      }
      const left = Math.max(0.08, 0.86 - (t - 0.55));
      if (body.hop > 0.05) {
        body.vx = (PILE.x - body.x) / left;
        body.vz = (PILE.z - body.z) / left;
        body.set({ ...POSES.arch, turn: -0.5, lean: 0.9, nod: 0.3, ...at(0.17, 0.12, 0.08) });
        return;
      }
      if (t > 0.8) {
        body.tip = 0.3; // 헬멧이 비뚤어졌다
        gang.sounds.push({ event: 'thud', who: porter });
        enter(porter, 'lie');
      }
    },
    // 떨어진 채로도 자루 위에서 글자를 던져 올린다
    toss(t, dt) {
      const { body, tile } = porter;
      body.slip = 0;
      go(porter, PILE.x, PILE.z, dt, 1);
      const i = order(),
        k = clamp((t - 0.2) / 0.22, 0, 1),
        face = toward(porter, cellAt(tile?.to ?? Math.max(0, i)), ROW);
      body.set({ ...POSES.stand, turn: face, y: 0.26, lean: 0.2 - k * 0.35, nod: -0.35 });
      if (!tile) {
        if (i < 0) return t > 0.7 ? enter(porter, 'lie') : undefined;
        if (!aloft(hero) || ['down', 'back'].includes(hero.state) || (careful && !(hero.state === 'work' && Math.abs(hero.body.x - cellAt(i)) < 0.3))) return void (porter.t = 0.1); // prettier-ignore
        porter.t = 0;
        porter.tile = { ch: cells[i].want, x: body.x, y: 0.4, z: body.z, rx: 0, rz: 0, tilt: 0, t: 0, state: 'hold', to: i, id: ++thrown };
        tiles.push(porter.tile);
        return;
      }
      const y = body.up + 0.25 + k * 0.42,
        reach = 0.17;
      for (const s of [0, 1]) put(porter, s, body.x + Math.sin(face) * reach + (s ? -0.1 : 0.1) * Math.cos(body.now.turn), y, body.z + Math.cos(face) * reach + (s ? 0.1 : -0.1) * Math.sin(body.now.turn), dt); // prettier-ignore
      Object.assign(tile, { x: body.x + Math.sin(face) * reach, y: y + 0.08, z: body.z + Math.cos(face) * reach });
      if (k < 1) return;
      const to = { x: cellAt(tile.to), y: UP + 0.7, z: ROW };
      Object.assign(tile, {
        state: 'fly',
        t: 0,
        vx: (to.x - tile.x) / FLIGHT,
        vy: (to.y - tile.y) / FLIGHT + (G * FLIGHT) / 2,
        vz: (to.z - tile.z) / FLIGHT,
        spin: 0.6 / FLIGHT,
        tumble: 0,
      });
      porter.tile = null;
      porter.t = 0;
      gang.sounds.push({ event: 'throw', who: porter });
      if (body.hop === 0) body.vh = 0.6;
    },
    lie(t, dt) {
      const { body } = porter;
      if (t > 0.45 && order() >= 0) {
        body.vh = 0.8;
        return enter(porter, 'toss');
      }
      body.slip = 1;
      go(porter, PILE.x, PILE.z, dt, 1);
      // 멍하니 앉아 있다가, 누가 오면 올려다본다
      const seen = ['reach', 'offer'].includes(hero.state);
      body.set({
        ...(t < 0.5 ? POSES.seat : POSES.dazed),
        turn: seen ? 1.15 : 0.6,
        look: seen ? 0.2 : Math.sin(t * 7) * 0.25 * Math.exp(-t * 0.8),
        nod: seen ? -0.35 : t < 0.5 ? -0.3 : 0.5,
        roll: 0.05,
      });
    },
    raised(t, dt) {
      const { body } = porter,
        k = ease(clamp(t / 0.75, 0, 1));
      body.slip = 0;
      go(porter, PILE.x + 0.02, PILE.z + 0.02, dt, 1);
      body.set({ ...POSES.stand, turn: Math.PI / 2 - 0.3, y: 0.11 + k * 0.2, lean: 0.45 * (1 - k), nod: 0.1, ...at(0.04, -0.22, 0.04) });
    },
    // 꾸벅 고개를 숙이고, 주인공을 따라 사다리를 오른다
    thanks(t, dt) {
      const bow = t < 0.75 ? Math.sin((t / 0.75) * Math.PI) : 0;
      porter.body.set({ ...POSES.stand, turn: Math.PI / 2 - 0.35, lean: bow * 0.55, nod: bow * 0.4, ...at(0.02, -0.23, 0.03) });
      if (t < (waiting() ? 1 : 1.7)) return; // 글자가 밀렸으면 짧게 꾸벅하고 만다
      porter.body.hop += porter.body.up;
      porter.body.up = 0;
      enter(porter, 'climb');
    },
    climb(t, dt) {
      if (climb(porter, 1, dt)) enter(porter, 'pick');
    },
  };

  /* ---------- 수레 ---------- */
  const bar = (dt, y = 0.5) => {
    for (const s of [0, 1]) put(pusher, s, gang.cart + 0.2, y, TRACK.z + (s ? -0.12 : 0.12), dt);
  };
  const follow = (gap, dt, fast = 14) => {
    const { body } = pusher;
    body.vx += (clamp((gang.cart + gap - body.x) * fast, -4, 4) + gang.speed - body.vx) * Math.min(1, dt * 60);
    body.vz += ((TRACK.z - body.z) * 8 - body.vz) * Math.min(1, dt * 20);
  };
  const actPusher = {
    // 손잡이에 기대 존다
    idle(t, dt) {
      const { body } = pusher;
      follow(0.38, dt);
      bar(dt);
      body.slip = 0;
      if (gang.drag !== null || Math.abs(gang.speed) > 0.3) return enter(pusher, 'ride');
      if (gang.near) return void body.set({ ...P.lean, nod: -0.2, look: 0.5, shrug: 0.03 + tremble(clock, 0.004), lean: 0.12 });
      body.set({ ...P.lean, nod: 0.5 + breath(1.4, 0.07, 2), shrug: breath(1.4, 0.012, 2), look: 0 });
      if (slide > 0.02) enter(pusher, 'heave');
    },
    // 앞에서 끄는 대로 끌려다닌다
    ride(t, dt) {
      const { body } = pusher,
        v = gang.speed; // -면 앞으로 달아난다
      const wild = clamp((Math.abs(v) - 1.4) / 2, 0, 1),
        s = clock * 24;
      bar(dt, 0.5 - (v < 0 ? wild * 0.1 : 0));
      if (v < -0.2) {
        // 달리다가, 못 따라가면 몸이 뜬 채 끌려간다
        follow(0.38 + wild * 0.08, dt);
        body.slip = wild;
        body.stride = 0.09;
        body.set({
          ...P.push,
          lean: 0.4 + wild * 0.75,
          y: 0.27 - wild * 0.08,
          nod: -0.3 - wild * 0.4,
          ahead: -0.08 - wild * 0.1,
          roll: Math.sin(s * 0.5) * 0.08 * wild,
        });
        if (wild > 0.3) pusher.lift = [Math.max(0, Math.sin(s)) * 0.12 * wild, Math.max(0, -Math.sin(s)) * 0.12 * wild];
      } else if (v > 0.2) {
        // 수레가 이쪽으로 밀고 들어온다. 뒤꿈치로 버틴다
        follow(0.29, dt);
        body.slip = 0.85;
        body.set({ ...P.brake, lean: -0.25 - wild * 0.25, roll: tremble(clock, 0.03 * wild, 0.4) });
      } else {
        follow(0.38, dt);
        body.slip = 0;
        body.set({ ...P.push, lean: 0.25, shrug: 0.03 + tremble(clock, 0.005) });
      }
      if (gang.drag === null && Math.abs(v) < 0.1) enter(pusher, spent < 9 && gang.worn > 0.8 ? 'pant' : 'idle');
    },
    // 무릎을 짚고 헐떡인다. 그사이 수레가 슬금슬금 밀린다
    pant(t, dt) {
      const { body } = pusher;
      body.slip = 0;
      if (gang.drag !== null) return enter(pusher, 'ride');
      follow(0.46, dt, 8);
      body.set({ ...POSES.knees, turn: -Math.PI / 2 + 0.7, shrug: Math.sin(t * 8) * 0.02, lean: 0.62 + Math.sin(t * 8) * 0.05 });
      gang.worn = Math.max(0, gang.worn - dt * 0.6);
      if (t > 2.2) enter(pusher, 'heave');
    },
    // 어깨로 밀어 제자리에 돌려놓는다
    heave(t, dt) {
      const { body } = pusher,
        k = Math.max(0, Math.sin(t * 5));
      if (gang.drag !== null) return enter(pusher, 'ride');
      follow(0.38 + (1 - k) * 0.04, dt);
      bar(dt, 0.46);
      body.set({ ...P.push, lean: 0.45 + k * 0.25, y: 0.26 - k * 0.03, nod: -0.1 });
      if (slide <= 0.01) ((slide = 0), enter(pusher, 'idle'));
    },
  };

  /* ---------- 표시 ---------- */
  function hold(dt) {
    const { body } = holder,
      x = CHECK.x - 0.02;
    go(holder, CHECK.x - 0.17, CHECK.z + 0.08, dt, 1);
    let to = CHECK.rest;
    if (gang.checked) {
      gang.tired = Math.min(1, gang.tired + dt / 13);
      if (gang.tired >= 1) {
        // 팔이 풀려 툭 떨어뜨렸다가 화들짝 다시 든다
        gang.tired = 0.25;
        gang.slump = 0.55;
        gang.sounds.push({ event: 'slump', who: holder });
      }
      to = CHECK.y - ease(gang.tired) * 0.15 + tremble(clock, 0.002 + gang.tired * 0.007, 0.7);
      if (gang.slump > 0) ((gang.slump -= dt), (to = CHECK.y - 0.3));
    } else gang.tired = Math.max(0, gang.tired - dt * 0.4);
    to -= gang.shake * 0.12 * Math.abs(Math.sin(clock * 30));
    gang.plate += (to - gang.plate) * Math.min(1, dt * (gang.checked ? 15 : 9));
    const f = gang.tired,
      grab = gang.plate - 0.66;
    if (gang.checked) {
      if (body.hop === 0 && gang.slump > 0 && gang.slump < dt * 1.5) body.vh = 0.8;
      body.set({
        ...P.mast,
        y: 0.31 - f * 0.05,
        lean: 0.02 - f * 0.12,
        nod: -0.4 + f * 0.75,
        shrug: 0.02 + tremble(clock, f * 0.012, 0.8),
        roll: tremble(clock, f * 0.02, 0.5),
      });
    } else body.set({ ...P.nap, nod: 0.6 + breath(1.7, 0.06, 1), shrug: breath(1.7, 0.012, 1) });
    put(holder, 0, x, Math.max(0.45, grab + 0.1), CHECK.z, dt);
    put(holder, 1, x, Math.max(0.37, grab), CHECK.z + 0.01, dt);
  }

  /* ---------- 처음 들켰을 때 ---------- */
  function caught(t, dt) {
    const F = FOUND;
    if (t < F.up) {
      const look = (who, from, base) => {
        const face = -who.body.now.turn;
        who.body.set({
          ...base,
          look: t > from ? clamp(face, -1.6, 1.6) : (base.look ?? 0),
          nod: t > from ? -0.12 : base.nod,
          shrug: t > from ? 0.025 : 0,
        });
      };
      hero.legs = t < F.stare ? 1 : 0.35; // 흔들던 다리가 멎는다
      hero.still = t > F.stare;
      look(hero, F.stare, { ...P.perch, look: 0.6 });
      bar(dt);
      look(pusher, F.stare + 0.4, P.lean);
      for (const s of [0, 1]) put(holder, s, CHECK.x - 0.02, s ? 0.37 : 0.45, CHECK.z, dt);
      look(holder, F.stare + 0.75, P.nap);
      look(porter, F.stare + 1.2, P.doze);
      if (t > F.hide) hero.body.set({ look: 1.1, nod: -0.2 }); // 못 본 척 창밖을 본다
      return true;
    }
    if (t - dt < F.up) {
      hero.still = false;
      for (const w of [hero, porter, holder]) w.body.vh = 0.9;
      enter(hero, 'work');
      enter(porter, 'pick');
      if (gang.drag === null) gang.show = 'rush'; // 수레를 있는 힘껏 엉뚱한 쪽으로 민다
    }
    return false;
  }

  /* ---------- 앞면의 사건 ---------- */
  gang.on = (event, value) => {
    gang.calm = 0;
    if (event === 'text') {
      const list = [...value].slice(0, CELLS.count);
      cells.forEach((c, i) => {
        const ch = list[i] ?? '';
        if (ch !== c.want) ((c.want = ch), (c.since = 0));
      });
    } else if (event === 'near') gang.near = true;
    else if (event === 'leave') gang.near = false;
    else if (event === 'grab') {
      gang.drag = gang.cart;
      gang.show = null;
      slide = 0;
      gang.worn = gang.worn ?? 0;
    } else if (event === 'drag') gang.drag = cartAt(clamp(value, -4, 104));
    else if (event === 'drop') {
      if (gang.drag !== null) home = clamp(gang.drag, TRACK.full, TRACK.zero);
      gang.drag = null;
      spent = 0;
    } else if (event === 'check') {
      gang.checked = value;
      gang.tired = Math.min(gang.tired, 0.3);
      if (value) holder.body.vh = 0.7;
      gang.sounds.push({ event: value ? 'raise' : 'lower', who: holder });
    }
  };
  gang.worn = 0;
  gang.slump = 0;
  gang.flipped = () => {
    if (met) return;
    met = true;
    if (hero.state === 'rest' && !gang.placed && !job) ((found = 0), gang.sounds.push({ event: 'found', who: hero }));
  };

  // 수레가 끝에 부딪혔다. 발판이 흔들리고 활자가 비뚤어지고, 자고 있던 이까지 놀란다
  function bump(hard) {
    gang.shake = 1;
    gang.sounds.push({ event: 'bump', who: pusher });
    cells.forEach((c, i) => c.tile && (c.tile.tilt = odd(i * 3 + thrown + clock) * 0.55));
    for (const w of [hero, holder]) if (w.body.hop === 0 && w.state !== 'down' && w.state !== 'back') w.body.vh = 0.6;
    if (hard && clock - bumped > 14 && !waiting() && ['doze', 'pick', 'throw'].includes(porter.state) && aloft(porter)) {
      bumped = clock;
      enter(porter, 'fall');
    }
  }

  function rollCart(dt) {
    const was = gang.cart;
    spent += dt;
    if (gang.drag !== null) {
      gang.speed = clamp((gang.drag - gang.cart) * 18, -7, 7);
      gang.worn = Math.min(2, (gang.worn ?? 0) + Math.abs(gang.speed) * dt * 0.5);
    } else if (gang.show === 'rush') {
      gang.speed = Math.max(gang.speed - 9 * dt, -3.8);
      gang.worn = 1.4;
      if (gang.cart <= TRACK.full + 0.01) ((gang.show = null), (slide = 0.01), (gang.back = true));
    } else if (gang.back) {
      // 엉뚱한 데로 밀었으니 제자리로 끌고 온다
      gang.speed = clamp((home - gang.cart) * 3, -0.9, 0.9);
      if (Math.abs(home - gang.cart) < 0.02) gang.back = false;
    } else {
      // 힘이 빠지면 조금 밀려났다가, 다시 밀어 올린다
      if (pusher.state === 'pant' && home + slide < TRACK.zero) slide = Math.min(0.34, slide + dt * 0.16);
      if (pusher.state === 'heave') slide = Math.max(0, slide - dt * Math.max(0, Math.sin(pusher.t * 5)) * 0.55);
      gang.speed = clamp((Math.min(TRACK.zero, home + slide) - gang.cart) * 9, -2, 2);
    }
    gang.cart += gang.speed * dt;
    const end = gang.cart < TRACK.full ? TRACK.full : gang.cart > TRACK.zero ? TRACK.zero : null;
    if (end !== null) {
      const v = Math.abs(gang.speed);
      gang.cart = end;
      if (Math.abs(was - end) > 0.002 && v > 1.8) bump(v > 2.4);
      gang.speed = 0;
    }
  }

  gang.step = dt => {
    clock += dt;
    gang.calm += dt;
    gang.shake *= Math.exp(-dt * 4.5);
    for (const c of cells) c.since += dt;
    if (['lift', 'pat'].includes(hero.state) && waiting()) hero.t += dt * 3; // 일으키던 중에 글자가 오면 서두른다
    for (const who of all) {
      begin(who, dt);
      who.lift = null;
    }
    hero.legs = 0;
    let frozen = false;
    if (found >= 0) {
      found = Math.max(found + dt, waiting() || gang.drag !== null || gang.checked ? FOUND.up : 0); // 앞에서 무엇이든 시키면 시치미를 떼고 있을 틈이 없다
      frozen = caught(found, dt);
      if (!frozen) found = -1;
    }
    rollCart(dt);
    if (!frozen) {
      job = busy() ? next() : null;
      actHero[hero.state](hero.t, dt);
      actPorter[porter.state](porter.t, dt);
      actPusher[pusher.state](pusher.t, dt);
      hold(dt);
    }
    // 받을 사람이 없는 활자는 떨어진다
    for (const t of tiles) if (t.state === 'fly' && t.t > FLIGHT + 0.03) miss(t);
    flyTiles(dt);
    for (const who of all) {
      const { body } = who;
      settle(who, dt);
      body.step(dt);
      // 사다리를 오르거나 걸터앉거나 끌려갈 때의 발
      if (who.lift) body.feet.forEach((f, i) => (f.y = who.lift[i]));
      if (who.step) body.feet.forEach((f, i) => ((f.x = body.x + (i ? -0.07 : 0.07)), (f.z = body.z - 0.09), (f.t = 1)));
      if (who === hero && hero.legs)
        body.feet.forEach((f, i) => {
          f.y = -0.13 * hero.legs;
          f.z = body.z + 0.17 + (hero.still ? 0 : Math.sin(clock * 2.6 + i * 2.4) * 0.05);
          f.x = body.x + (i ? -0.07 : 0.07);
          f.t = 1;
        });
    }
  };
  // 앞면에 보일 글자: 아직이면 흐리게, 끼웠으면 또렷하게, 비뚤어졌으면 비뚤게
  gang.shown = i => {
    const { want, tile } = cells[i];
    return { ch: want, set: !!tile && tile.ch === want, tilt: tile && tile.ch === want ? -tile.tilt : 0 };
  };
  return gang;
}
