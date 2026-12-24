// 두 번째 장면의 앞면: 가게를 혼자 굴려 주는 운영 화면. 숫자와 막대는 뒤의 세 사람이 움직이는 값을 그대로 따른다.
import { clamp } from '../util.js';
import { createCrew, dials } from './crew.js';
import * as def from './product.js';
import { furnishProduct } from './product-props.js';

export function createProduct(stage) {
  const section = document.querySelector('.product'),
    board = section.querySelector('.board'),
    today = section.querySelector('#today'),
    button = section.querySelector('#order'),
    ticket = section.querySelector('.ticket'),
    said = section.querySelector('.said'),
    steps = [...section.querySelectorAll('.steps li')],
    strips = [...section.querySelectorAll('.wheels i')].reverse(); // 일의 자리부터
  let crew = createCrew(),
    place = null, // 판의 네모와 길이 1의 px
    hold = null,
    timer = 0,
    asked = 0,
    told = -1,
    shown = '',
    looked = 0; // 숫자 바퀴를 비추는 남은 시간
  const { BARS, TODAY } = def;
  const page = {
    def,
    furnish: furnishProduct,
    section,
    actor: crew,
    clock: '오전 11:30',
    scene:
      '페이지의 뒷면. 천창으로 볕이 드는 관제실에서 나무 인형 세 명이 일합니다. 한 명은 줄을 당겨 막대그래프를 올리고, 한 명은 주문서에 도장을 찍고, 한 명은 숫자 바퀴를 돌립니다',
    anchor() {
      const r = board.getBoundingClientRect(),
        unit = r.width / 9.6;
      place = { left: r.left, top: r.top, width: r.width, height: r.height, unit, x: r.left + r.width / 2, y: r.bottom + unit * 0.72 };
      return { x: place.x, y: place.y, unit };
    },
    spot: () => place,
    frame: wide => {
      const { hero } = crew,
        up = hero.body.hop;
      if (wide) return { x: clamp(-0.12 + (hero.body.x + 0.95) * 0.15, -0.4, 0.2), y: 2.02 + up * 0.1, tall: 0.158 };
      // 좁은 화면에서는 주문이 지나가는 자리를 따라간다: 도장, 막대, 숫자 바퀴
      if (hold || crew.drag !== null) return { x: -1.3, y: 1.55 + up * 0.55, tall: 0.145 };
      if (crew.orders > crew.stamped) return { x: -3.1, y: 1.75, tall: 0.13 };
      if (looked > 0 || (crew.orders <= crew.drawn && crew.orders > crew.counted)) return { x: 2.95, y: 2.55, tall: 0.125 };
      return { x: clamp(hero.body.x, -1.7, -0.6), y: 1.55 + up * 0.55, tall: 0.145 };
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
      'land!': ['fall', 0.7],
      'stamp!': ['tap', 1.1],
      'bell!': ['bell'],
      'slip!': ['paper'],
      'found!': ['gasp'],
    },
    cast: () => [crew.hero, crew.clerk, crew.counter],
    hum: () => 1,
    paint() {
      section.style.setProperty('--bar', crew.bar.toFixed(4));
      const level = Math.round((crew.bar / BARS.most) * 100);
      if (level !== told) today.setAttribute('aria-valuenow', Math.min(100, (told = level)));
      dials(crew.count).forEach((d, i) => (strips[i].style.transform = `translateY(${(-d * 100) / 11}%)`));
      const state = !asked ? -1 : crew.counted >= asked && crew.drawn >= asked ? 3 : crew.stamped >= asked ? 1 : 0,
        key = `${state}${crew.counted >= asked}${crew.drawn >= asked}`;
      if (key === shown) return;
      shown = key;
      const done = [crew.stamped >= asked, crew.counted >= asked, crew.drawn >= asked];
      steps.forEach((li, i) => li.classList.toggle('on', asked > 0 && done[i]));
      if (state === 3) {
        said.textContent = '사람 없이 처리했습니다.';
        said.classList.add('on');
      }
    },
    near: () => crew.near,
    renew() {
      crew = page.actor = createCrew();
      asked = 0;
      shown = '';
      said.classList.remove('on');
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
    asked = crew.orders;
    said.classList.remove('on');
    // 주문서가 구멍으로 빨려 들어가고 새 종이가 나온다
    ticket.classList.remove('in');
    void ticket.offsetWidth;
    ticket.classList.add('in');
  });

  /* 오늘 막대 끌기. 앞면에서도 뒷면에서도, 키보드로도 된다 */
  const spotOf = e => (stage.now !== page ? null : stage.behind() ? page.set?.at(e) : { x: e.clientX, y: e.clientY }),
    high = p => (place.y - p.y) / place.unit - BARS.base,
    onBar = (p, more = 0) => {
      const x = (place.x - p.x) / place.unit;
      return Math.abs(x - TODAY.x) < TODAY.wide / 2 + 0.1 + more && high(p) > -0.35 - more && high(p) < crew.bar + 0.45 + more;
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
    hold = { id: e.pointerId, off: high(p) - crew.bar };
    crew.on('near');
    crew.on('grab');
    document.documentElement.classList.add('grabbing');
  });
  addEventListener('pointermove', e => {
    if (stage.now !== page) return;
    const p = spotOf(e);
    if (hold) {
      if (hold.id === e.pointerId && p) crew.on('drag', high(p) - hold.off);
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
