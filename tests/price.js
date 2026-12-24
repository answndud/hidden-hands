// 네 번째 장면의 연기 검사. 화면 없이 계산만 돌린다.
import { define } from '../src/scene/price.js';
import { LAYOUTS, PLACES, rollOf, START } from '../src/scene/price-letters.js';
import { barAt, createUnion, FOUND } from '../src/scene/union.js';

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
const worst = {};
// 손을 대기로 한 자리가 어깨에서 팔 길이 안에 있는가. 막 뻗는 동안은 세지 않는다
function reach(union) {
  for (const w of union.all) {
    const { body } = w,
      { turn, lean, shrug } = body.now,
      [s, c] = [Math.sin(turn), Math.cos(turn)],
      y = 0.178 + shrug,
      z = y * Math.sin(lean);
    w.hands.forEach((h, i) => {
      if (!h.used || h.k < 0.95 || w.t < 0.3) return;
      const x = i ? -0.118 : 0.118,
        far =
          Math.hypot(
            h.x - body.x - x * c - z * s,
            h.y - body.hip() - body.hop - body.up - y * Math.cos(lean),
            h.z - body.z + x * s - z * c,
          ) - 0.245,
        key = `${kind} ${w === union.hero ? '주인공' : '셋'} ${w.state}`;
      worst[key] = Math.max(worst[key] ?? 0, far);
    });
  }
}
let kind = 'wide';
// 구도마다 같은 이야기를 본다
const each = act => ['wide', 'tall'].forEach(k => ((kind = k), act()));
function start() {
  const union = createUnion(kind),
    { ROOM } = define(kind),
    states = new Set();
  union.seconds = (s, watch) => {
    for (let i = 0; i < s * 120; i++) {
      union.step(1 / 120);
      states.add(union.mode).add(`hero ${union.hero.state}`);
      for (const { body, state } of union.all) {
        states.add(state);
        if (![body.x, body.z, body.up, body.hop, union.count, ...Object.values(body.now)].every(Number.isFinite))
          throw new Error(`${state}: 숫자가 깨졌다`);
        if (body.x < ROOM.left || body.x > ROOM.right || body.z < 0 || body.z > ROOM.deep) throw new Error(`${state}: 방 밖으로 나갔다`);
      }
      reach(union);
      watch?.();
    }
  };
  union.states = states;
  return union;
}

each(() => {
  const u = start();
  u.seconds(3);
  ok(
    `${kind}: 월간일 때는 셋이 앉아 쉰다`,
    u.lifters.every(w => w.state === 'sit' && !w.h),
  );
  u.on('term', true);
  u.seconds(3.2);
  ok(
    `${kind}: 연간으로 바꾸면 셋이 판을 들어 올린다`,
    u.lifters.every(w => w.h > 0.9),
    u.lifters.map(w => w.h.toFixed(2)).join(),
  );
  ok(`${kind}: 지렛대는 어깨보다 높이 올라간다`, barAt(1, PLACES.wide.BOARD.row) > 0.55);
  u.on('term', false);
  u.seconds(4);
  ok(
    `${kind}: 월간으로 되돌리면 내려놓는다`,
    u.lifters.every(w => !w.h),
  );
  ok(`${kind}: 손을 놓자마자 헐떡인다`, u.states.has('pant'));
});
each(() => {
  const u = start();
  u.seconds(1);
  u.on('more');
  let top = 0;
  u.seconds(0.6, () => (top = Math.max(top, u.count)));
  ok(`${kind}: 사람을 늘리면 0이 한 사람만큼 기운다`, top > 0.9, top.toFixed(2));
  u.seconds(5);
  ok(`${kind}: 주인공이 0으로 되돌린다`, u.count < 0.2 && u.hero.state === 'hold', `${u.count.toFixed(2)} ${u.hero.state}`);
  for (let i = 0; i < 12; i++) (u.on('more'), u.seconds(0.1));
  ok(`${kind}: 아무리 눌러도 더 기울지 않는다`, u.count <= 5.2, u.count.toFixed(2));
  u.on('less');
  u.seconds(0.5);
  u.seconds(14);
  ok(`${kind}: 많이 기울여도 끝은 제자리다`, u.count < 0.2 || u.mode !== 'work', u.count.toFixed(2));
});
each(() => {
  // 한 번도 누르지 않아도 파업과 팻말을 접는 것을 본다
  const u = start();
  u.seconds(2);
  u.flipped();
  u.seconds(FOUND.up + 3);
  ok(
    `${kind}: 들키면 시키지 않은 판까지 들어 보인다`,
    u.lifters.every(w => w.h > 0.9),
  );
  let t = 0,
    began = 0,
    leak = 0,
    first = '';
  u.seconds(45, () => {
    t += 1 / 120;
    if (u.mode === 'strike' && !began) began = t;
    if (u.all.every(w => w.state === 'march')) leak = u.count;
    if (u.mode === 'back' && !first) first = u.all.find(w => !['march'].includes(w.state)) === u.hero ? '주인공' : '';
  });
  ok(`${kind}: 뒤집고 15초 안에 파업한다`, began && began < 9, began.toFixed(1));
  ok(`${kind}: 손을 놓은 0은 진짜 인원만큼 기운다`, Math.abs(leak - START) < 0.2, leak.toFixed(2));
  ok(`${kind}: 가장 먼저 돌아서는 것은 주인공이다`, first === '주인공');
  ok(`${kind}: 팻말을 접어 가방에 넣는다`, u.folded === 2 && u.states.has('hero stow'));
  ok(`${kind}: 다시 0이 되고 모두 자리로 돌아간다`, u.mode === 'work' && u.count < 0.2 && u.lifters.every(w => w.state === 'sit'), u.lifters.map(w => w.state).join()); // prettier-ignore
});
each(() => {
  // 마구 눌러도 파업은 끝나고, 앞면이 고른 값으로 돌아온다
  const u = start();
  for (let i = 0; i < 160; i++) {
    u.on('term', i % 2 === 0);
    if (i % 3 === 0) u.on('more');
    if (i % 5 === 0) u.on('less');
    if (i % 7 === 0) u.on(i % 2 ? 'near' : 'leave');
    u.seconds(0.23);
  }
  ok(`${kind}: 자꾸 누르면 파업한다`, u.strikes > 0, u.strikes);
  u.on('leave');
  u.on('term', true);
  u.seconds(40, () => 0);
  let good = 0;
  u.seconds(60, () => (good += u.mode === 'work' && u.lifters.every(w => w.h > 0.4)));
  ok(`${kind}: 가라앉으면 고른 값을 다시 들고 있다`, good > 0, good);
});
{
  const far = Object.entries(worst).sort((a, b) => b[1] - a[1]);
  ok('손을 댄 것은 팔이 닿는 자리에 있다', far[0][1] <= 0.13, far.slice(0, 5).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')); // prettier-ignore
}
{
  // 뒤집어 놓고 화면을 돌려도 하던 일이 이어진다
  kind = 'wide';
  const u = start();
  u.flipped();
  u.seconds(FOUND.up + 6);
  const before = [u.mode, u.hero.state, u.count];
  u.fit('tall');
  const moved = u.hero.body.up === PLACES.tall.base && u.lifters.every((w, i) => w.body.up === PLACES.tall.PLANS[i].up);
  ok('구도를 바꾸면 하던 일 그대로 자리만 옮긴다', moved && [u.mode, u.hero.state, u.count].join() === before.join(), before.join());
  kind = 'tall';
  u.seconds(40);
  ok('구도를 바꾼 뒤에도 파업이 끝난다', u.mode === 'work' && u.lifters.every(w => w.state === 'sit' || w.h > 0), u.mode);
}
for (const k of ['wide', 'tall']) {
  const { patches, height } = define(k).buildRoom(),
    { zero, more, less } = LAYOUTS[k].strokes,
    // 가장 많이 기울어도 0이 단추에 닿지 않는가: 기운 0에서 가장 오른쪽인 점
    { x, tilt } = rollOf(k, 5.2),
    right = zero.x + x + Math.sin(tilt) * (zero.h / 2 - zero.w / 2) + zero.w / 2;
  ok(`${k}: 방의 면이 모두 빛 그림에 들어간다`, patches.length > 500 && height <= 1100, `${patches.length}, ${height}`);
  ok(`${k}: 끝까지 기운 0이 단추에 닿지 않는다`, right < more.x - more.w / 2 && right < less.x - less.w / 2, right.toFixed(2));
}
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
