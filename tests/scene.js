// 첫 장면의 계산 검사. 브라우저 없이 끝난다: npm test
import { ATLAS } from '../src/scene/shell.js';
import { BOARD, buildRoom, BUTTON } from '../src/scene/opening.js';
import { createHero, faceAt, FOUND } from '../src/scene/hero.js';
import { random } from '../src/util.js';

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
const run = (hero, seconds, each) => {
  for (let t = 0; t < seconds; t += 1 / 120) {
    hero.step(1 / 120);
    each?.(t);
  }
};
const shape = h => {
  const n = h.body.now;
  return [h.body.hip() * 2, n.lean, n.nod, n.shrug * 3, Math.cos(n.turn), h.body.z / 2, n.grip * 0.5, Math.abs(n.look) * 0.3];
};
const apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

/* 네 동작이 글과 얼굴 없이 구별되는가 */
const h = createHero();
h.flipped();
run(h, FOUND.notice - 0.1);
const frozen = [h.body.x, h.body.z];
ok('들켰을 때 정적이 있다', h.state === 'found' && Math.abs(h.body.now.look - 1.15) < 0.1);
run(h, 1);
ok(
  '고개만 돌려 이쪽을 본다',
  Math.abs(h.body.now.look) < 0.2 && h.body.now.y < 0.16 && Math.hypot(h.body.x - frozen[0], h.body.z - frozen[1]) < 0.03,
);
run(h, 12);
ok('들킨 뒤에는 쉬는 자세로 돌아온다', h.state === 'lean', h.state);
const poses = { 쉼: shape(h) };
h.on('near');
run(h, 1);
poses.긴장 = shape(h);
h.on('press');
run(h, 0.15);
h.on('release');
run(h, 0.35);
poses.밀려남 = shape(h);
const flew = h.body.z;
run(h, 0.6);
poses.넘어짐 = shape(h);
ok('눌리면 멀리 나가떨어진다', flew > faceAt(0) + 0.9 && flew < 3, flew.toFixed(2));
ok('단추는 저절로 다 돌아오지 않는다', h.depth > 0.4, h.depth.toFixed(2));
let spent = 0;
while (h.state !== 'push' && spent < 9) (run(h, 0.05), (spent += 0.05));
run(h, 0.45);
poses.버팀 = shape(h);
while (h.depth > 0.03 && spent < 12) (run(h, 0.05), (spent += 0.05));
ok('일꾼이 밀어야 단추가 제자리로 온다', h.depth < 0.03, `${spent.toFixed(1)}초`);
h.on('leave');
while (h.state !== 'sigh' && spent < 20) (run(h, 0.05), (spent += 0.05));
run(h, 1.2);
poses.한숨 = shape(h);
const names = Object.keys(poses);
let least = [9, ''];
for (const a of names)
  for (const b of names) if (a < b && apart(poses[a], poses[b]) < least[0]) least = [apart(poses[a], poses[b]), `${a}/${b}`];
ok('여섯 자세가 서로 다르다', least[0] > 0.3, `${least[1]} ${least[0].toFixed(2)}`);

/* 눌린 횟수를 판에 적으러 간다 */
let reach = 9;
run(h, 12, () => h.chalked < h.presses && h.state === 'chalk' && (reach = Math.min(reach, Math.abs(h.body.x - BOARD.x))));
ok('혼자 남으면 판에 횟수를 적는다', h.chalked === h.presses && reach < 0.3, `${h.chalked}번, 판까지 ${reach.toFixed(2)}`);
run(h, 6);
ok('적고 나면 단추로 돌아온다', Math.abs(h.body.x) < 0.1, h.state);

/* 누르고 있으면 버티고, 아무렇게나 눌러도 망가지지 않는다 */
const held = createHero();
run(held, 0.2);
held.on('press');
run(held, 8);
ok('누르고 있는 동안에는 밀어도 꿈쩍하지 않는다', held.depth > 0.98 && held.state === 'push', held.state);
const r = random(5),
  wild = createHero();
let bad = '',
  most = 0;
for (let i = 0; i < 600; i++) {
  wild.on(['near', 'leave', 'press', 'release', 'move'][Math.floor(r() * 5)], { x: r() * 4 - 2, y: r() });
  if (r() < 0.05) wild.flipped();
  run(wild, r() * 0.8);
  const values = [wild.body.x, wild.body.z, wild.depth, ...Object.values(wild.body.now)];
  if (values.some(v => !Number.isFinite(v))) bad = wild.state;
  most = Math.max(most, wild.body.z);
}
ok('아무렇게나 눌러도 값이 깨지지 않고 방을 벗어나지 않는다', !bad && most < 3.2, `${bad} ${most.toFixed(2)}`);
wild.on('release');
wild.on('leave');
run(wild, 120);
ok(
  '마지막에는 언제나 단추를 받치러 돌아온다',
  ['lean', 'sit'].includes(wild.state) && wild.depth < 0.03 && wild.chalked === wild.presses,
  wild.state,
);

/* 404에서 길을 찾아 온 날 */
for (const poke of [false, true]) {
  const late = createHero(),
    dice = random(9);
  late.arrive();
  let leap = 0,
    was = [late.body.x, late.body.z, late.body.up],
    dropped = false;
  const watch = () => {
    const now = [late.body.x, late.body.z, late.body.up];
    leap = Math.max(leap, Math.hypot(...now.map((v, i) => v - was[i])));
    was = now;
    if (!late.bag && !late.body.up) dropped = true;
  };
  const from = late.body.up;
  for (let i = 0; i < 40; i++) {
    if (poke) late.on(['near', 'leave', 'press', 'release'][Math.floor(dice() * 4)]);
    if (poke && i === 5) late.flipped();
    run(late, 0.2, watch);
  }
  late.on('release');
  late.on('leave');
  run(late, 60, watch);
  const name = poke ? '출근하는 길에 마구 눌러도' : '출근하면';
  ok(`${name} 사다리를 내려와 가방을 놓고 단추를 받친다`, from > 4 && dropped && !late.body.up && late.depth < 0.03 && ['lean', 'sit', 'chalk', 'back'].includes(late.state), late.state); // prettier-ignore
  ok(`${name} 순간이동하지 않는다`, leap < 0.09, leap.toFixed(3));
}

/* 방 */
const { patches, height, piles } = buildRoom();
const used = new Uint8Array(ATLAS * height);
let clash = 0;
for (const p of patches) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (used[(p.y + y) * ATLAS + p.x + x]++) clash++;
ok('빛 그림의 네모가 겹치지 않는다', !clash && patches.every(p => p.y + p.h <= height));
ok('방의 재료가 스물다섯 가지 이하다', Object.keys(piles).length <= 25, Object.keys(piles).length);
ok('단추가 일꾼보다 작다', BUTTON.y + BUTTON.h < 1);

console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
