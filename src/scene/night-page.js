// 마지막 장면의 앞면: 화면을 채운 "끔". 가로획이 끄기 단추다. 끄면 앞면도 꺼지고, 글자가 내려앉으면 그 획이 "다시 켜기"가 된다.
import { clamp } from '../util.js';
import { watch } from '../watch.js';
import { createHomeward } from './homeward.js';
import { kindOf } from './letters.js';
import { off as front } from './letters-front.js';
import { define, PLACES } from './off.js';
import { furnishNight } from './night-props.js';

const QUICK = 3, // 보는 사람이 없으면 짐을 챙기고 나가는 부분은 이만큼 빨리 흐른다
  calm = matchMedia('(prefers-reduced-motion: reduce)');

export function createNight(link) {
  const section = document.querySelector('.night'),
    button = section.querySelector('#off'),
    word = button.querySelector('span'),
    said = section.querySelector('.said'),
    open = document.querySelector('.open'),
    root = document.documentElement,
    // 구도마다 방이 따로 있다. 지금 것만 짓고, 화면을 돌리면 그때 다른 것을 짓는다
    defs = { wide: define('wide'), tall: define('tall') },
    sets = {},
    asked = new Set([kindOf(innerWidth, innerHeight)]),
    night = createHomeward([...asked][0]);
  let spot = null,
    ended = false,
    was = '',
    fresh = false; // 뒤에서 켰다. 어두워진 다음에 처음으로 되돌린다

  const behind = () => link.now === page && link.behind(),
    // 불이 꺼지고 글자가 다 내려앉을 때까지는 누를 것이 없다
    resting = () => night.off && !night.done;
  function dress() {
    const here = link.now === page && night.off,
      now = `${here}${night.off}${night.done}`;
    if (now !== was) {
      was = now;
      root.classList.toggle('lights-out', here);
      open.textContent = here ? '영업 종료' : '영업 중';
      word.textContent = night.off ? '다시 켜기' : '끄기';
      button.setAttribute('aria-disabled', resting());
      if (night.off) said.textContent = '꺼졌습니다.\n안녕히 가세요.';
    }
    // 인사는 글자가 움직이기 전에 사라진다
    said.classList.toggle('on', night.off && night.hero.state === 'dark' && night.hero.t < 2.2);
  }
  // 아침으로 돌아간다. 글자가 다 내려앉은 뒤에만 받는다
  function wake() {
    if (!night.done || !link.wake()) return;
    fresh = behind();
    if (!fresh) return;
    for (const other of link.pages) if (other !== page) (other.renew(), other.paint());
  }
  const page = {
    big: true, // 글자가 화면만 하다. 머리글과 점이 자리를 비켜 준다
    def: defs[night.kind],
    // 화면에 맞는 구도를 고른다. 아직 짓지 않은 방이면 true
    choose() {
      const kind = front.place();
      if (page.def === defs[kind]) return false;
      page.def = defs[kind];
      page.set = sets[kind];
      night.fit(kind);
      return !asked.has(kind) && !!asked.add(kind);
    },
    keep(set) {
      sets[set.def.kind] = set;
      page.set = sets[page.def.kind];
    },
    furnish: furnishNight,
    section,
    actor: night,
    clock: '오후 9:40',
    scene:
      '페이지의 뒷면. 밤의 작업장에 등이 하나 켜져 있고, 나무 인형 일꾼 한 명이 "끔"의 파란 가로획을 떠받치고 있습니다. 짐을 챙긴 동료들이 아래에서 기다립니다',
    anchor() {
      button.style.setProperty('--in', 0);
      const hold = button.parentElement,
        { style } = hold,
        { bar } = page.def.strokes,
        before = style.transform;
      style.transform = 'none'; // 기울어 있어도 제자리를 잰다
      const r = hold.getBoundingClientRect(),
        unit = r.width / bar.w;
      style.transform = before;
      spot = { left: r.left, top: r.top, width: r.width, height: r.height };
      return { x: r.left + r.width / 2, y: r.bottom + bar.y * unit, unit };
    },
    // 내려앉은 뒤에는 단추도 그만큼 옮겨 가 있다
    spot() {
      const { x, y } = night.sway.strokes.bar,
        { unit } = page.place;
      return { ...spot, left: spot.left + x * unit, top: spot.top - y * unit };
    },
    frame(wide) {
      const { hero } = night,
        { body } = hero,
        s = hero.state,
        { room, drawing, ladder } = PLACES[night.kind],
        tallRoom = night.kind === 'tall',
        { deck } = page.def,
        // 카메라가 물러나 글자 전체를 보여 준다
        whole = { x: 0, y: tallRoom ? 5.2 : 3.75, tall: Math.min(wide ? 0.112 : 0.2, (innerWidth / innerHeight) / (tallRoom ? 8.6 : 15.4)) }; // prettier-ignore
      if (s === 'gone' || (s === 'last' && hero.t > 3.6)) return whole;
      if (['reach', 'leap', 'show', 'tuck'].includes(s))
        return Math.abs(body.x - drawing.x) < 1.2
          ? { x: drawing.x - (wide ? 0.55 : 0.02), y: wide ? 1.05 : 1.45, tall: wide ? 0.235 : 0.15 }
          : { x: ladder + 0.8, y: 1.6, tall: wide ? 0.17 : 0.13 };
      if (s === 'climb') return { x: ladder + 0.2, y: clamp(body.up + 0.7, 1.5, deck + 0.6), tall: wide ? 0.17 : 0.13 };
      if (s === 'walk' || s === 'last') return { x: Math.min(body.x, room.right - (wide ? 4 : 1.7)), y: wide ? 1.75 : 2.1, tall: wide ? 0.17 : 0.13 }; // prettier-ignore
      if (['lower', 'see', 'bag'].includes(s)) return { x: wide ? 0.5 : 0.35, y: deck + 0.75, tall: wide ? 0.19 : 0.135 };
      return tallRoom ? { x: 0.3, y: deck - 0.1, tall: 0.105 } : { x: 1.65, y: 2.5, tall: 0.1425 };
    },
    flipped: () => night.flipped(),
    step(dt) {
      night.quick = calm.matches;
      // 획을 내려놓는 것과 글자가 내려앉는 것은 앞에서도 보이므로 언제나 제 빠르기로 흐른다
      const hidden = !link.flip.goal && !behind() && night.low === 1 && !night.empty && night.hero.state !== 'lower';
      for (let i = hidden ? QUICK : 1; i--;) night.step(dt);
      // 다 보고 나면 한 번 앞면으로 돌려보낸다
      if (night.done && !ended) {
        ended = true;
        if (behind()) link.flip.goal = 0;
      }
    },
    // 몸짓과 사건이 내는 소리: 종류, 크기, 늦추는 시간. !가 붙은 것이 사건이다
    voices: {
      brace: ['hold', 0.6],
      sink: ['cloth', 0.8],
      lower: ['hold', 0.7, 1.2],
      see: ['sigh', 1, 0.2],
      bag: ['cloth', 1, 1],
      reach: ['hold', 0.4, 1],
      leap: ['gasp', 0.5],
      tuck: ['paper', 0.8, 0.5],
      last: ['sigh', 0.8, 1.6],
      'off!': ['switch'],
      'tear!': ['paper'],
    },
    cast: () => night.all,
    empty: () => night.off,
    hum: () => (night.off ? 0 : 0.3),
    paint() {
      night.count = link.pages?.[0].actor.presses ?? 0;
      dress();
      front.move(night.sway.strokes);
      button.style.setProperty('--in', (night.depth + Math.sin(performance.now() * 0.07) * 0.025 * night.shake * (night.depth > 0.05)).toFixed(3)); // prettier-ignore
    },
    near: () => night.near,
    // 껐는데 아직 뒤를 보지 않았다
    waits: () => night.off && !night.empty,
    renew() {
      fresh = ended = false;
      night.reset();
      dress();
    },
    letGo() {
      night.on('leave');
      if (fresh) page.renew();
      root.classList.remove('lights-out');
      open.textContent = '영업 중';
      was = '';
    },
    demo(beat) {
      if (beat === 1 && night.off) night.reset();
      if (beat === 4) night.on('near');
      if (beat === 5) night.on('press');
    },
  };
  // 끄기는 되돌릴 수 없으므로, 닿았을 때가 아니라 눌렀다 뗐을 때(click) 꺼진다
  watch(button, name => name !== 'move' && name !== 'press' && !night.off && night.on(name), {
    at: e => (link.behind() ? link.now === page && page.set?.at(e) : link.now === page && { x: e.clientX, y: e.clientY }),
    rect: page.spot,
    back: e => link.now === page && link.behind() && e.target === link.canvas,
    poke: () => button.click(),
  }); // prettier-ignore
  button.addEventListener('click', () => (night.off ? wake() : night.on('press')));
  return page;
}
