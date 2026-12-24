// 마지막 장면의 연기 검사. 화면 없이 계산만 돌린다.
import { createHomeward, FOUND } from '../src/scene/homeward.js';
import { define, PLACES } from '../src/scene/off.js';
import { depth, LAYOUTS, solid } from '../src/scene/off-letters.js';

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
const worst = {};
// 손을 대기로 한 자리가 어깨에서 팔 길이 안에 있는가. 막 뻗는 동안은 세지 않는다
function reach(night) {
  for (const w of night.all) {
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
        key = `${w === night.hero ? '주인공' : w.name} ${w.state}`;
      if (far > (worst[key]?.[0] ?? 0)) worst[key] = [far, w.t.toFixed(2)];
    });
  }
}
const play = (night, s, { seen = [], watch } = {}) => {
  const room = PLACES[night.kind].room;
  for (let i = 0; i < s * 120 - 1e-6; i++) {
    night.step(1 / 120);
    if (seen.at(-1) !== night.hero.state) seen.push(night.hero.state);
    for (const { body, state } of night.all) {
      if (![body.x, body.z, body.up, body.hop, ...Object.values(body.now)].every(Number.isFinite))
        throw new Error(`${state}: 숫자가 깨졌다`);
      if (body.x < room.left || body.x > room.right + 1.5 || body.z < 0 || body.z > room.deep)
        throw new Error(`${state}: 방 밖으로 나갔다 ${body.x.toFixed(2)} ${body.z.toFixed(2)}`);
    }
    reach(night);
    watch?.();
  }
  return seen;
};
const poses = n => JSON.stringify(n.sway.strokes, (k, v) => (typeof v === 'number' ? +v.toFixed(5) : v)),
  ends = [];

for (const kind of ['wide', 'tall']) {
  const n = createHomeward(kind),
    said = (name, value, note) => ok(`${kind}: ${name}`, value, note),
    { strokes } = n.sway;
  n.flipped();
  let low = 0,
    lift = -9;
  play(n, FOUND.up + 1);
  play(n, 42, { watch: () => ((low = Math.min(low, strokes.bar.y)), (lift = Math.max(lift, strokes.bar.y))) });
  said('누르지 않으면 언제까지나 기다린다', n.hero.state === 'wait' && !n.off && n.lamp === 1);
  said('짐을 챙긴 세 사람도 함께 기다린다', n.pals.length === 3 && n.pals.every(p => p.state === 'wait'));
  said('힘에 부쳐 획이 처졌다가 돌아온다', low < -0.11 && low > -0.2 && lift > -0.01 && lift < 0.05, `${low.toFixed(3)} ${lift.toFixed(3)}`); // prettier-ignore
  n.on('near');
  play(n, 1);
  said('다가가면 버릇처럼 버틴다', n.hero.state === 'brace');
  n.on('press');
  let last = 0,
    jump = 0,
    speed = 0;
  play(n, 3, {
    watch() {
      jump = Math.max(jump, n.depth - last);
      last = n.depth;
      speed = Math.max(speed, Math.abs(n.hero.body.vz));
    },
  });
  said('획은 한 번에 튀지 않고 살며시 들어간다', n.depth === 1 && jump < 0.01, jump.toFixed(4));
  said('이번에는 나가떨어지지 않는다', speed < 1.2 && !n.hero.body.hop, speed.toFixed(2));
  // 결말의 차례
  const gone = [],
    seen = [],
    when = {};
  let time = 0,
    step = 0,
    was = null,
    deep = 0;
  play(n, 75, {
    seen,
    watch() {
      time += 1 / 120;
      n.all.forEach((w, i) => w.state === 'gone' && !gone.includes(i) && gone.push(i));
      if (n.low === 1) when.down ??= time;
      if (gone.length === 4) when.empty ??= time;
      if (n.fall > 0) when.fall ??= time;
      if (n.fall === 1) when.rest ??= time;
      if (n.done) when.done ??= time;
      // 어느 획도 순간에 튀지 않는다. 내려놓을 때부터 다 내려앉을 때까지
      const now = Object.entries(strokes).flatMap(([id, { x, y, tilt }]) => [x, y, (tilt * LAYOUTS[kind].strokes[id].w) / 2]);
      if (was) step = Math.max(step, ...now.map((v, i) => Math.abs(v - was[i])));
      was = now;
      if (!n.fall || Math.round(time * 120) % 12) return;
      const list = Object.entries(strokes).map(([id, p]) => solid(LAYOUTS[kind].strokes[id], p));
      list.forEach((a, i) => list.slice(i + 1).forEach(b => (deep = Math.max(deep, ...a.flatMap(p => b.map(q => depth(p, q)))))));
    },
  });
  said('불이 꺼지고 달빛이 든다', n.off && !n.lamp && n.moon === 1);
  said('내려놓고, 이쪽을 보고, 가방을 메고, 그림을 떼어 품고, 나간다', seen.join() === 'sink,dark,lower,see,bag,climb,reach,leap,show,tuck,walk,last,gone' && n.picture.kept && n.bag === 1, seen.join()); // prettier-ignore
  said('모두 떠나고 주인공이 마지막이다', gone.length === 4 && gone[3] === 0, gone.join());
  const quiet = when.fall - when.empty,
    long = when.rest - when.fall;
  said('획을 내려놓은 뒤에 나가고, 2초쯤 아무 일도 없다', when.down < when.empty && quiet > 1.8 && quiet < 2.6, quiet.toFixed(2));
  said('6초쯤 걸려 내려앉고, 조용히 보여 준 뒤 끝난다', long > 5.5 && long < 7 && when.done - when.rest > 3, long.toFixed(2));
  said('쿵 떨어지거나 튀지 않는다', step < 0.02, step.toFixed(4));
  said('내려앉는 내내 획이 서로 파고들지 않는다', deep < 0.01, deep.toFixed(4));
  const low1 = Math.min(...Object.entries(strokes).flatMap(([id, p]) => solid(LAYOUTS[kind].strokes[id], p).flat().map(v => v[1]))); // prettier-ignore
  said('다 내려앉으면 바닥에 닿아 있다', Math.abs(low1) < 0.01, low1.toFixed(3));
  ends.push([kind, poses(n)]);
  n.on('press');
  play(n, 1);
  said('끝난 뒤에 눌러도 아무 일이 없다', n.hero.state === 'gone' && n.done);
  n.reset();
  said('다시 켜면 글자가 모두 바로 선다', Object.values(strokes).every(({ x, y, tilt }) => Math.abs(x) + Math.abs(y) + Math.abs(tilt) < 1e-3)); // prettier-ignore
  play(n, 1);
  said('다시 켜면 처음으로 돌아온다', n.hero.state === 'wait' && n.lamp === 1 && !n.picture.held && !n.done && !n.bag);
  // 많이 건드린 사람: 다가갔다 떠나기를 되풀이하고 여러 번 누른다
  for (let i = 0; i < 9; i++) {
    n.on('near');
    play(n, 0.7);
    n.on('leave');
    play(n, 0.9);
  }
  for (let i = 0; i < 5; i++) (n.on('press'), play(n, 0.4));
  const again = play(n, 78);
  said('많이 괴롭힌 사람도 같은 결말을 본다', n.done && poses(n) === ends.at(-1)[1] && again.slice(-6).join() === seen.slice(-6).join()); // prettier-ignore
}
{
  const n = createHomeward();
  n.quick = true;
  n.on('press');
  play(n, 75);
  ok('동작 줄이기에서도 같은 자세로 끝난다', n.done && poses(n) === ends[0][1]);
  // 내려가는 도중에 화면을 돌려도 이야기가 이어진다
  n.reset();
  n.on('press');
  play(n, 24);
  n.fit('tall');
  play(n, 56);
  ok('도중에 화면을 돌려도 그 구도의 결말로 끝난다', n.done && poses(n) === ends[1][1]);
}
const far = Object.entries(worst).filter(([, [v]]) => v > 0.13);
ok('손을 대기로 한 자리에 팔이 닿는다', !far.length, far.map(([k, v]) => `${k} ${v[0].toFixed(2)} ${v[1]}`).join());
// 빛 그림의 자리는 물건의 수와 차례로 정해지므로, 선 방과 내려앉은 방이 같아야 한다
for (const kind of ['wide', 'tall']) {
  const stands = define(kind).buildRoom(),
    rests = define(kind).MOON.buildRoom(),
    same = stands.patches.length === rests.patches.length;
  ok(`${kind}: 방이 있고, 떼어 갈 그림은 방에 붙어 있지 않다`, stands.patches.length > 800 && !stands.piles.drawing);
  ok(`${kind}: 선 방과 내려앉은 방이 같은 조각으로 되어 있다`, same, `${stands.patches.length} ${rests.patches.length}`);
}
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
