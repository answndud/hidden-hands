// 첫 장면의 앞면: 화면을 채운 "무인". "무"의 가로획이 단추다.
import { clamp } from '../util.js';
import { watch } from '../watch.js';
import { FALLEN, between } from './fallen.js';
import { createHero } from './hero.js';
import { kindOf } from './letters.js';
import { opening as front } from './letters-front.js';
import { define } from './opening.js';
import { furnishOpening } from './opening-props.js';

const HURRY = 3, // 아무도 보지 않을 때 출근을 서두르는 정도
  calm = matchMedia('(prefers-reduced-motion: reduce)');

export function createOpening(stage) {
  const section = document.querySelector('.opening'),
    start = section.querySelector('#start'),
    said = section.querySelector('.said'),
    title = section.querySelector('h1');
  // 구도마다 방이 따로 있다. 지금 것만 짓고, 화면을 돌리면 그때 다른 것을 짓는다
  const defs = { wide: define('wide'), tall: define('tall') },
    sets = {},
    asked = new Set([kindOf(innerWidth, innerHeight)]);
  let hero = createHero([...asked][0]),
    spot = null,
    carried = false;
  const follow = pose => front.carry(title, 'h1', 'mieum', pose); // ㅁ 안의 글
  const page = {
    big: true, // 회사 이름이 화면만 하다. 머리글과 점이 자리를 비켜 준다
    def: defs[[...asked][0]],
    // 화면에 맞는 구도를 고른다. 아직 짓지 않은 방이면 true
    choose() {
      const kind = front.place();
      if (page.def === defs[kind]) return false;
      page.def = defs[kind];
      page.set = sets[kind];
      hero.kind = kind;
      return !asked.has(kind) && !!asked.add(kind);
    },
    keep(set) {
      sets[set.def.kind] = set;
      page.set = sets[page.def.kind];
    },
    furnish: furnishOpening,
    section,
    actor: hero,
    clock: '오전 9:00',
    get scene() {
      return `페이지의 뒷면. 아침 볕이 드는 작업장에서 나무 인형 일꾼 한 명이 ${hero.heap ? '밤새 누워 있던 "무인"의 획을 하나씩 일으켜 세웁니다' : '"무인"의 파란 가로획을 두 손으로 떠받치고 있습니다'}`;
    },
    anchor() {
      start.style.setProperty('--in', 0);
      const hold = start.parentElement,
        { style } = hold,
        { bar } = page.def.strokes,
        was = style.transform;
      style.transform = 'none'; // 기울어 있어도 제자리를 잰다
      const r = hold.getBoundingClientRect(),
        unit = r.width / bar.w;
      style.transform = was;
      spot = { left: r.left, top: r.top, width: r.width, height: r.height };
      return { x: r.left + r.width / 2, y: r.bottom + bar.y * unit, unit };
    },
    spot: () => spot,
    // 다가갔을 때 화면 가운데에 둘 자리와 주인공이 차지할 높이
    frame(wide) {
      const { x, up } = hero.body,
        tallRoom = page.def.kind === 'tall';
      // 줄을 당겨 "인"을 세운다. 세로 화면에서는 "인"이 아래층에 있다
      if (hero.state === 'rope') {
        const near = clamp((1.6 - x) / 4, 0, 1);
        return tallRoom
          ? { x: -1.9 * near, y: 1.7 - near * 2.2, tall: wide ? 0.09 : 0.088 }
          : { x: -4.6 * near, y: 1.62 + near * 1.75, tall: 0.165 - near * 0.05 };
      }
      if (hero.state === 'under') return { x: wide ? -0.7 : -1.3, y: 2, tall: wide ? 0.142 : 0.115 };
      // 사다리는 오른쪽 벽에 붙어 있어 정면에 가깝게 보아야 가리지 않는다
      if (hero.state === 'come') return { x: clamp(x * 0.8, -1.3, wide ? 3.7 : 4.9), y: (wide ? 1.5 : 1.7) + up * 0.42, tall: wide ? 0.19 : 0.13, yaw: x > 3.4 ? 15 : 0 }; // prettier-ignore
      return { x: clamp(x * 0.62, -3.2, 0.6) + (wide ? 0.85 : 0), y: wide ? 1.62 : 1.7, tall: wide ? 0.165 : 0.135 };
    },
    flipped: () => hero.flipped(),
    step(dt) {
      // 다시 켠 아침. 아무도 보지 않으면 사다리를 내려오는 동안은 빨리 지나간다. 글자가 일어서는 것은 앞에서도 보인다
      const hidden = hero.heap && !stage.behind() && !stage.flip.goal && !hero.risen.i;
      for (let i = hidden ? HURRY : 1; i--;) hero.step(dt);
    },
    // 몸짓과 사건이 내는 소리: 종류, 크기, 늦추는 시간. !가 붙은 것이 사건이다
    voices: {
      fly: ['push'],
      down: ['fall'],
      brace: ['hold', 0.7],
      'heave!': ['hold', 1.2],
      'shut!': ['push', 0.55],
      sigh: ['sigh', 1, 0.35],
      pant: ['sigh', 0.6],
      sit: ['cloth'],
      hold: ['hold', 0.5],
      chalk: ['tap', 0.6],
      found: ['gasp'],
      'land!': ['fall'],
      'bag!': ['cloth', 1.2],
      run: ['gasp', 0.8],
      'chalk!': ['tap', 0.4],
      rope: ['gasp', 0.6],
      'pull!': ['hold', 1],
      'set!': ['tap', 1.2],
      'raise!': ['hold', 1.2],
    },
    cast: () => [hero],
    hum: () => 1,
    paint() {
      front.move(hero.sway.strokes);
      const { heap } = hero;
      if (heap || carried) follow(hero.lying('mieum'));
      if (heap !== carried) section.classList.toggle('rising', (carried = heap));
      start.style.setProperty('--in', (hero.depth + Math.sin(performance.now() * 0.07) * 0.025 * hero.shake * (hero.depth > 0.05)).toFixed(3)); // prettier-ignore
    },
    near: () => hero.near,
    // 새 아침. 판에 적힌 횟수만 어제에서 이어진다
    renew() {
      const { presses } = hero;
      hero = page.actor = createHero(page.def.kind);
      hero.presses = hero.chalked = presses;
      hero.arrive(!calm.matches); // 움직임을 줄인 기기에서는 이미 서 있다
      said.classList.remove('on');
    },
    // 불이 꺼진 가게. "아무도 없습니다."만 남아 ㅁ과 함께 기울어 있다
    lie(on) {
      const poses = on ? FALLEN.opening[page.def.kind] : null;
      said.classList.remove('on');
      front.lie(poses);
      follow(between(poses?.mieum ?? [0, 0, 0], 0));
    },
    // 성능을 잴 때 스스로 눌러 본다. beat는 40초 가운데 몇 초째인가
    demo(beat) {
      if (beat === 13) hero.on('near');
      if ([14, 15, 19].includes(beat)) (hero.on('press'), start.click(), setTimeout(() => hero.on('release'), 120));
      if (beat === 24) hero.on('leave');
    },
  };
  watch(start, (name, value) => {
    if (name !== 'move') return hero.on(name, value);
    const { unit } = page.place;
    hero.on('move', { x: -value.x / unit, y: 0.5 - value.y / unit });
  }, {
    at: e => (stage.behind() ? stage.now === page && page.set?.at(e) : stage.now === page && { x: e.clientX, y: e.clientY }),
    rect: () => spot,
    back: e => stage.now === page && stage.behind() && e.target === stage.canvas,
    poke: () => start.click(),
  }); // prettier-ignore
  start.addEventListener('click', () => {
    said.textContent = '시작되었습니다.\n이제 가만히 계세요.';
    said.classList.add('on');
  });
  return page;
}
