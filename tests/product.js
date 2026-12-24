// 두 번째 장면의 계산 검사. 브라우저 없이 끝난다: npm test
import { random } from '../src/util.js';
import { createCrew, dials, FOUND, START } from '../src/scene/crew.js';
import { define, PLACES, ROOMS, UP } from '../src/scene/product.js';
import { DAYS, LAYOUTS, MOST } from '../src/scene/product-letters.js';
import { ATLAS } from '../src/scene/shell.js';

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
const run = (crew, seconds, each) => {
  for (let t = 0; t < seconds; t += 1 / 120) {
    crew.step(1 / 120);
    each?.(t);
  }
};
const until = (crew, test, most = 30) => {
  let t = 0;
  while (!test() && t < most) (crew.step(1 / 120), (t += 1 / 120));
  return t;
};

/* 처음 들켰을 때 */
const c = createCrew();
c.flipped();
run(c, FOUND.stare - 0.1);
ok('들켰을 때 정적이 있다', [c.hero, c.clerk, c.counter].every(w => Math.abs(w.body.vx) + Math.abs(w.body.vz) < 0.01) && c.hero.state === 'lunch'); // prettier-ignore
const turned = [0, 0, 0];
run(c, 2.1, t => [c.hero, c.clerk, c.counter].forEach((w, i) => !turned[i] && Math.abs(w.body.now.turn + w.body.now.look) < 0.5 && w.body.now.nod < 0.2 && (turned[i] = t + 0.01))); // prettier-ignore
ok('셋이 차례로 이쪽을 돌아본다', turned[0] && turned[1] > turned[0] && turned[2] > turned[1], turned.map(t => t.toFixed(1)).join(' '));
let peak = 0;
run(c, 6, () => (peak = Math.max(peak, c.count)));
ok('일하는 척하다가 숫자를 잘못 올리고 되돌린다', peak > START + 0.9 && c.count === START, peak.toFixed(2));

/* 도시락은 절반을 남겨 가방에 넣는다 */
until(c, () => c.lunch.bag === 1, 60);
ok('도시락 두 개를 남겨 가방에 넣는다', c.lunch.left === 2 && c.lunch.bag === 1);
run(c, 20);
ok('남긴 것은 다시 꺼내 먹지 않는다', c.lunch.left === 2 && c.lunch.bag === 1);

/* 주문 하나가 세 사람을 거친다 */
const bar = c.bar;
let low = 9e9;
c.on('order');
const first = until(c, () => c.stamped === 1),
  counted = until(c, () => ((low = Math.min(low, c.count)), c.counted === 1 && c.drawn === 1));
ok('주문이 도장, 숫자, 막대를 차례로 거친다', c.count === START + 1 && c.bar > bar + 0.1, `${first.toFixed(1)}초, ${counted.toFixed(1)}초`);
ok('처음에는 숫자를 거꾸로 돌린다', low < START - 0.5, low.toFixed(2));
for (let i = 0; i < 6; i++) (c.on('order'), run(c, 0.2));
let over = 0;
const rush = until(c, () => ((over = Math.max(over, c.count)), c.counted === 7 && c.drawn === 7), 40);
ok('몰아서 넣어도 하나도 빠뜨리지 않는다', c.count === START + 7 && c.stamped === 7, `${rush.toFixed(1)}초`);

/* 막대를 끌면 */
c.on('near');
run(c, 1);
c.on('grab');
c.on('drag', 0.4);
let high = 0;
run(c, 1.2, () => (high = Math.max(high, c.hero.body.hop)));
ok('막대를 끌어내리면 주인공이 매달려 오른다', c.hero.state === 'hang' && high > 0.9 && Math.abs(c.bar - 0.4) < 0.02, high.toFixed(2));
c.on('drop');
run(c, 1.6);
ok('놓으면 떨어지고 막대가 돌아온다', c.hero.body.hop === 0 && c.bar > 1.4, `${c.hero.state} ${c.bar.toFixed(2)}`);
run(c, 3);
c.on('grab');
c.on('drag', 9);
run(c, 0.9);
ok('억지로 올리면 줄이 늘어져 엉덩방아를 찧는다', c.hero.state === 'spill' && c.slack > 0.1, c.slack.toFixed(2));
c.on('drop');
c.on('leave');
until(c, () => c.hero.state === 'lunch', 40);
ok('손을 떼면 줄을 묶고 앉는다', c.tied && c.hero.state === 'lunch');

/* 아무렇게나 */
const r = random(8),
  wild = createCrew();
let bad = '',
  far = 0,
  orders = 0;
for (let i = 0; i < 500; i++) {
  const name = ['near', 'leave', 'grab', 'drag', 'drag', 'drop', 'order'][Math.floor(r() * 7)];
  if (name !== 'drag' || wild.drag !== null) (wild.on(name, r() * 3), (orders += name === 'order'));
  if (r() < 0.05) wild.flipped();
  if (r() < 0.03) wild.fit(wild.kind === 'wide' ? 'tall' : 'wide'); // 화면을 돌린다
  run(wild, r() * 0.7, () => {
    for (const w of [wild.hero, wild.clerk, wild.counter]) {
      if ([w.body.x, w.body.z, w.body.hop, ...Object.values(w.body.now), wild.bar, wild.count].some(v => !Number.isFinite(v)))
        bad = w.state;
      if (w.body.x < ROOMS[wild.kind].left + 0.3 || w.body.x > ROOMS[wild.kind].right - 0.3 || w.body.z < 0.2 || w.body.z > 3.2) far++;
    }
    if (wild.bar < 0 || wild.bar > MOST + 0.2) bad = `막대 ${wild.bar}`;
  });
}
ok('아무렇게나 만져도 값이 깨지거나 방을 벗어나지 않는다', !bad && !far, `${bad} ${far}`);
wild.on('drop');
wild.on('leave');
run(wild, 120);
ok('마지막에는 모든 주문이 세어지고 쉬러 간다', wild.count === START + orders && wild.hero.state === 'lunch', `${wild.count - START}/${orders} ${wild.hero.state}/${wild.clerk.state}`); // prettier-ignore

/* 숫자판 */
const read = n => +dials(n).reverse().map(Math.round).join(''); // prettier-ignore
ok(
  '숫자판이 수를 그대로 보인다',
  [0, 9, 10, 1204, 1999, 2000].every(n => read(n) === n),
  dials(1209.5).join(' '),
);

/* 앞면의 구도: 획이 서로 겹치지 않고 글자 전체의 폭 안에 있다 */
for (const kind of ['wide', 'tall']) {
  const { strokes } = LAYOUTS[kind],
    list = Object.entries(strokes),
    half = kind === 'wide' ? 7.1 : 3.5,
    over = list.flatMap(([a, p], i) => list.slice(i + 1).filter(([, q]) => Math.abs(p.x - q.x) < (p.w + q.w) / 2 - 1e-6 && p.y < q.y + q.h - 1e-6 && q.y < p.y + p.h - 1e-6).map(([b]) => `${a}/${b}`)); // prettier-ignore
  ok(
    `${kind}: 숫자판 넷, 막대 일곱, 단추 하나가 겹치지 않는다`,
    list.length === 12 && DAYS.every(d => strokes[d]) && !over.length,
    over.join(),
  );
  ok(
    `${kind}: 획이 글자의 폭 안에 있다`,
    list.every(([, s]) => Math.abs(s.x) + s.w / 2 < half + 1e-6 && s.y >= 0),
  );

  /* 사람이 선 자리와 손이 닿는 자리 */
  const P = PLACES[kind],
    crew = createCrew(kind);
  crew.flipped();
  run(crew, 9);
  crew.on('order');
  let reach = 0,
    held = 0,
    snag = 0,
    low = 9,
    top = 0;
  until(crew, () => {
    for (const w of [crew.hero, crew.clerk, crew.counter])
      for (const h of w.hands) if (h.k > 0.95 && w.state !== 'catch') reach = Math.max(reach, Math.hypot(h.x - w.body.x, h.y - w.body.up - w.body.hop - 0.45, h.z - w.body.z)); // prettier-ignore
    if (crew.counter.hands[0].k > 0.95) held = Math.max(held, Math.abs(Math.hypot(crew.counter.hands[0].y - P.CRANK.y, crew.counter.hands[0].z - P.CRANK.z) - P.CRANK.r)); // prettier-ignore
    if (crew.snag > 0) ((snag += 1 / 120), (low = Math.min(low, crew.count % 1)), (top = Math.max(top, crew.count % 1)));
    return crew.counted && crew.drawn;
  });
  ok(`${kind}: 손이 닿는 곳만 만진다`, reach < 0.42, reach.toFixed(2));
  ok(`${kind}: 세는 이의 손이 손잡이를 놓치지 않는다`, held < 0.03, held.toFixed(3));
  ok(`${kind}: 숫자판이 반쯤 넘어가다 한 번 걸린다`, snag > 0.6 && low > 0.3 && top < 0.75, `${snag.toFixed(1)}초, ${low.toFixed(2)}`);
  ok(`${kind}: 접수하는 이는 자기 층에, 세는 이는 발판에 있다`, crew.clerk.body.up === (kind === 'tall' ? UP : 0) && Math.abs(crew.counter.body.up - P.LOFT.y) < 1e-6); // prettier-ignore

  /* 방 */
  const { patches, height, piles } = define(kind).buildRoom(),
    used = new Uint8Array(ATLAS * height);
  let clash = 0;
  for (const p of patches) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (used[(p.y + y) * ATLAS + p.x + x]++) clash++;
  ok(`${kind}: 빛 그림의 네모가 겹치지 않는다`, !clash && patches.every(p => p.y + p.h <= height));
  ok(`${kind}: 방의 재료가 스물다섯 가지 이하다`, Object.keys(piles).length <= 25, Object.keys(piles).length);
}
{
  // 졸 때는 일의 자리만 앞으로 처지고, 깨면 도로 선다
  const crew = createCrew();
  let sag = 0;
  run(crew, 12, () => (sag = Math.max(sag, crew.sag)));
  ok('졸면 일의 자리 판이 앞으로 처진다', sag > 0.08 && sag < 0.2 && crew.count === START, sag.toFixed(2));
  crew.on('order');
  until(crew, () => crew.counted === 1);
  ok('세고 나면 도로 선다', Math.abs(crew.sag) < 0.01, crew.sag.toFixed(3));
}

{
  // 언제 주문을 넣어도 막대와 숫자까지 간다
  let late = 0;
  for (let wait = 0; wait <= 20; wait += 0.5) {
    const crew = createCrew(),
      run = s => {
        for (let i = 0; i < s * 60; i++) crew.step(1 / 60);
      };
    run(1);
    crew.flipped();
    run(wait);
    crew.on('order');
    let t = 0;
    while (t < 30 && !(crew.drawn && crew.counted)) (run(0.1), (t += 0.1));
    late = Math.max(late, t);
  }
  ok('뒤집고 언제 주문을 넣어도 끝까지 처리된다', late < 14, `${late.toFixed(1)}초`);
}
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
