// 없는 주소의 일꾼과, 다른 탭에 갔다 왔을 때의 연기. 화면 없이 계산만 돌린다.
import { ATLAS } from '../src/scene/shell.js';
import { createCrew } from '../src/scene/crew.js';
import { createHero } from '../src/scene/hero.js';
import { buildRoom, POST, ROOM } from '../src/scene/lost.js';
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

/* 길 잃은 일꾼 */
let w = createWanderer();
w.flipped();
const seen = new Set();
let around = 0,
  last = null,
  wide = 0;
run(w, 40, () => {
  seen.add(w.state);
  const a = Math.atan2(w.body.x - POST.x, w.body.z - POST.z);
  if (w.state === 'lap' && last !== null) around += Math.atan2(Math.sin(a - last), Math.cos(a - last));
  last = a;
  if (w.state === 'lap') wide = Math.max(wide, Math.abs(Math.hypot(w.body.x - POST.x, w.body.z - POST.z) - POST.r));
});
ok('길을 묻고, 읽고, 돌고, 한숨 쉰다', ['found', 'read', 'lap', 'again'].every(s => seen.has(s)), [...seen].join()); // prettier-ignore
ok('팻말을 한 바퀴 넘게 맴돈다', around > Math.PI * 2, (around / Math.PI / 2).toFixed(1));
ok('맴도는 길을 벗어나지 않는다', wide < 0.35, wide.toFixed(2));
ok('지도는 언제나 거꾸로다', Math.abs(w.map.roll - Math.PI) < Math.PI / 2 + 0.1, w.map.roll.toFixed(2));
w.on('point', { x: 2, z: 2.5 });
run(w, 5);
ok('누른 자리로 따라온다', Math.hypot(w.body.x - 2, w.body.z - 2.5) < 0.15);
w.on('near');
run(w, 4);
ok('단추에 다가오면 문을 두드린다', w.state === 'knock' && w.sounds.some(s => s.event === 'knock'), w.state);
w.on('open');
let upright = false,
  spent = 0;
while (!w.done && spent < 12) (run(w, 0.05, () => (upright ||= Math.abs(w.map.roll) < 0.1)), (spent += 0.05));
ok('문이 열리면 지도를 바로 들고 나간다', w.done && upright && spent < 7, `${spent.toFixed(1)}초`);

/* 거칠게 */
let leap = 0,
  out = 0,
  stuck = 0;
for (let seed = 1; seed <= 12; seed++) {
  const r = random(seed);
  w = createWanderer();
  if (r() < 0.5) w.flipped();
  for (let i = 0; i < 40; i++) {
    const name = ['point', 'point', 'near', 'leave', 'move'][Math.floor(r() * 5)];
    w.on(name, { x: r() * 16 - 8, z: r() * 5 });
    let was = [w.body.x, w.body.z];
    run(w, r() * 2, () => {
      leap = Math.max(leap, Math.hypot(w.body.x - was[0], w.body.z - was[1]));
      was = [w.body.x, w.body.z];
      if (w.body.x < ROOM.left + 0.3 || w.body.x > ROOM.right - 0.3 || w.body.z < 0.4 || !Number.isFinite(w.body.now.lean)) out++;
    });
  }
  w.on('open');
  run(w, 9);
  if (!w.done) stuck++;
}
ok('마구 눌러도 순간이동하거나 방을 벗어나지 않는다', leap < 0.05 && !out, `${leap.toFixed(3)} ${out}`);
ok('어느 때 문을 열어도 나간다', !stuck, stuck);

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

const { height, patches } = buildRoom();
ok('방의 겉면이 빛 그림에 다 들어간다', patches.length > 100 && height <= ATLAS, `${ATLAS}x${height}`);
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
