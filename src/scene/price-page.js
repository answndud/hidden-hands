// 네 번째 장면의 앞면: 요금표와 "사람 0명". 값과 사람 수는 뒤에서 붙들고 있는 만큼만 맞는다.
import { clamp } from '../util.js';
import * as def from './price.js';
import { furnishPrice } from './price-props.js';
import { createUnion } from './union.js';

export function createPrice(stage) {
  const section = document.querySelector('.price'),
    bench = section.querySelector('.bench'),
    term = section.querySelector('#term'),
    more = section.querySelector('#more'),
    less = section.querySelector('#less'),
    people = section.querySelector('#people'),
    strip = section.querySelector('.people i'),
    prices = [...section.querySelectorAll('.cost i')],
    said = section.querySelector('.said'),
    { BOARD, FLAG, PLANS, WHEEL } = def;
  let union = createUnion(),
    place = null,
    told = '',
    mode = '',
    looked = 0; // 요금판을 비추는 남은 시간
  const page = {
    def,
    furnish: furnishPrice,
    section,
    actor: union,
    clock: '오후 6:40',
    scene:
      '페이지의 뒷면. 붉은 저녁 해가 드는 작업장에서 지친 나무 인형 네 명이 일합니다. 세 명은 무거운 요금판을 들어 올리고, 한 명은 사람 수를 적은 바퀴를 0에 붙들고 있습니다. 때때로 그림 팻말을 들고 파업합니다',
    anchor() {
      const r = bench.getBoundingClientRect(),
        unit = r.width / 9.6;
      place = { left: r.left, top: r.top, width: r.width, height: r.height, unit, x: r.left + r.width / 2, y: r.bottom + unit * 0.72 };
      return { x: place.x, y: place.y, unit };
    },
    spot: () => place,
    frame: wide => {
      const { x } = union.hero.body,
        out = union.mode === 'work' && union.hero.state !== 'spent' ? 0 : 1;
      if (!wide && looked > 0) return { x: 1.45, y: 2.1, tall: 0.098 }; // 스위치와 요금판 석 장
      return wide
        ? out && looked <= 0
          ? { x: -0.95, y: 1.18, tall: 0.205 } // 파업하고 팻말을 접는 것을 가까이서 본다
          : { x: 0.2, y: 1.36, tall: 0.168 }
        : { x: clamp(x + 0.35 + out * 0.3, -3, 1), y: 1.45, tall: 0.14 };
    },
    flipped: () => union.flipped(),
    step(dt) {
      looked -= dt;
      union.step(dt);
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
      'found!': ['gasp'],
    },
    cast: () => union.all,
    hum: () => 0.55,
    paint() {
      strip.style.transform = `translateY(${(-union.count * 100) / 7}%)`;
      union.lifters.forEach((who, i) => (prices[i].style.transform = `translateY(${-who.h * 50}%)`));
      const now = String(Math.round(union.count));
      if (now !== told) people.textContent = `필요한 사람 ${(told = now)}명`;
      if (union.mode === mode) return;
      mode = union.mode;
      if (mode === 'strike') said.textContent = '일시적인 오류입니다. 사람은 없습니다.';
      said.classList.toggle('on', mode !== 'work');
    },
    near: () => union.near,
    renew() {
      union = page.actor = createUnion();
      term.setAttribute('aria-checked', false);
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
  more.addEventListener('click', () => union.on('more'));
  less.addEventListener('click', () => union.on('less'));

  /* 뒤에서도 화살표나 요금판, 바퀴를 누를 수 있다 */
  const roomOf = e => {
      const p = stage.now !== page || !stage.behind() || e.target !== stage.canvas ? null : page.set?.at(e);
      return p && { x: (place.x - p.x) / place.unit, y: (place.y - p.y) / place.unit };
    },
    onTerm = r =>
      (Math.abs(r.x - FLAG.x) < 1.7 && Math.abs(r.y - FLAG.y) < 0.4) ||
      (Math.abs(r.y - BOARD.y) < 0.8 && PLANS.some(x => Math.abs(r.x - x) < BOARD.wide / 2)),
    // 앞면의 단추가 비치는 자리
    onKnob = (r, el) => {
      const b = el.getBoundingClientRect(),
        x = (place.x - b.left - b.width / 2) / place.unit,
        y = (place.y - b.top - b.height / 2) / place.unit;
      return Math.hypot(r.x - x, r.y - y) < b.width / place.unit / 2 + 0.05;
    },
    onWheel = r => Math.abs(r.x - WHEEL.x) < WHEEL.wide / 2 + 0.15 && Math.abs(r.y - WHEEL.y) < WHEEL.r + 0.1;
  const near = on => on !== union.near && union.on(on ? 'near' : 'leave');
  addEventListener('pointerdown', e => {
    const r = !e.button && roomOf(e);
    if (!r) return;
    const hit = onKnob(r, less) ? less : onWheel(r) || onKnob(r, more) ? more : onTerm(r) ? term : null;
    if (hit) stage.tap(e, () => hit.click());
  });
  addEventListener('pointermove', e => {
    if (stage.now !== page || e.pointerType === 'touch') return;
    if (!stage.behind()) return near(more.contains(e.target) || term.contains(e.target));
    const r = roomOf(e),
      hot = !!r && (onWheel(r) || onTerm(r) || onKnob(r, more) || onKnob(r, less));
    stage.canvas.style.cursor = hot ? 'pointer' : '';
    near(hot);
  });
  page.letGo = () => {
    stage.canvas.style.cursor = '';
    near(false);
  };
  return page;
}
