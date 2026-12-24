// 없는 주소의 앞면: 처음으로 가는 단추 하나. 뒤에서는 그 단추가 길 잃은 일꾼이 찾던 문이다.
import { clamp } from '../util.js';
import { watch } from '../watch.js';
import * as def from './lost.js';
import { furnishLost } from './lost-props.js';
import { createWanderer } from './wanderer.js';

export function createLost(link) {
  const section = document.querySelector('.lost'),
    home = section.querySelector('#home'),
    behind = () => link.behind();
  let hero = createWanderer(),
    spot = null,
    left = false;
  const page = {
    def,
    furnish: furnishLost,
    section,
    actor: hero,
    clock: '오전 4:04',
    state: '영업 전',
    alone: true, // 화면의 끝을 붙드는 사람도 없다
    scene: '페이지의 뒷면. 달빛이 드는 짓다 만 방에서 나무 인형 일꾼 한 명이 지도를 거꾸로 들고 팻말 둘레를 맴돕니다',
    anchor() {
      const r = home.parentElement.getBoundingClientRect(),
        unit = r.height / def.DOOR.h;
      spot = { left: r.left, top: r.top, width: r.width, height: r.height };
      return { x: r.left + r.width / 2, y: r.bottom + def.DOOR.y * unit, unit };
    },
    spot: () => spot,
    frame: wide => ({
      x: wide ? clamp(hero.body.x * 0.72, -2.6, 2.4) : clamp(hero.body.x * 0.9, -3.1, 3),
      y: wide ? 1.45 : 1.6,
      tall: wide ? 0.205 : 0.135,
    }),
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
    },
    cast: () => [hero],
    hum: () => 0.3,
    paint() {},
    near: () => hero.near,
    renew() {
      hero = page.actor = createWanderer();
      left = false;
    },
  };
  const at = e => (behind() ? page.set?.at(e) : { x: e.clientX, y: e.clientY });
  watch(home, (name, value) => {
    if (name === 'move') hero.on('move', { x: -value.x / (spot.height / def.DOOR.h) });
    else hero.on(name);
  }, { at, rect: () => spot, back: e => behind() && e.target === link.canvas, poke: () => hero.on('open') }); // prettier-ignore
  // 앞에서 누르면 바로 처음으로 간다. 뒤에서는 일꾼을 먼저 보낸다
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
