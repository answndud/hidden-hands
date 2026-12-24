// 없는 주소의 앞면: 화면을 채운 "문". 파란 ㅁ이 처음으로 가는 문이고, 뒤에서는 길 잃은 일꾼이 찾던 그 문이다.
import { clamp } from '../util.js';
import { watch } from '../watch.js';
import { kindOf } from './letters.js';
import { lost as front } from './letters-front.js';
import { define } from './lost.js';
import { furnishLost } from './lost-props.js';
import { createWanderer } from './wanderer.js';

export function createLost(link) {
  const section = document.querySelector('.lost'),
    home = section.querySelector('#home'),
    behind = () => link.behind();
  // 구도마다 방이 따로 있다. 지금 것만 짓고, 화면을 돌리면 그때 다른 것을 짓는다
  const defs = { wide: define('wide'), tall: define('tall') },
    sets = {},
    first = kindOf(innerWidth, innerHeight),
    asked = new Set([first]);
  let hero = createWanderer(first),
    spot = null,
    left = false;
  const page = {
    big: true, // 큰 글자가 화면을 채운다. 머리글이 자리를 비켜 준다
    def: defs[first],
    choose() {
      const kind = front.place();
      if (page.def === defs[kind]) return false;
      page.def = defs[kind];
      page.set = sets[kind];
      hero.fit(kind);
      return !asked.has(kind) && !!asked.add(kind);
    },
    keep(set) {
      sets[set.def.kind] = set;
      page.set = sets[page.def.kind];
    },
    furnish: furnishLost,
    section,
    actor: hero,
    clock: '오전 4:04',
    state: '영업 전',
    alone: true, // 화면의 끝을 붙드는 사람도 없다
    scene:
      '페이지의 뒷면. 달빛이 드는 짓다 만 방에서 나무 인형 일꾼 한 명이 지도를 거꾸로 들고 팻말 둘레를 맴돕니다. 파란 문은 머리 위에 있습니다',
    anchor() {
      const hold = home.parentElement,
        { style } = hold,
        { mieum } = page.def.strokes,
        was = style.transform;
      style.transform = 'none'; // 문이 올라가 있어도 제자리를 잰다
      const r = hold.getBoundingClientRect(),
        unit = r.width / mieum.w;
      style.transform = was;
      spot = { left: r.left, top: r.top, width: r.width, height: r.height };
      return { x: r.left + r.width / 2, y: r.bottom + mieum.y * unit, unit };
    },
    spot: () => spot,
    // 일꾼과 그 머리 위의 문이 함께 보이게 잡는다
    frame(wide) {
      const { x, up } = hero.body;
      return wide
        ? { x: clamp(x * 0.42, -1.4, 1.2), y: 2.42 + up * 0.2, tall: 0.146 }
        : { x: clamp(x * 0.62, -1.7, 1.4), y: 2.75 + up * 0.42, tall: 0.115 };
    },
    flipped: () => hero.flipped(),
    step(dt) {
      hero.step(dt);
      // 문 너머의 빛이 화면을 덮으면, 그를 따라 첫 장면의 뒷면으로 간다
      if (hero.state === 'gone') document.documentElement.classList.add('coming');
      if (hero.done && !left) {
        left = true;
        location.assign(`${home.href}#come`);
      }
    },
    voices: {
      'paper!': ['paper'],
      'gasp!': ['gasp'],
      'sigh!': ['sigh', 0.9],
      'knock!': ['tap'],
      'shutter!': ['push', 1],
      'cloth!': ['cloth'],
      'rung!': ['tap', 0.5],
    },
    cast: () => [hero],
    hum: () => 0.3,
    paint: () => front.move(hero.sway.strokes),
    near: () => hero.near,
    renew() {
      hero = page.actor = createWanderer(page.def.kind);
      left = false;
    },
  };
  const at = e => (behind() ? page.set?.at(e) : { x: e.clientX, y: e.clientY });
  watch(home, (name, value) => {
    if (name === 'move') hero.on('move', { x: -value.x / page.place.unit });
    else hero.on(name);
  }, { at, rect: () => spot, back: e => behind() && e.target === link.canvas, poke: () => hero.on('open') }); // prettier-ignore
  // 앞에서 누르면 문이 들리면서 바로 처음으로 간다. 뒤에서는 일꾼을 먼저 보낸다
  home.addEventListener('click', e => {
    if (!behind()) return;
    e.preventDefault();
    hero.on('open');
  });
  // 뒤에서 바닥을 누르면 그 자리로 따라온다
  link.canvas.addEventListener('pointerdown', e => {
    if (e.button || !behind() || !page.set?.ready) return;
    const p = at(e);
    if (p && p.x > spot.left && p.x < spot.left + spot.width && p.y > spot.top && p.y < spot.top + spot.height) return;
    const [a, b] = [0, 4].map(z => page.set.toRoom(page.set.at(e, z) ?? { x: 0, y: 0 })),
      k = a.y < 0 ? clamp(a.y / (a.y - b.y), 0, 1) : 0.2; // 눈길이 바닥에 닿는 깊이. 벽을 눌렀으면 벽 앞이다
    link.tap(e, () => hero.on('point', { x: a.x + (b.x - a.x) * k, z: k * 4 }));
  });
  // 뒤로 가기로 돌아왔다
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    document.documentElement.classList.remove('coming');
    page.renew();
    link.flip.goal = link.flip.k = 0;
  });
  return page;
}
