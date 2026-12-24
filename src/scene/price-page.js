// 네 번째 장면의 앞면: 화면만 한 0과 요금판. 0의 기울기와 사람 수, 값은 뒤에서 붙들고 있는 만큼만 맞는다.
import { clamp } from '../util.js';
import { FALLEN } from './fallen.js';
import { kindOf } from './letters.js';
import { price as front } from './letters-front.js';
import { define } from './price.js';
import { LAYOUTS, rollOf } from './price-letters.js';
import { furnishPrice } from './price-props.js';
import { createUnion } from './union.js';

export function createPrice(stage) {
  const section = document.querySelector('.price'),
    term = section.querySelector('#term'),
    more = section.querySelector('#more'),
    less = section.querySelector('#less'),
    people = section.querySelector('#people'),
    number = section.querySelector('.zero b'),
    prices = [...section.querySelectorAll('.cost i')],
    said = section.querySelector('.said'),
    // 구도마다 방이 따로 있다. 지금 것만 짓고, 화면을 돌리면 그때 다른 것을 짓는다
    defs = { wide: define('wide'), tall: define('tall') },
    sets = {},
    first = kindOf(innerWidth, innerHeight),
    asked = new Set([first]);
  let union = createUnion(first),
    place = null, // 방의 원점과 길이 1의 px
    told = '',
    mode = '',
    year = 0, // 앞면의 흰 판이 연간 쪽으로 간 정도
    looked = 0; // 요금판을 비추는 남은 시간
  const page = {
    big: true, // 글자가 화면만 하다. 머리글과 점이 자리를 비켜 준다
    def: defs[first],
    // 화면에 맞는 구도를 고른다. 아직 짓지 않은 방이면 true
    choose() {
      const kind = front.place();
      if (page.def === defs[kind]) return false;
      page.def = defs[kind];
      page.set = sets[kind];
      union.fit(kind);
      page.paint();
      return !asked.has(kind) && !!asked.add(kind);
    },
    keep(set) {
      sets[set.def.kind] = set;
      page.set = sets[page.def.kind];
    },
    furnish: furnishPrice,
    section,
    actor: union,
    clock: '오후 6:40',
    scene:
      '페이지의 뒷면. 붉은 저녁 해가 드는 작업장에서 지친 나무 인형 네 명이 일합니다. 세 명은 층층이 서서 지렛대로 요금판을 들어 올리고, 한 명은 구르려는 커다란 0을 몸으로 붙들고 있습니다. 때때로 그림 팻말을 들고 파업합니다',
    anchor() {
      const r = more.getBoundingClientRect(),
        { x, y, w } = LAYOUTS[kindOf(innerWidth, innerHeight)].strokes.more,
        unit = r.width / w;
      place = { unit, x: r.left + r.width / 2 - x * unit, y: r.bottom + y * unit };
      return { ...place };
    },
    // 다가갔을 때 화면 가운데에 둘 자리와 주인공이 차지할 높이
    frame(wide) {
      const { x } = union.hero.body,
        { base, BOARD } = page.def.place,
        // 파업하면 기운 0과 네 사람을 한꺼번에 본다. 팻말을 접을 때는 다시 다가간다
        out = union.mode === 'strike' && !['look', 'let'].includes(union.hero.state);
      if (page.def.kind === 'wide')
        return out
          ? { x: 0, y: 3.5, tall: 0.105 }
          : looked > 0
            ? { x: -1, y: 3.1, tall: 0.12 }
            : { x: 0.1, y: 3.35, tall: wide ? 0.128 : 0.12 };
      if (out) return { x: 0, y: base - 3.4, tall: 0.082 };
      if (looked > 0) return { x: BOARD.x + 0.3, y: 3.1, tall: 0.1 }; // 세 층의 요금판
      return { x: clamp(x - 0.3, -0.4, 0.4), y: base + 1.6, tall: 0.093 }; // 누를 것이 모두 보이게
    },
    flipped: () => union.flipped(),
    step(dt) {
      looked -= dt;
      union.step(dt);
      year += ((union.annual ? 1 : 0) - year) * Math.min(1, dt * 11);
    },
    // 몸짓과 사건이 내는 소리: 종류, 크기, 늦추는 시간. !가 붙은 것이 사건이다
    voices: {
      grab: ['metal', 0.35],
      lift: ['hold'],
      pant: ['sigh', 0.6, 0.3],
      sit: ['cloth', 0.7],
      haul: ['hold', 0.8, 0, 'tap'],
      spent: ['sigh'],
      let: ['sigh', 1, 0.3],
      fold: ['paper'],
      stow: ['cloth'],
      'clang!': ['metal'],
      'slip!': ['gasp', 0.8],
      'toss!': ['cloth'],
      'lean!': ['tap', 1.3],
      'found!': ['gasp'],
    },
    cast: () => union.all,
    hum: () => 0.55,
    paint() {
      const { count, push } = union;
      front.move({ zero: rollOf(page.def.kind, count) });
      union.lifters.forEach((who, i) => (prices[i].style.transform = `translateY(${(-who.h * 50).toFixed(2)}%)`));
      more.style.setProperty('--in', push[0].toFixed(3));
      less.style.setProperty('--in', push[1].toFixed(3));
      term.style.setProperty('--slide', year.toFixed(3));
      const now = String(Math.round(count));
      if (now !== told) {
        told = now;
        people.textContent = `필요한 사람 ${now}명`;
        number.textContent = `${now}명`;
      }
      if (union.mode === mode) return;
      mode = union.mode;
      if (mode === 'strike') said.textContent = '일시적인 오류입니다.\n사람은 없습니다.';
      said.classList.toggle('on', mode !== 'work');
    },
    near: () => union.near,
    renew() {
      union = page.actor = createUnion(page.def.kind);
      year = 0;
      term.setAttribute('aria-checked', false);
    },
    // 불이 꺼진 가게. 필요한 사람은 정말로 0명이 되었다
    lie(on) {
      front.lie(on ? FALLEN.price[page.def.kind] : null);
      said.classList.remove('on');
      told = mode = '';
      if (on) people.textContent = `필요한 사람 ${(number.textContent = '0명')}`;
    },
    demo(beat) {
      if ([4, 12, 18].includes(beat)) term.click();
      if ([14, 15, 22].includes(beat)) more.click();
    },
  };

  term.addEventListener('click', () => {
    const on = term.getAttribute('aria-checked') !== 'true';
    term.setAttribute('aria-checked', on);
    union.on('term', on);
    looked = 3.2;
  });
  more.addEventListener('click', () => (union.on('more'), (looked = 0)));
  less.addEventListener('click', () => (union.on('less'), (looked = 0)));

  /* 뒤에서도 파란 것은 모두 누를 수 있다 */
  const hitOf = e => {
    const p = stage.now !== page || !stage.behind() || e.target !== stage.canvas ? null : page.set?.at(e);
    if (!p) return null;
    const x = (p.x - place.x) / place.unit,
      y = (place.y - p.y) / place.unit,
      on = ({ x: cx, y: cy, w, h }) => Math.abs(x - cx) < w / 2 && y > cy && y < cy + h,
      { strokes } = LAYOUTS[page.def.kind];
    return on(strokes.more) ? more : on(strokes.less) ? less : on(strokes.term) ? term : null;
  };
  const near = on => on !== union.near && union.on(on ? 'near' : 'leave');
  addEventListener('pointerdown', e => {
    const hit = !e.button && hitOf(e);
    if (hit) stage.tap(e, () => hit.click());
  });
  addEventListener('pointermove', e => {
    if (stage.now !== page || e.pointerType === 'touch') return;
    if (!stage.behind()) return near([more, less, term].some(b => b.contains(e.target)));
    const hit = hitOf(e);
    stage.canvas.style.cursor = hit ? 'pointer' : '';
    near(!!hit);
  });
  page.letGo = () => {
    stage.canvas.style.cursor = '';
    near(false);
  };
  return page;
}
