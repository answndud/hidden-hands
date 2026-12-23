// 연기 계산 검사. 브라우저 없이 Node만으로 1초 안팎에 끝난다: npm test
import { createAct, faceAt } from '../src/parts/button-act.js';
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

console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
