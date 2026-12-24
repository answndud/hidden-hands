// 마지막 장면의 연기 검사. 화면 없이 계산만 돌린다.
import { createHomeward, FOUND } from '../src/scene/homeward.js';
import { buildRoom, ROOM } from '../src/scene/night.js';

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
      worst[key] = Math.max(worst[key] ?? 0, far);
    });
  }
}
const play = (night, s, { watched = true, seen = new Set(), watch } = {}) => {
  for (let i = 0; i < s * 120; i++) {
    night.step(1 / 120, watched);
    seen.add(night.hero.state);
    for (const { body, state } of night.all) {
      if (![body.x, body.z, body.up, body.hop, ...Object.values(body.now)].every(Number.isFinite))
        throw new Error(`${state}: 숫자가 깨졌다`);
      if (body.x < ROOM.left - 1.4 || body.x > ROOM.right || body.z < 0 || body.z > ROOM.deep)
        throw new Error(`${state}: 방 밖으로 나갔다`);
    }
    reach(night);
    watch?.();
  }
  return seen;
};

{
  const n = createHomeward();
  n.flipped();
  play(n, FOUND.up + 40);
  ok('누르지 않으면 언제까지나 기다린다', n.hero.state === 'wait' && !n.off && n.lamp === 1);
  ok('짐을 챙긴 세 사람도 함께 기다린다', n.pals.length === 3 && n.pals.every(p => p.state === 'wait'));
  n.on('near');
  play(n, 1);
  ok('다가가면 버릇처럼 버틴다', n.hero.state === 'brace');
  n.on('press');
  let last = 0,
    jump = 0,
    speed = 0;
  play(n, 3.4, {
    watch() {
      jump = Math.max(jump, n.depth - last);
      last = n.depth;
      speed = Math.max(speed, Math.abs(n.hero.body.vz));
    },
  });
  ok('단추는 한 번에 튀지 않고 살며시 들어간다', n.depth === 1 && jump < 0.01, jump.toFixed(4));
  ok('이번에는 나가떨어지지 않는다', speed < 1.2 && !n.hero.body.hop, speed.toFixed(2));
  const gone = [],
    seen = play(n, 60, { watch: () => n.all.forEach((w, i) => w.state === 'gone' && !gone.includes(i) && gone.push(i)) });
  ok('불이 꺼지고 달빛이 든다', n.off && !n.lamp && n.moon === 1);
  ok('이쪽을 보고, 그림을 떼어 품에 넣고, 가방을 든다', ['see', 'leap', 'show', 'tuck', 'bag', 'walk', 'last'].every(s => seen.has(s)) && n.picture.kept && n.bag === 1, [...seen].join()); // prettier-ignore
  ok('모두 떠나고 주인공이 마지막이다', gone.length === 4 && gone[3] === 0, gone.join());
  ok('빈 방을 보여 준 뒤 끝난다', n.done && n.empty > 9);
  n.on('press');
  play(n, 1);
  ok('끝난 뒤에 눌러도 아무 일이 없다', n.hero.state === 'gone' && n.done);
  n.reset();
  play(n, 1);
  ok('다시 켜면 처음으로 돌아온다', n.hero.state === 'wait' && n.lamp === 1 && !n.picture.held && !n.done);
}
{
  const n = createHomeward();
  n.on('press');
  play(n, 60, { watched: false });
  ok('앞에서 끄면, 뒤집어 볼 때까지 기다린다', n.off && n.hero.state === 'dark' && n.pals.every(p => p.state === 'wait'));
  play(n, 60);
  ok('뒤집으면 처음부터 볼 수 있다', n.done);
}
const far = Object.entries(worst).filter(([, v]) => v > 0.13);
ok('손을 대기로 한 자리에 팔이 닿는다', !far.length, far.map(([k, v]) => `${k} ${v.toFixed(2)}`).join());
{
  const { patches, piles } = buildRoom();
  ok('방에 문이 있고, 떼어 갈 그림은 방에 붙어 있지 않다', patches.length > 800 && !piles.drawing);
}
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
