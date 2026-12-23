// 연기 계산 검사. 브라우저 없이 Node만으로 1초 안팎에 끝난다: npm test
import { createAct, faceAt } from '../src/parts/button-act.js';
import { createAct as createInput } from '../src/parts/input-act.js';
import { createAct as createScroll } from '../src/parts/scroll-act.js';
import { readdirSync } from 'node:fs';
import { createDay, hoursAt } from '../src/day.js';
import { createRoster } from '../src/roster.js';
import { PEEK, RUSH, SEEN, STILL } from '../src/worker/moves.js';
import { random } from '../src/util.js';

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
const f = n => n.toFixed(2),
  DT = 1 / 120;
const run = (act, seconds, each) => {
  for (let t = 0; t < seconds; t += DT) {
    act.step(DT);
    each?.(t);
  }
};
const from = (...events) => {
  const act = createAct();
  run(act, 0.5);
  for (const [name, seconds] of events) {
    act.on(name);
    run(act, seconds);
  }
  return act;
};
const away = act => act.body.z - faceAt(0);

/* 세 동작이 글과 얼굴 없이 구별되는가: 헬멧의 방향, 어깨의 높이, 몸의 기울기, 자리 */
const rest = from().body,
  tense = from(['near', 0.8]).body,
  hit = from(['near', 0.8], ['press', 0.45]).body,
  sigh = from(['near', 0.8], ['leave', 1.5]).body;
ok('긴장: 어깨가 올라간다', tense.now.shrug - rest.now.shrug > 0.08, f(tense.now.shrug - rest.now.shrug));
ok('긴장: 헬멧이 벽 쪽으로 돈다', Math.abs(tense.now.look) > 1.57, f(tense.now.look));
ok('긴장: 다리를 벌려 버틴다', Math.abs(tense.feet[0].x - tense.feet[1].x) > 0.35);
ok('밀려남: 키의 절반 넘게 떠밀린다', hit.z - tense.z > 0.5, f(hit.z - tense.z));
ok('밀려남: 앞으로 고꾸라진다', hit.now.lean > 0.5, f(hit.now.lean));
ok('한숨: 어깨가 쉴 때보다 떨어진다', sigh.now.shrug < rest.now.shrug - 0.04, f(sigh.now.shrug - rest.now.shrug));
ok('한숨: 헬멧을 숙인다', sigh.now.nod > 0.8, f(sigh.now.nod));

/* 이야기의 차례 */
{
  const act = createAct(),
    seen = [];
  const note = () => seen.at(-1) !== act.state && seen.push(act.state);
  const go = (name, s) => (name && act.on(name), run(act, s, note));
  (go(null, 0.3), go('near', 0.6), go('press', 0.08), go('release', 3), go('leave', 4));
  ok('쉼 → 긴장 → 밀려남 → 도로 밂 → 긴장 → 한숨 → 쉼', seen.join() === 'rest,tense,hit,push,tense,sigh,rest', seen.join());
  ok('단추가 제자리로 돌아온다', act.depth < 0.01, f(act.depth));
}
{
  // 헬멧이 먼저, 몸이 나중에
  const act = createAct();
  act.on('near');
  let helmet = 0,
    hop = 0;
  run(act, 0.6, t => {
    if (!helmet && act.body.now.look > 1) helmet = t;
    if (!hop && act.body.hop > 0.02) hop = t;
  });
  ok('놀라면 헬멧이 먼저 돌고 몸이 따라온다', helmet && hop > helmet, `${f(helmet)}초, ${f(hop)}초`);
}
{
  const held = from(['near', 0.6], ['press', 5]);
  ok('누르고 있는 동안은 단추가 돌아오지 않는다', held.depth > 0.97 && held.state === 'push', f(held.depth));
}
{
  // 손가락과 화면 읽기 프로그램: 다가오는 모습 없이 바로 누른다
  const act = createAct();
  (act.on('near'), act.on('press'), run(act, DT * 2), act.on('release'));
  let deep = 0;
  run(act, 0.3, () => (deep = Math.max(deep, act.depth)));
  ok('아주 짧게 눌러도 끝까지 밀려 나온다', deep > 0.9, f(deep));
}

/* 마구 괴롭혀도 몸이 망가지지 않는다 */
const bad = { number: 0, wall: 0, shelf: 0, leg: 0, jump: 0 };
let far = 0,
  leg = 0,
  fast = 0;
for (let seed = 0; seed < 60; seed++) {
  const r = random(seed),
    act = createAct();
  let near = false,
    held = false;
  for (let i = 0; i < 40; i++) {
    const roll = r();
    if (held) (act.on('release'), (held = false));
    else if (roll < 0.6) {
      if (!near) (act.on('near'), (near = true));
      (act.on('press'), (held = true));
    } else (act.on(near ? 'leave' : 'near'), (near = !near));
    act.on('move', { x: r() * 4 - 2, y: r() * 2 - 0.5 });
    let z = act.body.z;
    run(act, r() ** 2 * 1.2, () => {
      const { body } = act;
      if (![act.depth, body.z, body.hop, ...Object.values(body.now), ...body.feet.flatMap(q => [q.x, q.y, q.z])].every(Number.isFinite))
        bad.number++;
      if (body.z < faceAt(act.depth) + 0.1) bad.wall++;
      if ((far = Math.max(far, away(act))) > 2.05) bad.shelf++;
      for (const foot of body.feet) leg = Math.max(leg, Math.hypot(foot.x - body.x, foot.z - body.z));
      // 단추에 실려 갈 때는 단추만큼 빠르다
      if (body.z > faceAt(act.depth) + 0.12) fast = Math.max(fast, Math.abs(body.z - z));
      z = body.z;
    });
  }
  if (held) act.on('release');
  if (near) act.on('leave');
  run(act, 9);
  if (act.state !== 'rest' || act.depth > 0.01) bad.jump++;
}
ok('60번 괴롭힘: 숫자가 아닌 값 없음', !bad.number);
ok('60번 괴롭힘: 단추 속으로 들어가지 않는다', !bad.wall);
ok('60번 괴롭힘: 선반에서 떨어지지 않는다', !bad.shelf, `가장 먼 곳 ${f(far)}`);
ok('60번 괴롭힘: 발이 몸을 놓치지 않는다', leg < 0.75, `가장 벌어진 발 ${f(leg)}`);
ok('60번 괴롭힘: 순간 이동하지 않는다', fast < 0.09, `한 장에 ${f(fast)}`);
ok('60번 괴롭힘: 놓아두면 제자리로 돌아와 쉰다', !bad.jump);

/* 입력창 */
const typed = (act, text) => act.on('value', [...text]);
{
  const act = createInput({ w: 7, place: i => 3 - i * 0.3 });
  let slow = 0;
  for (let i = 1; i <= 12; i++) {
    typed(act, '사람 없이 돌아가는 글'.slice(0, i));
    run(act, 0.12, () => (slow = Math.max(slow, act.glyphs.filter(g => !g.shown).length)));
  }
  run(act, 1.5);
  const text = act.glyphs.map(g => g.ch).join('');
  ok('빨리 쳐도 글자가 빠짐없이 차례대로 찍힌다', text === '사람 없이 돌아가는 글' && act.glyphs.every(g => g.shown && !g.wrong), text);
  ok('찍는 일꾼이 많이 밀리지 않는다', slow <= 5, `가장 밀렸을 때 ${slow}자`);
  typed(act, '사람');
  run(act, 0.2);
  ok('지우면 바로 지워진다', act.glyphs.length === 2);
}
{
  const act = createInput({ w: 7, place: i => 3 - i * 0.3 });
  typed(act, 'ㅎ');
  run(act, 0.6);
  typed(act, '하');
  typed(act, '한');
  ok('한글을 짜 맞추는 동안 다시 찍지 않는다', act.glyphs.length === 1 && act.glyphs[0].ch === '한' && act.glyphs[0].shown);
}
{
  let upside = 0;
  const act = createInput({ w: 7, place: i => 3 - i * 0.12 });
  for (let i = 1; i <= 50; i++) {
    typed(act, '가'.repeat(i));
    run(act, 0.12);
    if (act.glyphs.some(g => g.wrong)) upside++;
  }
  ok('빨리 치면 가끔 거꾸로 찍힌다', upside > 5, `50자 가운데 ${upside}번 보임`);
}

/* 스크롤 */
{
  const act = createScroll();
  let rode = false,
    jolt = 0;
  for (let i = 1; i <= 30; i++) {
    act.on('scroll', i * 0.35);
    run(act, 1 / 60);
    rode ||= act.workers[1].state === 'ride';
  }
  run(act, 6, () => (jolt = Math.max(jolt, Math.abs(act.jolt))));
  ok('빨리 내리면 한 명이 바퀴에 매달려 돈다', rode);
  ok('세게 감다가 멈추면 앞면이 덜컥한다', jolt > 3, `${f(jolt)}px`);
  ok('놓아두면 똑바로 서서 쉰다', act.ride === 0 && act.jolt === 0 && act.workers.every(w => w.state === 'rest'));
}

/* 들킴. 세 부품의 다섯 명 */
{
  const acts = [createAct(), createInput({ w: 7, place: () => 2 }), createScroll()],
    bodies = acts.flatMap(a => a.workers.map(w => w.body)),
    eye = 0.49;
  acts.forEach(a => run(a, 0.5));
  let order = 0;
  for (const act of acts) (act.caught({ first: true, order, eye }), (order += act.workers.length));
  const all = s => acts.forEach(a => run(a, s)),
    where = () => bodies.map(b => [b.x, b.z, b.now.y, b.now.lean]),
    seen = () => bodies.filter(b => Math.abs(b.now.turn + b.now.look - eye) < 0.12).length;
  // 종이가 다 돌아오기 전에 이미 딴짓을 하고 있다
  all(0.6);
  ok('뒤집히는 동안에는 딴짓을 한다', seen() < 5 && acts[1].workers[0].body.now.y < 0.3, `이쪽을 보는 일꾼 ${seen()}명`);
  all(SEEN + 0.25 - 0.6);
  const early = seen();
  all(STILL + 0.3 - SEEN - 0.25);
  ok('한 명이 먼저 알아채고 줄줄이 이쪽을 본다', bodies.length === 5 && early < 5 && seen() === 5, `${early}명에서 ${seen()}명`);
  const before = where();
  all(1.2);
  const moved = Math.max(...where().flatMap((w, i) => w.map((v, k) => Math.abs(v - before[i][k]))));
  ok('그대로 얼어붙는다', moved < 0.02, f(moved));
  all(RUSH + 0.7 - STILL - 1.5);
  ok(
    '정적 2초 뒤 모두 허둥지둥 움직인다',
    bodies.every((b, i) => Math.hypot(...where()[i].map((v, k) => v - before[i][k])) > 0.1),
  );
  all(PEEK + 0.6 - RUSH - 0.7);
  ok('갔는지 다시 한번 살핀다', seen() === 5, `${seen()}명`);
  all(0.5);
  ok(
    '한숨을 쉰다',
    acts.every(a => !a.scene && a.state === 'sigh'),
  );
  all(6);
  ok(
    '쉬러 돌아간다',
    acts.every(a => a.state === 'rest'),
  );
}
{
  // 들킨 장면 한가운데에서 괴롭혀도 바로 일한다
  const act = createInput({ w: 7, place: i => 3 - i * 0.3 });
  act.caught({ first: true, order: 1, eye: 0.49 });
  run(act, STILL + 0.5);
  typed(act, '가');
  run(act, 0.4);
  ok('얼어붙은 동안 글자를 쳐도 바로 찍는다', act.glyphs[0].shown && !act.scene && act.seat === 0);
}

/* 나머지 부품 모두: 반응하고, 괴롭혀도 멀쩡하고, 놓아두면 쉰다 */
const GIVE = {
  board: ['open'],
  check: ['check', true],
  chat: ['ask', 20],
  closed: ['press'],
  hold: ['press'],
  menu: ['at', -2],
  notice: ['cookie', true],
  orb: ['spin'],
  price: ['price', '15,200원'],
  progress: ['start'],
  review: ['turn', 1],
  save: ['value', 9],
  score: ['check'],
  select: ['pick', 2],
  slider: ['at', -1],
  sound: ['sound', false],
  sync: ['shape', 2],
  terms: ['scroll', 2],
  theme: ['dark', true],
  toggle: ['flip', true],
  visitors: ['roll'],
};
const LATER = {
  check: a => a.ink === 1,
  chat: a => a.answered >= 1,
  menu: a => Math.abs(a.workers[0].body.x + 2) < 0.1,
  price: a => a.value === '15,200원',
  progress: a => a.percent() === 100,
  review: a => a.shown === 1,
  save: a => a.left === 0,
  score: a => a.slip < 0.4,
  select: a => Math.abs(a.at - 2) < 0.02,
  slider: a => Math.abs(a.x + 1) < 0.01,
  sound: a => a.plug === 1,
  sync: a => a.drawn.every(k => k === 1),
  theme: a => a.dark === true,
  toggle: a => a.at > 0.95,
  visitors: a => a.value !== 1284,
};
const kinds = readdirSync(new URL('../src/parts/', import.meta.url))
  .filter(name => name.endsWith('-act.js'))
  .map(name => name.slice(0, -7));
const missing = kinds.filter(k => !GIVE[k] && !['button', 'input', 'scroll'].includes(k));
ok('검사하지 않은 연기가 없다', !missing.length, missing.join());
for (const kind of Object.keys(GIVE)) {
  const { createAct: create } = await import(`../src/parts/${kind}-act.js`),
    give = GIVE[kind],
    trouble = new Set();
  const look = act => {
    for (const { body } of act.workers) {
      if (
        ![body.x, body.z, body.up, body.hop, ...Object.values(body.now), ...body.feet.flatMap(q => [q.x, q.y, q.z])].every(Number.isFinite)
      )
        trouble.add('숫자가 아닌 값');
      if (body.z < 0.15 || body.z > 2.05) trouble.add('선반 밖(앞뒤) ' + act.workers.map(w => w.state + w.body.z.toFixed(1)));
      if (Math.abs(body.x) > 6) trouble.add('선반 밖(옆)');
    }
  };
  const act = create({ w: 6 });
  run(act, 1);
  // 쉴 때도 커서가 가까울 때도 손이 물건에 닿아 있다
  for (const name of [null, 'near']) {
    if (name) act.on(name);
    run(act, 0.6);
    let off = 0;
    run(act, 1.5, () => act.workers.some(w => w.body.short() > 0.06) && (off += DT));
    if (off > 0.3) trouble.add(`${name ?? '쉴 때'} 손이 물건에서 떨어져 있다 ${f(off)}초`);
  }
  act.on('leave');
  run(act, 5);
  const quiet = act.workers.map(w => ({ ...w.body.now, x: w.body.x }));
  act.on(...give);
  let most = 0;
  run(act, 0.6, () => {
    look(act);
    act.workers.forEach(
      ({ body }, i) =>
        (most = Math.max(most, Math.hypot(body.x - quiet[i].x, body.hop, ...Object.keys(body.now).map(k => body.now[k] - quiet[i][k])))),
    );
  });
  if (most < 0.28) trouble.add(`몸짓이 작다 ${f(most)}`);
  run(act, 10, () => look(act));
  if (LATER[kind] && !LATER[kind](act)) trouble.add('일을 마치지 못했다');

  // 마구 괴롭힌다. 들킨 장면이 끼어들어도 마친다
  const r = random(kind.length);
  for (let i = 0; i < 80; i++) {
    const roll = r();
    if (roll < 0.35) act.on(...give);
    else if (roll < 0.9) act.on(['near', 'leave', 'press', 'release'][Math.floor(r() * 4)]);
    else
      act.caught({
        order: 3,
        eye: 0.49,
        ...[
          { first: true },
          { first: false },
          { lazy: true, toys: ['ramen', 'jegi'] },
          { lazy: true, seen: 0.3, toys: ['cards'] },
          { strike: true },
          { pant: true },
        ][Math.floor(r() * 6)],
      });
    run(act, r() ** 2, () => look(act));
  }
  act.on(...give);
  (act.on('release'), act.on('leave'));
  run(act, 16, () => look(act));
  if (LATER[kind] && !LATER[kind](act)) trouble.add('괴롭힌 뒤에 일을 마치지 못했다');
  let rested = false;
  run(act, 6, () => (rested ||= act.workers.every(w => w.state === 'rest')));
  if (!rested) trouble.add(`쉬지 않는다 ${act.workers.map(w => w.state)}`);
  ok(`${kind}: 반응하고, 견디고, 쉬러 돌아간다`, !trouble.size, [...trouble].join(', '));
}

/* 하루: 딴짓, 들킴, 지침, 점심, 밤, 퇴근. 부품 전부로 */
{
  const staff = async () => {
    const list = [];
    for (const kind of ['hold', 'button', ...kinds.filter(k => !['hold', 'button'].includes(k))]) {
      const { createAct: create } = await import(`../src/parts/${kind}-act.js`),
        act = create(kind === 'input' ? { w: 7, place: () => 2 } : { w: 6 });
      list.push({ act, spec: { kind }, free: ['button', 'check', 'hold', 'sync', 'toggle'].includes(kind) && kind !== 'toggle' });
    }
    return list;
  };
  const open = async when => {
    const list = await staff(),
      world = { list, hours: when, quiet: 0, back: false, bad: 0 };
    world.day = createDay({ hours: () => world.hours, eye: 0.49 });
    world.day.staff(list);
    world.run = seconds => {
      for (let t = 0; t < seconds; t += DT) {
        world.quiet += DT;
        world.day.step(DT, world);
        for (const { act } of list) {
          act.step(DT);
          for (const { body } of act.workers) if (![body.x, body.z, ...Object.values(body.now)].every(Number.isFinite)) world.bad++;
        }
      }
    };
    world.lazy = () => list.filter(world.day.lazy).length;
    world.of = kind => list.find(c => c.spec.kind === kind);
    return world;
  };
  const a = await open('day');
  a.run(6);
  ok('금방은 딴짓하지 않는다', a.lazy() === 0, `${a.lazy()}`);
  a.run(14);
  const most = a.lazy();
  ok('20초 조용하면 거의 모두 딴짓을 한다', most > a.list.length * 0.75, `${a.list.length}개 가운데 ${most}개`);
  a.quiet = 0;
  a.run(2);
  ok('모서리까지 커서를 옮겨 뒤집는 동안에는 들키지 않는다', a.lazy() > most * 0.9, `${a.lazy()}`);
  a.back = true;
  a.quiet = 0;
  a.day.flip(a.list);
  ok('처음 뒤집으면 모두 들키는 장면을 한다', a.list.every(c => c.act.scene?.first)); // prettier-ignore
  a.run(9);
  ok('들킨 뒤에는 딴짓하지 않는다', a.lazy() === 0);
  a.run(16);
  ok('뒷면을 보면서도 가만히 있으면 다시 딴짓한다', a.lazy() > a.list.length * 0.4, `${a.lazy()}`);
  a.quiet = 0;
  a.run(1);
  ok('그러다 움직이면 들킨다', a.lazy() === 0);

  const b = a.of('button');
  a.run(6);
  let struck = false,
    panted = false;
  for (let i = 0; i < 40; i++) {
    a.quiet = 0;
    for (const name of ['press', 'release']) if (a.day.takes(b, name)) b.act.on(name);
    a.run(i % 9 === 8 ? 1.3 : 0.12);
    struck ||= !!b.act.scene?.strike;
    panted ||= !!b.act.scene?.pant;
  }
  ok('연타하면 헉헉대고, 계속하면 파업한다', struck && panted, `파업 ${struck}, 헉헉 ${panted}`);
  const c = a.of('check');
  a.run(12);
  c.act.caught({ strike: true, order: 1, eye: 0.49 });
  const took = a.day.takes(c, 'check', true);
  a.run(12);
  ok('파업하는 동안 시킨 일은 끝나고 한다', !took && c.act.ink === 1);

  const noon = await open('lunch');
  noon.run(5);
  const eaters = noon.list.filter(noon.day.eats);
  ok('점심에는 절반이 밥을 먹는다', eaters.length > 0 && eaters.every(noon.day.lazy), eaters.map(x => x.spec.kind).join());
  noon.back = true;
  noon.day.flip(noon.list);
  noon.run(9);
  noon.quiet = 0;
  noon.day.flip(noon.list);
  noon.run(0.5);
  ok('밥 먹는 일꾼은 들켜도 당당하다', eaters.every(noon.day.lazy));
  noon.hours = 'day';
  noon.run(3);
  ok('점심이 끝나면 일어난다', !eaters.some(x => x.act.scene?.post));

  const night = await open('night');
  night.run(4);
  night.back = true;
  night.day.flip(night.list);
  night.run(2);
  ok('밤에는 한 명이 라디오를 듣는다', night.lazy() === 1 && night.list[0].act.scene?.toys[0] === 'radio');

  night.day.home(x => (x.spec.kind === 'hold' ? 0 : 1));
  night.run(6);
  const walked = night.of('button').act.workers[0].body.x;
  ok('불을 끄면 집으로 걸어간다', walked > 1 && walked < 4, f(walked));
  night.day.back();
  night.hours = 'day';
  night.run(5);
  ok('다시 켜면 자리로 돌아온다', Math.abs(night.of('button').act.workers[0].body.x) < 0.1);
  ok('하루 내내 몸이 망가지지 않는다', !(a.bad + noon.bad + night.bad));
  ok('시계를 읽는다', [11, 12, 13, 22, 3, 7].map(h => hoursAt(new Date(2026, 0, 1, h))).join() === 'day,lunch,day,night,night,day');
}

/* 사원증의 기록 */
{
  const fake = (text = null) => ({ text, getItem: () => fake.last ?? text, setItem: (k, v) => (fake.last = v) }),
    all = ['button', 'scroll', 'hold'];
  fake.last = null;
  const one = createRoster(fake(), all);
  ok('처음 만날 때만 새 카드다', one.meet('button') && !one.meet('button') && !one.meet('없는 부품') && one.count() === 1);
  ok('저장 형식이 약속한 대로다', fake.last === '{"v":1,"met":["button"],"off":null}', fake.last);
  const two = createRoster(fake(), all);
  (one.meet('scroll'), two.meet('hold'));
  ok('다른 탭에서 만난 일꾼을 지우지 않는다', createRoster(fake(), all).full());
  one.close('2026-12-23');
  const later = createRoster(fake(), all);
  ok('불을 끈 날에만 닫혀 있다', later.closed('2026-12-23') && !later.closed('2026-12-24'));
  fake.last = '{"v":1,"met":["나중에 생긴 부품",7,"button"],"off":3}';
  const odd = createRoster(fake(), all);
  odd.meet('hold');
  ok('모르는 이름은 버리지 않고, 이상한 값은 무시한다', odd.count() === 2 && fake.last.includes('나중에 생긴 부품'), fake.last);
  for (const text of ['', '{', 'null', '[]', '{"met":5}']) {
    fake.last = text;
    if (createRoster(fake(), all).count()) ok(`망가진 기록 ${text}`, false);
  }
  const blocked = createRoster(null, all);
  ok('저장이 막혀 있어도 이번 방문 동안은 모인다', blocked.meet('button') && blocked.count() === 1);
}

console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
