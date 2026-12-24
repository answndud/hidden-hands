// 첫 장면의 앞면: 약속 한 줄과 단추 하나.
import { clamp } from '../util.js';
import { watch } from '../watch.js';
import { createHero } from './hero.js';
import * as def from './opening.js';
import { furnishOpening } from './opening-props.js';

export function createOpening(stage) {
  const section = document.querySelector('.opening'),
    start = section.querySelector('#start'),
    said = section.querySelector('.said');
  let hero = createHero(),
    spot = null;
  const page = {
    def,
    furnish: furnishOpening,
    section,
    actor: hero,
    clock: '오전 9:00',
    scene: '페이지의 뒷면. 아침 볕이 드는 작업장에서 나무 인형 일꾼 한 명이 파란 단추를 등으로 받치고 있습니다',
    anchor() {
      start.style.setProperty('--in', 0);
      const r = start.parentElement.getBoundingClientRect(),
        unit = r.height / def.BUTTON.h;
      spot = { left: r.left, top: r.top, width: r.width, height: r.height };
      return { x: r.left + r.width / 2, y: r.bottom + def.BUTTON.y * unit, unit };
    },
    spot: () => spot,
    // 다가갔을 때 화면 가운데에 둘 자리와 주인공이 차지할 높이
    frame(wide) {
      const { x, up } = hero.body;
      // 사다리는 오른쪽 벽에 붙어 있어 정면에 가깝게 보아야 가리지 않는다
      if (hero.state === 'come') return { x: clamp(x * 0.8, -1.3, wide ? 3.7 : 4.9), y: (wide ? 1.5 : 1.7) + up * 0.42, tall: wide ? 0.19 : 0.13, yaw: x > 3.4 ? -15 : 0 }; // prettier-ignore
      return { x: clamp(x * 0.45, -1.3, 0.6) + (wide ? 0.12 : 0), y: wide ? 1.5 : 1.7, tall: wide ? 0.205 : 0.135 };
    },
    flipped: () => hero.flipped(),
    step(dt) {
      hero.step(dt);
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
      lean: ['cloth', 0.7],
      found: ['gasp'],
      'land!': ['fall'],
      'bag!': ['cloth', 1.2],
      run: ['gasp', 0.8],
      'chalk!': ['tap', 0.4],
    },
    cast: () => [hero],
    hum: () => 1,
    paint() {
      start.style.setProperty('--in', (hero.depth + Math.sin(performance.now() * 0.07) * 0.025 * hero.shake * (hero.depth > 0.05)).toFixed(3)); // prettier-ignore
    },
    near: () => hero.near,
    // 새 아침. 판에 적힌 횟수만 어제에서 이어진다
    renew() {
      const { presses } = hero;
      hero = page.actor = createHero();
      hero.presses = hero.chalked = presses;
      hero.depth = 1; // 밤새 들어가 있던 단추가 올라온다
      said.classList.remove('on');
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
    const unit = spot.height / def.BUTTON.h;
    hero.on('move', { x: -value.x / unit, y: 0.5 - value.y / unit });
  }, {
    at: e => (stage.behind() ? stage.now === page && page.set?.at(e) : stage.now === page && { x: e.clientX, y: e.clientY }),
    rect: () => spot,
    back: e => stage.now === page && stage.behind() && e.target === stage.canvas,
    poke: () => start.click(),
  }); // prettier-ignore
  start.addEventListener('click', () => {
    said.textContent = '시작되었습니다. 앞으로는 아무것도 하지 않으셔도 됩니다.';
    said.classList.add('on');
  });
  return page;
}
