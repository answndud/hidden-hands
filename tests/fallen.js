// 떠난 뒤의 가게와 다시 켠 아침의 계산 검사. 브라우저 없이 끝난다: npm test
import { FALLEN, KNOB, LOW, pile } from '../src/scene/fallen.js';
import { createHero, faceAt, ROPE } from '../src/scene/hero.js';
import { LAYOUTS as opening } from '../src/scene/letters.js';
import { depth } from '../src/scene/off-letters.js';
import { LAYOUTS as price } from '../src/scene/price-letters.js';
import { LAYOUTS as product } from '../src/scene/product-letters.js';
import { LAYOUTS as trial } from '../src/scene/trial-letters.js';

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};

/* ---------- 누운 자리 ---------- */
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], // prettier-ignore
  round = (cx, r, far = 0) =>
    Array.from({ length: 64 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 32;
      return [cx + r * Math.cos(a), r * Math.sin(a) + Math.sign(Math.sin(a)) * far];
    });
// 획을 볼록한 조각으로 나눈다. 가운데가 원점이다
function pieces({ w, h, t, s, kind, knob }) {
  const [x, y] = [w / 2, h / 2];
  if (kind === 'ring' || kind === 'zero') return [round(0, x, y - x)];
  if (kind === 'corner') return [box(-x, -y, x, t - y), box(-x, -y, s - x, y)];
  if (kind === 'level') return [box(-x, -y, x, y), round(knob, t)];
  return [box(-x, -y, x, y)];
}
const lay = (stroke, [dx, dy, tilt], thick = {}) =>
  pieces({ ...stroke, ...thick }).map(p =>
    p.map(([x, y]) => {
      const [c, s] = [Math.cos(tilt), Math.sin(tilt)]; // 시계 방향
      return [stroke.x + dx + x * c + y * s, stroke.y + (thick.h ?? stroke.h) / 2 + dy - x * s + y * c];
    }),
  );
const touch = (a, b) => Math.max(...a.flatMap(p => b.map(q => depth(p, q)))),
  bottom = a => Math.min(...a.flat().map(p => p[1]));
function check(name, kind, strokes, poses) {
  const ids = Object.keys(poses).filter(id => strokes[id]),
    // 세로의 "인"은 아래층에 있다
    base = id => (name === '무인' && kind === 'tall' && ['ieung', 'i', 'nieun'].includes(id) ? -7 : 0),
    list = ids.map(id => ({ id, base: base(id), at: lay(strokes[id], poses[id], id === 'today' ? { h: LOW } : id === 'level' ? { knob: KNOB[kind] } : {}) })), // prettier-ignore
    deep = [],
    loose = [];
  list.forEach((a, i) => {
    for (const b of list.slice(i + 1)) if (a.base === b.base && touch(a.at, b.at) > 0.04) deep.push(`${a.id}/${b.id} ${touch(a.at, b.at).toFixed(3)}`); // prettier-ignore
    // 조금 내리면 바닥이나 다른 획에 걸려야 한다. 걸리는 것이 없으면 떠 있는 것이다
    const down = a.at.map(p => p.map(([x, y]) => [x, y - 0.06]));
    if (bottom(down) > a.base && !list.some(b => b !== a && b.base === a.base && touch(down, b.at) > 0)) loose.push(a.id);
    if (bottom(a.at) < a.base - 0.05) deep.push(`${a.id}/바닥`);
  });
  const xs = list.flatMap(a => a.at.flat().map(p => p[0])),
    [left, right] = kind === 'tall' ? [-3.75, 3.75] : name === '무인' ? [-3.95, 11.15] : [-7.55, 7.55];
  ok(`${name} ${kind}: 누운 획이 서로 파고들지 않는다`, !deep.length, deep.join());
  ok(`${name} ${kind}: 떠 있는 획이 없다`, !loose.length, loose.join());
  ok(`${name} ${kind}: 화면 안에 누워 있다`, Math.min(...xs) > left && Math.max(...xs) < right, `${Math.min(...xs).toFixed(2)}~${Math.max(...xs).toFixed(2)}`); // prettier-ignore
}
for (const kind of ['wide', 'tall']) {
  check('무인', kind, opening[kind].strokes, FALLEN.opening[kind]);
  check('1204', kind, product[kind].strokes, FALLEN.product[kind]);
  check('0', kind, price[kind].strokes, FALLEN.price[kind]);
  // 몇 글자를 어떻게 적어 두었든 떠 있는 글자가 없다
  for (const word of ['아무말', '가', '가나다라마', '가 나 다', ' 가 나']) {
    const { strokes } = trial[kind],
      letters = Array.from({ length: 5 }, (_, i) => word[i] ?? ' '),
      poses = pile(kind, strokes, letters);
    letters.forEach((ch, i) => ch.trim() || delete poses[`c${i}`]);
    check(`친 말 "${word}"`, kind, strokes, poses);
  }
  for (const [name, layouts] of Object.entries({ opening, product, trial, price }))
    ok(`${name} ${kind}: 모든 획에 누울 자리가 있다`, Object.keys(layouts[kind].strokes).every(id => FALLEN[name][kind][id])); // prettier-ignore
}

/* ---------- 다시 켠 아침 ---------- */
// 손을 대기로 한 자리가 어깨에서 팔 길이 안에 있는가. night.js와 같은 셈이다
function reach(body) {
  const { turn, lean, shrug } = body.now,
    [s, c] = [Math.sin(turn), Math.cos(turn)],
    y = 0.178 + shrug,
    z = y * Math.sin(lean);
  return Math.max(
    0,
    ...(body.hands ?? []).map((h, i) => {
      if (!h || h.k < 0.95) return 0;
      const x = i ? -0.118 : 0.118;
      return Math.hypot(h.x - body.x - x * c - z * s, h.y - body.hip() - body.hop - body.up - y * Math.cos(lean), h.z - body.z + x * s - z * c) - 0.245; // prettier-ignore
    }),
  );
}
const off = ({ x, y, tilt }) => Math.abs(x) + Math.abs(y) + Math.abs(tilt) * 3;
for (const kind of ['wide', 'tall'])
  for (const poke of [false, true]) {
    const name = `${kind}${poke ? ' 조르면' : ''}`,
      hero = createHero(kind),
      seen = [],
      stood = {},
      heard = {},
      far = {};
    hero.arrive(true);
    hero.step(1 / 120);
    ok(`${name}: 불을 켠 순간에는 누운 그대로다`, Object.entries(hero.sway.strokes).every(([id, s]) => { const [x, y, tilt] = FALLEN.opening[kind][id]; return Math.abs(s.x - x) + Math.abs(s.y - y) + Math.abs(s.tilt - tilt) < 0.02; })); // prettier-ignore
    let t = 0,
      leap = 0,
      was = null,
      wild = 0;
    for (; t < 30 && (hero.heap || hero.state !== 'hold'); t += 1 / 120) {
      if (poke && Math.floor(t * 120) % 90 === 0) hero.on('press');
      hero.step(1 / 120);
      const { body } = hero;
      if (seen.at(-1) !== hero.state) seen.push(hero.state);
      if (hero.heap) {
        for (const id of ['i', 'ieung', 'bar']) if (hero.risen[id] > 0.995) stood[id] ??= t;
        far[hero.state] = Math.max(far[hero.state] ?? 0, hero.t > 0.3 ? reach(body) : 0);
      }
      for (const { event } of hero.sounds) heard[event] = (heard[event] ?? 0) + 1;
      hero.sounds.length = 0;
      if (was) leap = Math.max(leap, ...Object.entries(hero.sway.strokes).map(([id, s]) => Math.hypot(s.x - was[id].x, s.y - was[id].y) + Math.abs(s.tilt - was[id].tilt))); // prettier-ignore
      was = structuredClone(hero.sway.strokes);
      if (body.z < 0 || !Number.isFinite(body.x + body.z + body.hip())) wild++;
      if (poke && !hero.heap) break;
    }
    const order = Object.keys(stood).sort((a, b) => stood[a] - stood[b]);
    ok(`${name}: 사다리, 줄, 가로획의 차례로 일한다`, seen.join().startsWith('come,rope,under,push'), seen.join());
    ok(`${name}: ㅣ, ㅇ, "무"의 차례로 선다`, order.join() === 'i,ieung,bar', JSON.stringify(stood));
    ok(`${name}: 열여섯 초 안에 다 세운다`, stood.bar < 16, stood.bar?.toFixed(1));
    ok(`${name}: 획이 튀지 않는다`, leap < 0.06, leap.toFixed(3));
    ok(
      `${name}: 손이 줄과 획에 닿는다`,
      Object.values(far).every(v => v < 0.13),
      JSON.stringify(far),
    );
    ok(`${name}: 방 안에 있다`, !wild, wild);
    if (poke) continue;
    ok(
      `${name}: 다 서면 제자리다`,
      Object.values(hero.sway.strokes).every(s => off(s) < 0.2),
      JSON.stringify(hero.sway.strokes),
    );
    ok(`${name}: 줄은 걷혀 있다`, hero.slung === 1);
    ok(`${name}: 당기고 들고 내려놓는 소리가 난다`, heard.pull === 5 && heard.set === 2 && heard.raise === 3, JSON.stringify(heard));
  }
{
  const hero = createHero();
  hero.step(1 / 60);
  ok('처음 온 사람에게는 이미 서 있고 줄도 없다', !hero.heap && hero.slung === 1 && Object.values(hero.sway.strokes).every(s => off(s) < 0.2)); // prettier-ignore
  hero.arrive();
  ok('404에서 온 날에도 이미 서 있다', !hero.heap && hero.slung === 1);
  ok('줄은 획보다 앞에 있다', ROPE.z > faceAt(1));
}
console.log(failed ? `실패 ${failed}개` : '모두 통과');
process.exit(failed ? 1 : 0);
