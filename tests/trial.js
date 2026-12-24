// 세 번째 장면의 연기 검사. 화면 없이 계산만 돌린다.
import { createGang, FOUND } from '../src/scene/trial-crew.js';
import { buildRoom, cartAt, CELLS, DECK, TRACK } from '../src/scene/trial.js';

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
const WHO = ['hero', 'porter', 'pusher', 'holder'],
  worst = {};
// 손을 대기로 한 자리가 어깨에서 팔 길이 안에 있는가. 막 뻗는 동안은 세지 않는다
function reach(gang) {
  for (const name of WHO) {
    const w = gang[name],
      { body } = w,
      { turn, lean, shrug } = body.now,
      [s, c] = [Math.sin(turn), Math.cos(turn)],
      y = 0.178 + shrug,
      z = y * Math.sin(lean);
    w.hands.forEach((h, i) => {
      if (!h.used || h.k < 0.95 || w.t < 0.15) return;
      const x = i ? -0.118 : 0.118,
        far =
          Math.hypot(
            h.x - body.x - x * c - z * s,
            h.y - body.hip() - body.hop - body.up - y * Math.cos(lean),
            h.z - body.z + x * s - z * c,
          ) - 0.245,
        key = `${name} ${w.state}`;
      worst[key] = Math.max(worst[key] ?? 0, far);
    });
  }
}
function start() {
  const gang = createGang(),
    states = new Set();
  gang.seconds = (s, watch) => {
    for (let i = 0; i < s * 120; i++) {
      gang.step(1 / 120);
      for (const name of WHO) {
        const { body, state } = gang[name];
        states.add(`${name} ${state}`);
        if (![body.x, body.z, body.up, body.hop, ...Object.values(body.now)].every(Number.isFinite))
          throw new Error(`${name} ${state}: 숫자가 깨졌다`);
      }
      reach(gang);
      watch?.();
    }
  };
  gang.states = states;
  gang.word = () => gang.cells.map(c => c.tile?.ch ?? '').join('');
  return gang;
}

{
  const g = start();
  g.on('text', '안녕하세요반가워요!');
  g.seconds(25);
  ok('적은 글자가 그대로 끼워진다', g.word() === '안녕하세요반가워요!', g.word());
  ok(
    '다 끼우면 비뚤어진 것이 없다',
    g.cells.every(c => Math.abs(c.tile.tilt) < 0.05),
  );
  ok('한 번쯤 거꾸로 끼웠다가 고친다', g.states.has('hero huh'));
  g.on('text', '안녕');
  g.seconds(8);
  ok('지우면 뽑아낸다', g.word() === '안녕', g.word());
  g.on('text', '');
  g.seconds(6);
  ok('다 지우면 빈칸이 된다', g.word() === '');
}
{
  // 한글을 조합하는 동안 글자가 바뀌고, 마구 고쳐도 끝은 맞는다
  const g = start();
  for (let k = 0; k < 6; k++)
    for (const w of ['ㅇ', '아', '안', '안ㄴ', '안녀', '안녕', '안녕 여러분', '열 글자를 넘는 긴 말입니다', '바보']) {
      g.on('text', w);
      g.seconds(0.17);
    }
  g.on('text', '고마워요');
  g.seconds(20);
  ok('마구 고쳐도 마지막 글이 남는다', g.word() === '고마워요', g.word());
  ok('활자가 끝없이 쌓이지 않는다', g.tiles.length <= 26 + CELLS.count + 3, g.tiles.length);
}
{
  const g = start();
  g.on('grab');
  g.on('drag', 30);
  g.seconds(1.5);
  ok('손잡이가 끄는 자리로 간다', Math.abs(g.value - 30) < 1, g.value.toFixed(1));
  g.on('drop');
  let low = 100,
    high = 0;
  g.seconds(12, () => ((low = Math.min(low, g.value)), (high = Math.max(high, g.value))));
  ok(
    '놓은 값은 조금 밀려도 제자리로 돌아온다',
    Math.abs(g.value - 30) < 1 && low > 20 && high < 33,
    `${low.toFixed(0)}~${high.toFixed(0)}`,
  );
  ok('수레는 길을 벗어나지 않는다', g.cart <= TRACK.zero && g.cart >= TRACK.full && cartAt(0) === TRACK.zero);
}
{
  // 언제 치든, 동료를 일으키던 중이라도 오래 기다리게 하지 않는다
  let late = 0;
  for (let wait = 0; wait <= 24; wait += 0.5) {
    const g = start();
    g.seconds(1);
    g.flipped();
    g.seconds(wait);
    g.on('text', '안녕하세요');
    let t = 0;
    while (t < 20 && !g.cells.some(c => c.tile?.state === 'set')) (g.seconds(0.1), (t += 0.1));
    late = Math.max(late, t);
  }
  ok('뒤집고 언제 쳐도 첫 글자가 6.5초 안에 끼워진다', late < 6.5, `${late.toFixed(1)}초`);
}
{
  const g = start();
  g.on('text', '하나');
  g.seconds(6);
  g.on('grab');
  g.on('drag', 104);
  g.seconds(0.3);
  g.on('drag', 5);
  g.seconds(0.4);
  g.on('drag', 104);
  g.on('text', '하나둘셋');
  g.seconds(1);
  g.on('drop');
  ok('수레가 부딪히면 나르던 이가 떨어진다', g.states.has('porter fall'));
  ok('떨어진 채로도 밀린 글자를 던져 올린다', (g.seconds(6), g.states.has('porter toss')));
  g.seconds(16);
  ok('주인공이 하던 일을 멈추고 내려가 일으킨다', g.helped === 1 && g.states.has('hero offer') && g.states.has('hero pat'));
  ok('둘 다 발판으로 돌아온다', g.hero.body.up === DECK.y && g.porter.body.up === DECK.y);
  ok('밀린 글자도 마저 끼운다', g.word() === '하나둘셋', g.word());
}
{
  const g = start();
  g.on('check', true);
  g.seconds(1);
  const up = g.plate;
  let low = 9;
  g.seconds(30, () => (low = Math.min(low, g.plate)));
  ok('체크 표시를 들고, 오래 들면 처진다', up > 1.15 && low < 1.0, `${up.toFixed(2)} → ${low.toFixed(2)}`);
  g.on('check', false);
  g.seconds(2);
  ok('풀면 내린다', g.plate < 0.8);
}
{
  const g = start();
  g.seconds(20);
  g.flipped();
  g.seconds(FOUND.hide);
  ok('처음 들키면 굳는다', g.hero.state === 'rest' && g.porter.state === 'doze');
  g.seconds(25);
  ok('허둥대다 난 사고도 주인공이 수습한다', g.helped === 1);
}
for (const [key, far] of Object.entries(worst)) if (far > 0.13) ok(`손이 닿는다: ${key}`, false, far.toFixed(2));
ok('손을 댄 물건은 모두 팔이 닿는 데 있다', Math.max(...Object.values(worst)) <= 0.13);
{
  const { patches, height } = buildRoom();
  ok('방의 면이 모두 빛 그림에 들어간다', patches.length > 500 && height <= 1024, `${patches.length}, ${height}`);
}
console.log(failed ? `실패 ${failed}` : '모두 통과');
process.exit(failed ? 1 : 0);
