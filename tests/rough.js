// 거칠게 만지기: 무작위 손짓을 퍼부어도 일꾼이 튀거나 갇히거나 일을 빠뜨리지 않는다. 화면 없이 계산만 돌린다.
import * as crew from '../src/scene/crew.js';
import * as price from '../src/scene/price.js';
import * as product from '../src/scene/product.js';
import * as gang from '../src/scene/trial-crew.js';
import * as trial from '../src/scene/trial.js';
import * as union from '../src/scene/union.js';
import { random } from '../src/util.js';

const RUNS = 12,
  LEAP = 0.15, // 120분의 1초에 이보다 멀리 가면 순간이동으로 보인다
  LETTERS = [...'가나다안녕하세요 abc!1😀'];
let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
const pick = (r, list) => list[Math.floor(r() * list.length)];

const SCENES = {
  '둘째 화면': {
    make: crew.createCrew,
    room: product.ROOM,
    all: a => [a.hero, a.clerk, a.counter],
    poke(a, r) {
      const name = pick(r, ['order', 'order', 'near', 'grab', 'drag', 'drop', 'leave']);
      if (name !== 'drag' || a.drag !== null) a.on(name, r() * 4 - 0.5);
    },
    left: a => (a.stamped === a.orders && a.counted === a.orders && a.drawn === a.orders ? '' : `주문 ${a.orders}, 접수 ${a.stamped}, 집계 ${a.counted}, 반영 ${a.drawn}`), // prettier-ignore
  },
  '셋째 화면': {
    make: gang.createGang,
    room: trial.ROOM,
    all: a => [a.hero, a.porter, a.pusher, a.holder],
    poke(a, r) {
      const name = pick(r, ['text', 'text', 'text', 'check', 'near', 'grab', 'drag', 'drop', 'leave']);
      if (name === 'text') a.on(name, Array.from({ length: Math.floor(r() * 11) }, () => pick(r, LETTERS)).join(''));
      else if (name === 'check') a.on(name, r() < 0.5);
      else if (name !== 'drag' || a.drag !== null) a.on(name, r() * 140 - 20);
    },
    left(a) {
      const wrong = a.cells.filter((c, i) => c.want.trim() && !(a.shown(i).set && Math.abs(a.shown(i).tilt) < 0.05)).length;
      return wrong ? `끼우지 못한 글자 ${wrong}` : '';
    },
  },
  '넷째 화면': {
    make: union.createUnion,
    room: price.ROOM,
    all: a => a.all,
    poke(a, r) {
      const name = pick(r, ['term', 'more', 'less', 'near', 'leave']);
      a.on(name, r() < 0.5);
    },
    left: a => (a.mode === 'work' && a.count > 0.5 ? `사람 수 ${a.count}` : ''),
  },
};

for (const [name, { make, room, all, poke, left }] of Object.entries(SCENES)) {
  const bad = new Set(),
    crossed = {};
  for (let seed = 1; seed <= RUNS; seed++) {
    const r = random(seed),
      a = make(),
      was = new Map();
    const run = seconds => {
      for (let i = 0; i < seconds * 120; i++) {
        a.step(1 / 120);
        a.sounds.length = 0;
        for (const who of all(a)) {
          const { body: b, state } = who,
            high = b.up + b.hop,
            old = was.get(who);
          if (![b.x, b.z, high, ...Object.values(b.now)].every(Number.isFinite)) bad.add(`${state}: 숫자가 깨졌다`);
          if (b.x < room.left - 1.5 || b.x > room.right + 1 || b.z < -0.05 || b.z > room.deep) bad.add(`${state}: 방 밖으로 나갔다`);
          if (old && Math.hypot(b.x - old.x, b.z - old.z, high - old.high) > LEAP) bad.add(`${old.state} → ${state}: 순간이동했다`);
          was.set(who, { x: b.x, z: b.z, high, state });
          // 두 손이 몸의 좌우와 반대로 엇갈렸는가. 잠깐 스치는 것은 세지 않는다
          const [l, h] = who.hands,
            { turn } = b.now;
          if (l.used && h.used && l.k > 0.9 && h.k > 0.9 && (l.x - h.x) * Math.cos(turn) - (l.z - h.z) * Math.sin(turn) < -0.05)
            crossed[state] = (crossed[state] ?? 0) + 1 / 120;
        }
      }
    };
    if (seed % 2) a.flipped();
    for (let i = 0; i < 50; i++) {
      poke(a, r);
      if (name === '둘째 화면' && i === 25) for (let k = 0; k < 14; k++) a.on('order'); // 한꺼번에 밀린다
      run(r() < 0.5 ? r() * 0.4 : r() * 3);
    }
    a.on('drop');
    a.on('leave');
    run(90);
    if (left(a)) bad.add(`남은 일: ${left(a)}`);
  }
  for (const state in crossed) if (crossed[state] > 1) bad.add(`${state}: 팔이 엇갈렸다 ${crossed[state].toFixed(1)}초`);
  ok(`${name}: 마구 만져도 멀쩡하다`, !bad.size, [...bad].slice(0, 6).join(' / '));
}

/* 처음 뒤집혀 얼어 있을 때에도 시키면 바로 움직인다 */
for (const [name, make, act, done, most] of [
  ['주문을 넣으면 도장을 찍는다', crew.createCrew, a => a.on('order'), a => a.stamped, 3],
  ['막대를 끌면 매달린다', crew.createCrew, a => (a.on('grab'), a.on('drag', 0.4)), a => a.hero.state === 'hang', 1],
  ['수레를 끌면 달린다', gang.createGang, a => (a.on('grab'), a.on('drag', 10)), a => a.pusher.state === 'ride', 0.3],
  ['확인란을 누르면 든다', gang.createGang, a => a.on('check', true), a => a.plate > 1.1, 0.6],
  ['요금을 바꾸면 판을 든다', union.createUnion, a => a.on('term', true), a => a.lifters.every(w => w.h > 0.9), 2.5],
]) {
  let late = 0;
  for (const wait of [0, 0.5, 1.5, 3]) {
    const a = make();
    for (let i = 0; i < 120; i++) a.step(1 / 120);
    a.flipped();
    for (let i = 0; i < wait * 120; i++) a.step(1 / 120);
    act(a);
    let t = 0;
    while (!done(a) && t < 20) (a.step(1 / 120), (t += 1 / 120));
    late = Math.max(late, t);
  }
  ok(`뒤집은 직후에도 ${name}`, late < most, `${late.toFixed(1)}초`);
}
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
