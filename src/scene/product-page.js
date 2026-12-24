// 두 번째 장면의 앞면: 화면을 채운 "1204". 숫자판과 오늘의 막대는 뒤의 세 사람이 움직이는 값을 그대로 따른다.
import { clamp } from '../util.js';
import { createCrew, dials } from './crew.js';
import { FALLEN, LOW } from './fallen.js';
import { kindOf } from './letters.js';
import { count as front } from './letters-front.js';
import { define } from './product.js';
import { LAYOUTS, MOST } from './product-letters.js';
import { furnishProduct } from './product-props.js';

export function createProduct(stage) {
  const section = document.querySelector('.product'),
    today = section.querySelector('#today'),
    bar = today.parentElement,
    button = section.querySelector('#order'),
    said = section.querySelector('.said'),
    // 숫자판. 일의 자리부터. 저마다 위와 아래의 고정된 장, 넘어가는 장의 앞과 뒤가 있다
    cards = [...section.querySelectorAll('.wheels > span')].reverse().map(el => {
      const [up, down, front, back] = el.querySelectorAll('b');
      return { up, down, front, back, was: null };
    }),
    // 구도마다 방이 따로 있다. 지금 것만 짓고, 화면을 돌리면 그때 다른 것을 짓는다
    defs = { wide: define('wide'), tall: define('tall') },
    sets = {},
    first = kindOf(innerWidth, innerHeight),
    asked = new Set([first]);
  let crew = createCrew(first),
    place = null, // 방의 원점과 길이 1의 px
    hold = null,
    timer = 0,
    ordered = 0,
    told = -1,
    high = -1,
    looked = 0; // 숫자판을 비추는 남은 시간
  // 넘어가는 장. d는 소수로 적은 숫자 하나
  function flap(card, d) {
    const n = Math.floor(d + 1e-4) % 10,
      f = Math.max(0, d - Math.floor(d + 1e-4)),
      key = `${n}${f.toFixed(3)}`;
    if (card.was === key) return;
    card.was = key;
    const moving = f > 0.002,
      next = (n + 1) % 10;
    for (const [side, digit] of [['up', moving ? next : n], ['down', n], ['front', n], ['back', next]]) card[side].firstChild.textContent = digit; // prettier-ignore
    card.front.style.visibility = card.back.style.visibility = moving ? '' : 'hidden';
    if (!moving) return;
    card.front.style.transform = `rotateX(${-180 * f}deg)`;
    card.back.style.transform = `rotateX(${180 - 180 * f}deg)`;
  }
  const page = {
    big: true, // 숫자가 화면만 하다. 머리글과 점이 자리를 비켜 준다
    def: defs[first],
    // 화면에 맞는 구도를 고른다. 아직 짓지 않은 방이면 true
    choose() {
      const kind = front.place();
      if (page.def === defs[kind]) return false;
      page.def = defs[kind];
      page.set = sets[kind];
      crew.fit(kind);
      high = -1;
      page.paint();
      return !asked.has(kind) && !!asked.add(kind);
    },
    keep(set) {
      sets[set.def.kind] = set;
      page.set = sets[page.def.kind];
    },
    furnish: furnishProduct,
    section,
    actor: crew,
    clock: '오전 11:30',
    scene:
      '페이지의 뒷면. 창으로 볕이 드는 작업장에서 나무 인형 세 명이 일합니다. 한 명은 줄을 당겨 오늘의 막대를 올리고, 한 명은 주문서에 도장을 찍고, 한 명은 숫자판을 넘깁니다',
    anchor() {
      const r = button.parentElement.getBoundingClientRect(),
        { x, y, w } = LAYOUTS[kindOf(innerWidth, innerHeight)].strokes.order,
        unit = r.width / w;
      place = { unit, x: r.left + r.width / 2 - x * unit, y: r.bottom + y * unit };
      return { ...place };
    },
    // 다가갔을 때 화면 가운데에 둘 자리와 주인공이 차지할 높이
    frame(wide) {
      const { hero } = crew,
        { ROPE, TABLE, CRANK } = page.def.place,
        up = hero.body.hop,
        busy = crew.orders > crew.stamped,
        turning = looked > 0 || (!busy && crew.orders <= crew.drawn && crew.orders > crew.counted);
      // 넓은 화면에서는 셋이 함께 보인다. 숫자가 넘어갈 때만 고개를 조금 든다
      if (wide) return { x: -2.3 + (hero.body.x - ROPE.x) * 0.15, y: turning ? 2.9 : 2.68, tall: 0.152 };
      // 좁은 화면에서는 주문이 지나가는 자리를 따라간다: 도장, 막대, 숫자판
      if (hold || crew.drag !== null) return { x: ROPE.x - 0.1, y: 1.35 + up * 0.3, tall: 0.15 };
      if (busy) return { x: TABLE.x - 0.2, y: TABLE.up + 1.35, tall: 0.14 };
      if (turning) return { x: CRANK.x + 0.85, y: CRANK.y, tall: 0.12 };
      return { x: clamp(hero.body.x, ROPE.x - 0.6, ROPE.x + 0.5), y: 1.3 + up * 0.3, tall: 0.15 };
    },
    flipped: () => crew.flipped(),
    step(dt) {
      const { counted } = crew;
      looked -= dt;
      crew.step(dt);
      if (crew.counted > counted) looked = 1.8;
    },
    // 몸짓과 사건이 내는 소리: 종류, 크기, 늦추는 시간. !가 붙은 것이 사건이다
    voices: {
      pack: ['cloth'],
      dash: ['gasp', 0.8],
      haul: ['hold', 0.8],
      hang: ['gasp'],
      dizzy: ['sigh', 0.8, 0.8],
      spill: ['fall', 0.8, 0.22],
      tie: ['cloth'],
      catch: ['paper', 0.6],
      start: ['gasp'],
      crank: ['hold', 0.6],
      'flap!': ['tap', 0.8],
      'land!': ['fall', 0.7],
      'stamp!': ['tap', 1.1],
      'bell!': ['bell'],
      'slip!': ['paper'],
      'found!': ['gasp'],
    },
    cast: () => [crew.hero, crew.clerk, crew.counter],
    hum: () => 1,
    paint() {
      if (Math.abs(crew.bar - high) > 2e-4) bar.style.setProperty('--h', (high = crew.bar).toFixed(4));
      const level = Math.round((crew.bar / MOST) * 100);
      if (level !== told) today.setAttribute('aria-valuenow', Math.min(100, (told = level)));
      dials(crew.count + crew.sag).forEach((d, i) => flap(cards[i], d));
      button.style.setProperty('--in', crew.push.toFixed(3));
      if (ordered && crew.counted >= ordered && crew.drawn >= ordered) {
        ordered = 0;
        said.textContent = '사람 없이 처리했습니다.';
        said.classList.add('on');
      }
    },
    near: () => crew.near,
    renew() {
      crew = page.actor = createCrew(page.def.kind);
      ordered = 0;
      said.classList.remove('on');
    },
    // 불이 꺼진 가게. 줄을 당기는 사람이 없어 오늘의 막대는 바닥까지 내려와 있다
    lie(on) {
      front.lie(on ? FALLEN.product[page.def.kind] : null);
      said.classList.remove('on');
      high = -1;
      if (on) bar.style.setProperty('--h', LOW);
    },
    demo(beat) {
      if ([12, 14, 15, 16].includes(beat)) button.click();
      if (beat === 24) (crew.on('grab'), crew.on('drag', 0.5));
      if (beat === 27) crew.on('drop');
    },
  };

  /* 주문 넣기 */
  button.addEventListener('click', () => {
    crew.on('order');
    ordered = crew.orders;
    said.classList.remove('on');
  });

  /* 오늘 막대 끌기. 앞면에서도 뒷면에서도, 키보드로도 된다 */
  const spotOf = e => (stage.now !== page ? null : stage.behind() ? page.set?.at(e) : { x: e.clientX, y: e.clientY }),
    rise = p => (place.y - p.y) / place.unit,
    onBar = (p, more = 0) => {
      const x = (place.x - p.x) / place.unit;
      return (
        Math.abs(x - page.def.place.TODAY.x) < page.def.place.TODAY.wide / 2 + 0.05 + more &&
        rise(p) > -0.2 - more &&
        rise(p) < crew.bar + 0.4 + more
      );
    },
    onOrder = p => {
      const r = button.getBoundingClientRect(),
        pad = place.unit * 0.15;
      return p.x > r.left - pad && p.x < r.right + pad && p.y > r.top - pad && p.y < r.bottom + pad;
    };
  addEventListener('pointerdown', e => {
    if (e.button || stage.now !== page) return;
    const back = stage.behind() && e.target === stage.canvas;
    if (!back && !today.contains(e.target)) return;
    const p = spotOf(e);
    if (!p) return;
    if (back && onOrder(p)) return stage.tap(e, () => button.click());
    if (back && !onBar(p, 0.1)) return;
    e.preventDefault();
    hold = { id: e.pointerId, off: rise(p) - crew.bar };
    crew.on('near');
    crew.on('grab');
    document.documentElement.classList.add('grabbing');
  });
  addEventListener('pointermove', e => {
    if (stage.now !== page) return;
    const p = spotOf(e);
    if (hold) {
      if (hold.id === e.pointerId && p) crew.on('drag', rise(p) - hold.off);
      return;
    }
    if (e.pointerType === 'touch') return;
    const close = !!p && onBar(p, crew.near ? 0.35 : 0.12);
    if (close !== crew.near) crew.on(close ? 'near' : 'leave');
    const hot = stage.behind() && p && e.target === stage.canvas && (onBar(p, 0.1) ? 'grab' : onOrder(p) ? 'pointer' : '');
    stage.canvas.style.cursor = hot || '';
  });
  const drop = e => {
    if (!hold || (e && hold.id !== e.pointerId)) return;
    hold = null;
    crew.on('drop');
    crew.on('leave');
    document.documentElement.classList.remove('grabbing');
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  addEventListener('blur', () => drop());
  today.addEventListener('keydown', e => {
    const way = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!way) return;
    e.preventDefault();
    e.stopPropagation();
    if (crew.drag === null) (crew.on('near'), crew.on('grab'));
    crew.on('drag', crew.drag + way * 0.22);
    clearTimeout(timer);
    timer = setTimeout(() => (crew.on('drop'), crew.on('leave')), 900);
  });
  page.letGo = () => {
    drop();
    stage.canvas.style.cursor = '';
    if (crew.near) crew.on('leave');
  };
  return page;
}
