// 일꾼들의 하루. 언제 딴짓을 하고, 언제 들키고, 언제 지치는지 정한다. 화면과 상관없는 계산만 한다.
//   한동안 손대지 않으면 하나둘 딴짓을 시작한다. 다시 움직이면 천천히 자리로 돌아가므로 빨리 뒤집을수록 많이 들킨다
//   연타하면 헉헉대고, 계속 괴롭히면 팻말을 들고 파업한다
//   점심에는 절반이 밥을 먹고, 밤에는 한 명이 라디오를 듣는다. 이들은 당당해서 들켜도 놀라지 않는다
import { pick } from './worker/leisure.js';

const QUIET = 8, // 이만큼(초) 조용하면 첫 일꾼이 딴짓을 시작한다
  SPREAD = 9, // 마지막 일꾼은 이만큼 늦다. 둘을 더해도 20초가 안 된다
  TIRED = 7, // 이만큼 연달아 시키면 헉헉댄다
  FED_UP = 15; // 이만큼이면 파업
const CALM = ['rest', 'sigh'],
  PASSIVE = ['near', 'leave', 'move', 'release'];

export const hoursAt = date => {
  const h = date.getHours();
  return h === 12 ? 'lunch' : h >= 22 || h < 6 ? 'night' : 'day';
};

// crews는 부품마다 { act, free, spec }. hours()는 지금이 낮, 점심, 밤 가운데 언제인지
export function createDay({ hours, eye }) {
  let crews = [],
    turn = 0,
    first = true,
    beat = 0;
  const lazy = ({ act }) => !!act.scene?.lazy && act.scene.seen === undefined;
  const idle = ({ act }, states = CALM) => !act.scene && !act.held && act.workers.every(w => states.includes(w.state ?? act.state));
  const start = (c, post) => {
    const { free, act } = c;
    act.caught({
      lazy: true,
      post: !!post,
      order: c.n,
      eye,
      toys: act.workers.map((w, i) => (post ? (i ? null : post) : free === true || free?.includes?.(i) ? pick(hours(), turn++) : null)),
    });
  };
  const notice = (c, late) => (c.act.scene.seen = c.act.scene.t + late);

  const day = { lazy };
  day.staff = list => {
    crews = list;
    let meal = 0;
    crews.forEach((c, i) => {
      Object.assign(c, { n: i * 3, wait: ((i * 17) % 35) / 35, still: 9, up: 0, tired: 0, late: new Map() });
      const { kind } = c.spec;
      c.eats = c.free === true && !['hold', 'board', 'theme'].includes(kind) && meal++ % 2 === 0;
      c.guards = i === 0;
    });
  };
  // 자리를 비우지 않고 당당히 쉬는 일
  const post = c => (hours() === 'lunch' && c.eats ? 'ramen' : hours() === 'night' && c.guards ? 'radio' : null);
  day.eats = c => post(c) === 'ramen';

  // 사건을 일꾼에게 전해도 되는가. 파업하는 동안에는 받아만 두었다가 끝나면 전한다
  day.takes = (c, name, value) => {
    if (PASSIVE.includes(name)) return true;
    c.still = 0;
    if (c.act.scene?.strike) {
      if (name !== 'press') c.late.set(name, value);
      return false;
    }
    c.tired++;
    return true;
  };
  // 막 뒤집혔다. order는 화면 가운데에서 가까운 차례로 늘어놓은 것
  day.flip = order => {
    let n = 0;
    for (const c of order) {
      const { scene, workers } = c.act;
      if (scene?.post && lazy(c) && (!first || post(c) === 'radio')) continue;
      if (first) c.act.caught({ first, order: n, eye, toys: lazy(c) ? scene.toys : null });
      else if (lazy(c)) notice(c, 1.05 + (n % 7) * 0.05);
      else if (!scene?.strike) c.act.caught({ first, order: n, eye });
      n += workers.length;
    }
    first = false;
  };
  // 창을 떠났거나 휴대폰을 엎어 두었다. 바로 딴짓을 시작한다
  day.alone = () => {
    for (const c of crews) if (idle(c) && !c.act.near) start(c, post(c));
  };
  // quiet는 마지막 손짓 뒤로 지난 시간, back은 뒷면을 보고 있는가
  day.step = (dt, { quiet, back }) => {
    const hurry = hours() === 'night' ? 0.5 : 1;
    beat += dt;
    for (const c of crews) {
      const { act } = c,
        on = post(c);
      c.still += dt;
      c.tired = Math.max(0, c.tired - dt * 0.8);
      if (c.tired < 1) c.panted = false;
      if (lazy(c)) {
        const { post: posted } = act.scene;
        if (act.near) notice(c, 0.05);
        else if (posted) {
          if (!on) notice(c, 0);
          else if (on === 'radio' && back && beat > 1.7) ((beat = 0), act.sounds.push('radio'));
        } else if (back && quiet < 0.3) notice(c, c.wait * 0.8);
        else if (quiet < 3 && (c.up += dt) > 5 + c.wait * 7) notice(c, 0);
        continue;
      }
      c.up = 0;
      if (!act.scene && c.late.size) {
        const late = [...c.late];
        c.late.clear();
        for (const [name, value] of late) act.on(name, value);
        continue;
      }
      if (
        c.free === true &&
        c.tired > FED_UP &&
        !act.scene &&
        !act.held &&
        act.workers.every(w => ['rest', 'sigh', 'tense', 'hit', 'push'].includes(w.state ?? act.state))
      ) {
        // prettier-ignore
        c.tired = 0;
        c.panted = true;
        act.caught({ strike: true, order: c.n, eye });
      } else if (c.tired > TIRED && !c.panted && c.still > 0.6 && idle(c, ['rest', 'sigh', 'tense', 'push'])) {
        c.panted = true;
        act.caught({ pant: true, order: c.n, eye });
        act.sounds.push('sigh');
      } else if (!act.near && idle(c)) {
        if (on ? c.still > 2.5 : quiet > (QUIET + (back ? 4 : 0) + c.wait * SPREAD) * hurry) start(c, on);
      }
    }
  };
  // 불을 끄고 모두 집에 간다. side(부품)는 걸어 나갈 쪽
  day.home = side => crews.forEach(c => (c.late.clear(), c.act.caught({ home: true, walk: side(c), order: c.n, eye })));
  day.back = () => crews.forEach(c => ((c.act.scene = null), (c.still = 0), (c.tired = 0)));
  return day;
}
