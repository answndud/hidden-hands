// 마지막 장면의 앞면: 끄기 단추 하나. 누르면 앞면도 꺼지고 "다시 켜기"만 남는다.
import { clamp } from '../util.js';
import { watch } from '../watch.js';
import { createHomeward } from './homeward.js';
import * as def from './night.js';
import { furnishNight } from './night-props.js';

const TWICE = 1.2; // 끄자마자 잘못 켜지 않게 잠깐 받지 않는다(초)

export function createNight(link) {
  const section = document.querySelector('.night'),
    button = section.querySelector('#off'),
    word = button.querySelector('span'),
    said = section.querySelector('.said'),
    open = document.querySelector('.open'),
    root = document.documentElement,
    night = createHomeward();
  let spot = null,
    off = false, // 앞면이 꺼졌다
    since = 0,
    ended = false,
    fresh = false; // 뒤에서 켰다. 어두워진 다음에 처음으로 되돌린다

  const behind = () => link.now === page && link.behind();
  function dress() {
    const here = link.now === page && night.off;
    root.classList.toggle('lights-out', here);
    open.textContent = here ? '영업 종료' : '영업 중';
    if (off === night.off) return;
    off = night.off;
    since = 0;
    word.textContent = off ? '다시 켜기' : '끄기';
    said.textContent = off ? '꺼졌습니다. 안녕히 가세요.' : '';
    said.classList.toggle('on', off);
  }
  // 아침으로 돌아간다. 뒤에서는 이야기가 끝난 뒤에만 받는다
  function wake() {
    if (since < TWICE || (behind() && !night.done)) return;
    if (!link.wake()) return;
    fresh = behind();
    if (!fresh) return;
    for (const other of link.pages) if (other !== page) (other.renew(), other.paint());
  }
  const page = {
    def,
    furnish: furnishNight,
    section,
    actor: night,
    clock: '오후 9:40',
    scene: '페이지의 뒷면. 밤의 작업장에 등이 하나 켜져 있고, 짐을 챙긴 일꾼들이 단추를 받친 주인공을 기다립니다',
    anchor() {
      button.style.setProperty('--in', 0);
      const r = button.parentElement.getBoundingClientRect(),
        unit = r.height / def.BUTTON.h;
      spot = { left: r.left, top: r.top, width: r.width, height: r.height };
      return { x: r.left + r.width / 2, y: r.bottom + def.BUTTON.y * unit, unit };
    },
    spot: () => spot,
    frame(wide) {
      const { hero } = night,
        s = hero.state,
        tall = wide ? 0.205 : 0.135,
        y = wide ? 1.5 : 1.7;
      if (s === 'gone' || (s === 'last' && hero.t > 3.4)) {
        // 카메라가 물러나 빈 작업장 전체를 보여 준다
        const unit = page.place.unit,
          whole = Math.min(0.92, innerWidth / unit / 14.2);
        return { x: -0.1, y: wide ? 2.55 : 2.2, tall: (whole * unit) / innerHeight };
      }
      if (['bench', 'climb', 'tiptoe', 'leap', 'show', 'tuck', 'hop', 'bag'].includes(s)) {
        const close = ['tiptoe', 'leap', 'show', 'tuck'].includes(s) || (s === 'climb' && hero.t > 0.5); // 그림을 떼는 동안은 더 다가간다
        return close ? { x: wide ? 2.75 : 3, y: 1.4, tall: wide ? 0.29 : 0.17 } : { x: wide ? 2.35 : 2.8, y, tall };
      }
      if (s === 'walk' || s === 'last') return { x: clamp(hero.body.x * 0.86, -4.7, 2.3), y, tall };
      return { x: wide ? 0.12 : 0, y, tall: wide && !night.off ? 0.18 : tall };
    },
    flipped: () => night.flipped(),
    step(dt) {
      since += dt;
      night.step(dt, behind() && link.flip.k > 0.95);
      // 다 보고 나면 한 번 앞면으로 돌려보낸다
      if (night.done && !ended && behind()) {
        ended = true;
        link.flip.goal = 0;
      }
    },
    // 몸짓과 사건이 내는 소리: 종류, 크기, 늦추는 시간. !가 붙은 것이 사건이다
    voices: {
      brace: ['hold', 0.6],
      sink: ['cloth', 0.8],
      free: ['sigh', 1, 0.5],
      tiptoe: ['hold', 0.4],
      leap: ['gasp', 0.5],
      tuck: ['paper', 0.8, 0.5],
      bag: ['cloth'],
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
      button.style.setProperty('--in', (night.depth + Math.sin(performance.now() * 0.07) * 0.025 * night.shake * (night.depth > 0.05)).toFixed(3)); // prettier-ignore
    },
    near: () => night.near,
    // 껐는데 아직 뒤를 보지 않았다
    waits: () => night.off && !night.done && night.hero.state === 'dark',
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
    rect: () => spot,
    back: e => link.now === page && link.behind() && e.target === link.canvas,
    poke: () => button.click(),
  }); // prettier-ignore
  button.addEventListener('click', () => (night.off ? wake() : night.on('press')));
  return page;
}
