// 네 번째 장면의 연기 검사. 화면 없이 계산만 돌린다.
import { barAt, buildRoom, ROOM, START } from '../src/scene/price.js';
import { createUnion, FOUND } from '../src/scene/union.js';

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
        key = `${w === union.hero ? '주인공' : '셋'} ${w.state}`;
      worst[key] = Math.max(worst[key] ?? 0, far);
    });
  }
}
function start() {
  const union = createUnion(),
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

{
  const u = start();
  u.seconds(3);
  ok(
    '월간일 때는 셋이 앉아 쉰다',
    u.lifters.every(w => w.state === 'sit' && !w.h),
  );
  u.on('term', true);
  u.seconds(3.2);
  ok(
    '연간으로 바꾸면 셋이 판을 들어 올린다',
    u.lifters.every(w => w.h > 0.9),
    u.lifters.map(w => w.h.toFixed(2)).join(),
  );
  ok('막대는 어깨보다 높이 올라간다', barAt(1) > 0.55);
  u.on('term', false);
  u.seconds(4);
  ok(
    '월간으로 되돌리면 내려놓는다',
    u.lifters.every(w => !w.h),
  );
  ok('손을 놓자마자 헐떡인다', u.states.has('pant'));
}
{
  const u = start();
  u.seconds(1);
  u.on('more');
  let top = 0;
  u.seconds(0.6, () => (top = Math.max(top, u.count)));
  ok('사람을 늘리면 바퀴가 한 칸 돈다', top > 0.9, top.toFixed(2));
  u.seconds(5);
  ok('주인공이 0으로 되돌린다', u.count < 0.2 && u.hero.state === 'hold', `${u.count.toFixed(2)} ${u.hero.state}`);
  for (let i = 0; i < 12; i++) (u.on('more'), u.seconds(0.1));
  ok('아무리 눌러도 바퀴의 끝을 넘지 않는다', u.count <= 5.2, u.count.toFixed(2));
  u.on('less');
  u.seconds(0.5);
  u.seconds(14);
  ok('많이 돌려도 끝은 제자리다', u.count < 0.2 || u.mode !== 'work', u.count.toFixed(2));
}
{
  // 한 번도 누르지 않아도 파업과 팻말을 접는 것을 본다
  const u = start();
  u.seconds(2);
  u.flipped();
  u.seconds(FOUND.up + 3);
  ok(
    '들키면 시키지 않은 판까지 들어 보인다',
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
  ok('뒤집고 15초 안에 파업한다', began && began < 9, began.toFixed(1));
  ok('손을 놓은 바퀴는 진짜 인원으로 간다', Math.abs(leak - START) < 0.2, leak.toFixed(2));
  ok('가장 먼저 돌아서는 것은 주인공이다', first === '주인공');
  ok('팻말을 접어 가방에 넣는다', u.folded === 2 && u.states.has('hero stow'));
  ok('다시 0이 되고 모두 자리로 돌아간다', u.mode === 'work' && u.count < 0.2 && u.lifters.every(w => w.state === 'sit'), u.lifters.map(w => w.state).join()); // prettier-ignore
}
{
  // 마구 눌러도 파업은 끝나고, 앞면이 고른 값으로 돌아온다
  const u = start();
  for (let i = 0; i < 160; i++) {
    u.on('term', i % 2 === 0);
    if (i % 3 === 0) u.on('more');
    if (i % 5 === 0) u.on('less');
    if (i % 7 === 0) u.on(i % 2 ? 'near' : 'leave');
    u.seconds(0.23);
  }
  ok('자꾸 누르면 파업한다', u.strikes > 0, u.strikes);
  u.on('leave');
  u.on('term', true);
  u.seconds(40, () => 0);
  let good = 0;
  u.seconds(60, () => (good += u.mode === 'work' && u.lifters.every(w => w.h > 0.4)));
  ok('가라앉으면 고른 값을 다시 들고 있다', good > 0, good);
}
{
  const far = Object.entries(worst).sort((a, b) => b[1] - a[1]);
  ok('손을 댄 것은 팔이 닿는 자리에 있다', far[0][1] <= 0.13, far.slice(0, 5).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')); // prettier-ignore
}
{
  const { patches, height } = buildRoom();
  ok('방의 면이 모두 빛 그림에 들어간다', patches.length > 500 && height <= 1024, `${patches.length}, ${height}`);
}
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
