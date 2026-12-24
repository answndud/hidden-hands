// 없는 주소의 일꾼과, 다른 탭에 갔다 왔을 때의 연기. 화면 없이 계산만 돌린다.
import { ATLAS } from '../src/scene/shell.js';
import { createCrew } from '../src/scene/crew.js';
import { createHero } from '../src/scene/hero.js';
import { define } from '../src/scene/lost.js';
import { PLACES, RISE } from '../src/scene/lost-letters.js';
import { createSlack, OVER } from '../src/scene/slack.js';
import { createWanderer } from '../src/scene/wanderer.js';
import { random } from '../src/util.js';

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
const run = (who, seconds, each) => {
  for (let t = 0; t < seconds; t += 1 / 120) (who.step(1 / 120), each?.(t));
};

/* 길 잃은 일꾼. 두 구도에서 모두 본다 */
for (const kind of ['wide', 'tall']) {
  const { POST, DECK, KNOCK, LADDER } = PLACES[kind],
    { ROOM, buildRoom } = define(kind),
    is = (name, ...rest) => ok(`${kind} ${name}`, ...rest);
  let w = createWanderer(kind);
  w.flipped();
  const seen = new Set();
  let around = 0,
    last = null,
    far = 0,
    up = 0;
  run(w, 40, () => {
    seen.add(w.state);
    const a = Math.atan2(w.body.x - POST.x, w.body.z - POST.z);
    if (w.state === 'lap' && last !== null) around += Math.atan2(Math.sin(a - last), Math.cos(a - last));
    last = a;
    if (w.state === 'lap') far = Math.max(far, Math.abs(Math.hypot(w.body.x - POST.x, w.body.z - POST.z) - POST.r));
    up = Math.min(up, w.body.now.nod);
  });
  is('길을 묻고, 읽고, 돌고, 한숨 쉰다', ['found', 'read', 'lap', 'again'].every(s => seen.has(s)), [...seen].join()); // prettier-ignore
  is('팻말을 한 바퀴 넘게 맴돈다', around > Math.PI * 2, (around / Math.PI / 2).toFixed(1));
  is('맴도는 길을 벗어나지 않는다', far < 0.35, far.toFixed(2));
  is('지도는 언제나 거꾸로다', Math.abs(w.map.roll - Math.PI) < Math.PI / 2 + 0.1, w.map.roll.toFixed(2));
  is('문이 열리기 전에는 위를 보지 않는다', up > -0.25, up.toFixed(2));
  w.on('point', { x: LADDER.x - 0.9, z: 2.6 });
  run(w, 5);
  is('누른 자리로 따라온다', Math.hypot(w.body.x - LADDER.x + 0.9, w.body.z - 2.6) < 0.15);
  w.on('near');
  let shaken = 0,
    lifted = 0;
  run(w, 4, () => {
    shaken = Math.max(shaken, Math.abs(w.sway.strokes.nieun.y));
    lifted = Math.max(lifted, w.sway.strokes.mieum.y);
  });
  is('단추에 다가오면 맨 아래의 획을 세 번 두드린다', w.sounds.filter(s => s.event === 'knock').length === 3 && w.body.x > KNOCK[0] - 0.1 && w.body.x < KNOCK[1] + 0.1, w.state); // prettier-ignore
  is('앞면에서는 문이 아니라 ㄴ이 떨린다', shaken > 0.01 && shaken < 0.06 && lifted < 0.01, `${shaken.toFixed(3)} ${lifted}`);
  run(w, 6);
  is('두드리고 나면 다시 지도를 본다', w.state !== 'knock' && w.sway.strokes.nieun.y === 0, w.state);
  w.on('press');
  run(w, 0.4);
  is('누르고 있으면 문이 조금 들린다', w.sway.strokes.mieum.y > 0.05 && w.sway.strokes.mieum.y < 0.1);
  w.on('release');
  w.on('open');
  const at = {};
  let spent = 0,
    high = 0;
  while (!w.done && spent < 14) {
    run(w, 0.05, () => {
      if (Math.abs(w.map.roll) < 0.1) at.upright ??= spent;
      if (w.body.now.nod < -0.5 && !w.body.up) at.sees ??= spent;
      if (w.body.now.lean > 0.8 && !w.body.up) at.bows ??= spent;
      if (w.body.up) at.climbs ??= spent;
      high = Math.max(high, w.body.up);
    });
    spent += 0.05;
  }
  is('지도를 바로 들고, 위를 보고, 절하고, 올라간다', at.upright < at.sees && at.sees < at.bows && at.bows < at.climbs, JSON.stringify(at)); // prettier-ignore
  is('문이 다 열리고, 사다리 끝까지 올라 나간다', w.done && spent < 11 && high === DECK && w.sway.strokes.mieum.y === RISE, `${spent.toFixed(1)}초`); // prettier-ignore

  /* 거칠게 */
  let leap = 0,
    out = 0,
    stuck = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const r = random(seed);
    w = createWanderer(kind);
    if (r() < 0.5) w.flipped();
    for (let i = 0; i < 40; i++) {
      const name = ['point', 'point', 'near', 'leave', 'move', 'press', 'release'][Math.floor(r() * 7)];
      w.on(name, { x: r() * 16 - 8, z: r() * 5 });
      let was = [w.body.x, w.body.z];
      run(w, r() * 2, () => {
        leap = Math.max(leap, Math.hypot(w.body.x - was[0], w.body.z - was[1]));
        was = [w.body.x, w.body.z];
        if (w.body.x < ROOM.left + 0.3 || w.body.x > ROOM.right - 0.3 || w.body.z < 0.4 || !Number.isFinite(w.body.now.lean)) out++;
      });
    }
    w.on('open');
    run(w, 12);
    if (!w.done) stuck++;
  }
  is('마구 눌러도 순간이동하거나 방을 벗어나지 않는다', leap < 0.05 && !out, `${leap.toFixed(3)} ${out}`);
  is('어느 때 문을 열어도 나간다', !stuck, stuck);
  // 화면을 돌렸다
  w = createWanderer(kind);
  run(w, 9);
  w.fit(kind === 'wide' ? 'tall' : 'wide');
  const other = PLACES[kind === 'wide' ? 'tall' : 'wide'];
  is('화면을 돌리면 새 방의 팻말 곁에 선다', Math.abs(Math.hypot(w.body.x - other.POST.x, w.body.z - other.POST.z) - other.POST.r) < 0.01);
  w.on('open');
  w.fit(kind);
  run(w, 12);
  is('나가는 중에 돌려도 나간다', w.done);
  const { height, patches } = buildRoom();
  is('방의 겉면이 빛 그림에 다 들어간다', patches.length > 100 && height <= ATLAS, `${ATLAS}x${height}`);
}

/* 다른 탭에 갔다 오기 */
for (const [name, make, cast] of [
  ['첫 화면', createHero, a => [a]],
  ['둘째 화면', createCrew, a => [a.hero, a.clerk, a.counter]],
]) {
  const a = make();
  a.flipped();
  run(a, 15);
  const slack = createSlack(),
    people = cast(a),
    before = people.map(p => [p.body.x, p.body.z, p.state]);
  ok(`${name}: 쉰다`, slack.start(people));
  run(slack, OVER + 0.1);
  ok(`${name}: 끝나면 자리와 하던 일이 그대로다`, !slack.busy && people.every((p, i) => p.body.x === before[i][0] && p.body.z === before[i][1] && p.state === before[i][2])); // prettier-ignore
  slack.start(people);
  run(slack, 1);
  slack.cancel();
  ok(`${name}: 도중에 그만둬도 하던 자세다`, !slack.busy && people.every(p => p.body.now.y > 0.05));
}

console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
