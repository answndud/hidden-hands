// 세 번째 장면의 연기 검사. 화면 없이 계산만 돌린다.
import { createGang, FOUND } from '../src/scene/trial-crew.js';
import { LAYOUTS, PLACES, SAMPLE } from '../src/scene/trial-letters.js';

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
function start(kind = 'wide') {
  const gang = createGang(kind),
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
      gang.most = Math.max(gang.most ?? 0, gang.tiles.length);
      watch?.();
    }
  };
  gang.states = states;
  gang.word = () => gang.cells.map(c => c.tile?.ch ?? '').join('');
  return gang;
}

{
  const g = start();
  g.on('text', '안녕하세요');
  g.seconds(14);
  ok('적은 글자가 그대로 끼워진다', g.word() === '안녕하세요', g.word());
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
    for (const w of ['ㅇ', '아', '안', '안ㄴ', '안녀', '안녕', '안녕 여러분', '다섯 자를 넘는 긴 말', '바보']) {
      g.on('text', w);
      g.seconds(0.17);
    }
  g.on('text', '고마워요');
  g.seconds(20);
  ok('마구 고쳐도 마지막 글이 남는다', g.word() === '고마워요', g.word());
  ok('글자판이 끝없이 쌓이지 않는다', g.most <= 14, g.most);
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
  const { zero, full } = PLACES.wide.TRACK;
  ok('수레는 길을 벗어나지 않는다', g.cart <= zero && g.cart >= full);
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
    while (t < 20 && !g.cells.some(c => c.tile?.state === 'set' && c.tile.id > 0)) (g.seconds(0.1), (t += 0.1));
    late = Math.max(late, t);
  }
  ok('뒤집고 언제 쳐도 첫 글자가 6.5초 안에 끼워진다', late < 6.5, `${late.toFixed(1)}초`);
  // 한 글자만 쳐도 마찬가지다. 보기 글이 걸려 있는 칸도 밀린 일로 친다
  let one = 0;
  for (let wait = 0; wait <= 24; wait += 0.5) {
    const g = start();
    g.seconds(1);
    g.flipped();
    g.seconds(wait);
    g.on('text', '하');
    let t = 0;
    while (t < 20 && !g.shown(0).set) (g.seconds(0.1), (t += 0.1));
    one = Math.max(one, t);
  }
  ok('한 글자만 쳐도 8초 안에 선다', one < 8, `${one.toFixed(1)}초`);
}
{
  const g = start();
  g.on('text', '하나');
  g.seconds(6);
  g.on('grab');
  g.on('drag', 104);
  g.seconds(0.6);
  g.on('drag', 5);
  g.seconds(0.6);
  g.on('drag', 104);
  g.on('text', '하나 둘셋');
  g.seconds(1);
  g.on('drop');
  ok('수레가 부딪히면 나르던 이가 떨어진다', g.states.has('porter fall'));
  ok('떨어진 채로도 밀린 글자를 던져 올린다', (g.seconds(6), g.states.has('porter toss')));
  g.seconds(26);
  ok('주인공이 하던 일을 멈추고 내려가 일으킨다', g.helped === 1 && g.states.has('hero offer') && g.states.has('hero pat'));
  ok(
    '둘 다 발판으로 돌아온다',
    [g.hero, g.porter].every(w => w.body.up === PLACES.wide.DECK.y),
  );
  ok('밀린 글자도 마저 끼운다', g.word() === '하나둘셋', g.word());
}
{
  const g = start();
  g.on('check', true);
  g.seconds(1);
  const up = g.plate;
  let low = 9;
  g.seconds(30, () => (low = Math.min(low, g.plate)));
  ok('체크 표시를 들고, 오래 들면 처진다', up > PLACES.wide.CHECK.y - 0.06 && low < up - 0.35, `${up.toFixed(2)} → ${low.toFixed(2)}`);
  g.on('check', false);
  g.seconds(2);
  ok('풀면 내린다', g.plate < PLACES.wide.CHECK.rest + 0.08);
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
for (const kind of ['wide', 'tall']) {
  const { strokes, row } = LAYOUTS[kind],
    list = Object.entries(strokes).map(([id, s]) => (id === 'level' ? [id, s.x - s.w / 2, s.x + s.w / 2, s.y + s.h / 2 - s.t, s.y + s.h / 2 + s.t] : [id, s.x - s.w / 2, s.x + s.w / 2, s.y, s.y + s.h])), // prettier-ignore
    hit = list.flatMap(([a, l, r, b, t], i) =>
      list
        .slice(i + 1)
        .filter(([, L, R, B, T]) => l < R - 0.01 && L < r - 0.01 && b < T - 0.01 && B < t - 0.01)
        .map(([c]) => `${a}/${c}`),
    );
  ok(`${kind}: 획이 서로 겹치지 않고 글자 줄이 화면의 폭을 채운다`, !hit.length && row.w === (kind === 'wide' ? 14.2 : 7), hit.join());

  const g = start(kind);
  ok(
    `${kind}: 처음에는 보기 글이 서 있다`,
    g.sample &&
      g.cells
        .map(c => c.tile?.ch ?? ' ')
        .join('')
        .trimEnd() === SAMPLE,
  );
  g.seconds(1);
  g.on('text', '안녕하세요');
  let t = 0;
  while (t < 20 && g.word() !== '안녕하세요') (g.seconds(0.1), (t += 0.1));
  ok(`${kind}: 다섯 글자를 10초 안에 끼운다`, t < 10, `${t.toFixed(1)}초`);
  let low = 0,
    high = 0;
  g.seconds(40, () => ((low = Math.max(low, ...g.cells.map((_, i) => g.shown(i).sag))), (high = Math.max(high, ...g.cells.map((_, i) => (g.placed > 6 ? 0 : Math.abs(g.shown(i).tilt))))))); // prettier-ignore
  while (g.hero.state !== 'rest' || g.cells.some((_, i) => g.shown(i).tilt)) if ((g.seconds(0.1), (t += 0.1)) > 60) break;
  ok(`${kind}: 가만히 두면 글자 하나가 처졌다가 돌아온다`, g.slips > 0 && low > 0.05 && t < 60, `${g.slips}번 ${low.toFixed(2)}`);
  g.on('grab');
  g.on('drag', 104);
  g.seconds(1.2);
  g.on('drag', 0);
  g.seconds(1.5);
  g.on('drop');
  g.on('check', true);
  g.seconds(30);
  ok(
    `${kind}: 떨어진 이를 일으켜 함께 올라온다`,
    g.helped > 0 && [g.hero, g.porter].every(w => w.body.up === PLACES[kind].DECK.y),
    g.helped,
  );
  ok(`${kind}: 수레와 표시를 맡은 이는 제 바닥에 있다`, g.pusher.body.up === PLACES[kind].base && g.holder.body.up === 0);
}
{
  // 화면을 돌리면 하던 일은 그대로이고 자리만 옮겨진다
  let broke = '';
  for (let wait = 0; wait < 12; wait += 1.3) {
    const g = start();
    g.on('text', '안녕하세요');
    g.on('grab');
    g.on('drag', 100);
    g.seconds(1.3);
    g.on('drop');
    g.seconds(wait);
    const value = g.value;
    g.fit('tall');
    const same = Math.abs(g.value - value) < 0.5;
    g.seconds(24);
    const { DECK, base } = PLACES.tall;
    if (
      !same ||
      g.word() !== '안녕하세요' ||
      ![g.hero, g.porter].every(w => [DECK.y, base, base + 0.2].some(y => Math.abs(w.body.up - y) < 0.3))
    )
      broke += `${wait.toFixed(1)} ${same} ${g.word()} ${g.hero.body.up} ${g.porter.body.up};`;
  }
  ok('화면을 돌려도 하던 일이 이어진다', !broke, broke);
}
ok('손을 댄 물건은 모두 팔이 닿는 데 있다', Math.max(...Object.values(worst)) <= 0.13);
console.log(failed ? `실패 ${failed}` : '모두 통과');
process.exit(failed ? 1 : 0);
