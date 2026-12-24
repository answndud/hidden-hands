// 세 번째 장면의 앞면: 직접 써 보는 자리. 글자는 뒤에서 끼운 것만 또렷해지고, 손잡이와 체크 표시는 뒤의 사람들이 잡고 있는 자리를 그대로 따른다.
import { clamp } from '../util.js';
import { createGang } from './trial-crew.js';
import * as def from './trial.js';
import { furnishTrial } from './trial-props.js';

const HINT = [...'여기에 적어 보세요'];

export function createTrial(stage) {
  const section = document.querySelector('.trial'),
    bench = section.querySelector('.bench'),
    text = section.querySelector('#text'),
    level = section.querySelector('#level'),
    human = section.querySelector('#human'),
    amount = section.querySelector('.amount b'),
    said = section.querySelector('.said'),
    { CELLS, CHECK, TRACK } = def,
    letters = Array.from({ length: CELLS.count }, () => section.querySelector('.letters').appendChild(document.createElement('b'))),
    shown = letters.map(() => '');
  let gang = createGang(),
    place = null,
    hold = null,
    timer = 0,
    told = -1,
    done = false,
    looked = 0; // 체크 표시를 비추는 남은 시간
  const page = {
    def,
    furnish: furnishTrial,
    section,
    actor: gang,
    clock: '오후 2:30',
    scene:
      '페이지의 뒷면. 오후의 볕이 옆으로 드는 작업장에서 나무 인형 네 명이 일합니다. 한 명이 글자를 던지면 한 명이 받아 끼우고, 한 명은 손잡이가 달린 수레를 밀고, 한 명은 체크 표시를 들고 있습니다',
    anchor() {
      const r = bench.getBoundingClientRect(),
        unit = r.width / 9.6;
      place = { left: r.left, top: r.top, width: r.width, height: r.height, unit, x: r.left + r.width / 2, y: r.bottom + unit * 0.72 };
      return { x: place.x, y: place.y, unit };
    },
    spot: () => place,
    frame: wide => {
      const { x, up } = gang.hero.body,
        high = up / def.DECK.y;
      return wide
        ? { x: clamp(-0.1 + x * 0.32, -1.15, 0.8), y: 1.3 + high * 0.24, tall: 0.192 }
        : hold
          ? { x: clamp(gang.cart, -1, 3.2), y: 1.3, tall: 0.14 }
          : looked > 0
            ? { x: CHECK.x - 0.5, y: 1.3, tall: 0.14 } // 방금 누른 체크 표시
            : { x: clamp(x - 0.3, -2.7, 3), y: 1.25 + high * 0.6, tall: 0.14 };
    },
    flipped: () => gang.flipped(),
    step(dt) {
      looked -= dt;
      gang.step(dt);
    },
    // 몸짓과 사건이 내는 소리: 종류, 크기, 늦추는 시간. !가 붙은 것이 사건이다
    voices: {
      rest: ['cloth'],
      lift: ['hold'],
      pat: ['cloth', 1.2],
      raised: ['cloth'],
      fall: ['gasp'],
      pant: ['sigh', 0.6],
      heave: ['hold', 0.8],
      ride: ['hold', 0.7],
      'clack!': ['tap', 0.7],
      'slam!': ['tap', 1.1],
      'tap!': ['tap', 0.5],
      'pull!': ['tap', 0.6],
      'conk!': ['tap', 1.3],
      'throw!': ['cloth', 0.8],
      'thud!': ['fall'],
      'bump!': ['metal'],
      'slump!': ['gasp'],
      'raise!': ['hold', 0.7, 0, 'tap'],
      'lower!': ['tap', 0.8],
      'found!': ['gasp'],
    },
    cast: () => [gang.hero, gang.porter, gang.pusher, gang.holder],
    hum: () => 0.85,
    paint() {
      const blank = !gang.cells.some(c => c.want);
      let ready = !blank;
      letters.forEach((b, i) => {
        const { ch, set, tilt } = gang.shown(i),
          key = `${ch}${set}${tilt.toFixed(2)}${blank}`;
        if (ch.trim() && !(set && Math.abs(tilt) < 0.05)) ready = false;
        if (key === shown[i]) return;
        shown[i] = key;
        b.textContent = blank ? (HINT[i] ?? '') : ch;
        b.className = blank ? 'hint' : set ? 'set' : '';
        b.style.transform = tilt ? `rotate(${tilt.toFixed(3)}rad)` : '';
      });
      if (ready !== done) {
        done = ready;
        if (ready) said.textContent = '기계가 정확하게 새겼습니다.';
        said.classList.toggle('on', ready);
      }
      const value = Math.round(gang.value);
      section.style.setProperty('--at-x', ((gang.cart - TRACK.zero) / (TRACK.full - TRACK.zero)).toFixed(4));
      if (value !== told) {
        amount.textContent = told = value;
        level.setAttribute('aria-valuenow', value);
      }
      section.style.setProperty('--sink', (CHECK.y - gang.plate).toFixed(4));
    },
    near: () => gang.near,
    renew() {
      gang = page.actor = createGang();
      text.value = '';
      human.checked = false;
    },
    demo(beat) {
      const words = { 10: '안', 11: '안녕하', 12: '안녕하세요', 20: '반갑습니다', 30: '' };
      if (beat in words) ((text.value = words[beat]), send());
      if (beat === 14 || beat === 28) human.click();
      if (beat === 23) (gang.on('grab'), gang.on('drag', 10));
      if (beat === 24) gang.on('drag', 108);
      if (beat === 25) gang.on('drop');
    },
  };

  /* 적기. 칸은 열 개다. 한글은 다 조합한 다음에 자른다 */
  const send = () => gang.on('text', text.value),
    trim = () => {
      const list = [...text.value];
      if (list.length > CELLS.count) text.value = list.slice(0, CELLS.count).join('');
      send();
    };
  text.addEventListener('input', e => (e.isComposing ? send() : trim()));
  text.addEventListener('compositionend', trim);
  text.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.stopPropagation(); // 한글을 고르는 중에 화면이 넘어가지 않는다
  });
  // 아무 데도 잡지 않고 쳐도 글자가 들어간다. 뒤집은 채로도 같다
  addEventListener('keydown', e => {
    if (stage.now !== page || e.metaKey || e.ctrlKey || e.altKey || e.target === text) return;
    const typed = e.key === 'Process' || e.key === 'Backspace' || ([...e.key].length === 1 && e.key !== ' ');
    if (typed) text.focus({ preventScroll: true });
  });

  /* 체크 */
  human.addEventListener('change', () => {
    gang.on('check', human.checked);
    looked = 2.6;
  });

  /* 손잡이. 앞면에서도 뒷면에서도, 키보드로도 된다 */
  const spotOf = e => (stage.now !== page ? null : stage.behind() ? page.set?.at(e) : { x: e.clientX, y: e.clientY }),
    room = p => ({ x: (place.x - p.x) / place.unit, y: (place.y - p.y) / place.unit }),
    amountAt = x => ((x - TRACK.zero) / (TRACK.full - TRACK.zero)) * 100,
    onLine = (r, more = 0) => Math.abs(r.y - TRACK.y) < 0.3 + more && r.x < TRACK.zero + 0.3 && r.x > TRACK.full - 0.3,
    onKnob = (r, more = 0) => onLine(r, more) && Math.abs(r.x - gang.cart) < 0.28 + more,
    // 뒤에서는 수레의 몸통을 잡아도 된다
    onCart = r => r.y > -0.05 && r.y < 1.4 && Math.abs(r.x - gang.cart) < 0.36,
    onText = r => Math.abs(r.y - CELLS.y) < 0.42 && r.x < CELLS.first + 0.4 && r.x > CELLS.first - CELLS.gap * CELLS.count + 0.2,
    onCheck = r => Math.abs(r.x - CHECK.x) < 0.36 && Math.abs(r.y - CHECK.y) < 0.36;
  addEventListener('pointerdown', e => {
    if (e.button || stage.now !== page) return;
    const back = stage.behind() && e.target === stage.canvas;
    if (!back && !level.contains(e.target)) return;
    const p = spotOf(e);
    if (!p) return;
    const r = room(p);
    if (back && onText(r)) return stage.tap(e, () => text.focus({ preventScroll: true }));
    if (back && onCheck(r)) return stage.tap(e, () => human.click());
    const line = onLine(r, 0.1);
    if (back && !line && !onCart(r)) return;
    e.preventDefault();
    // 손잡이 바깥의 줄을 누르면 그리로 부른다
    const on = onKnob(r, 0.1) || (back && onCart(r));
    hold = { id: e.pointerId, off: on ? r.x - gang.cart : 0 };
    gang.on('near');
    gang.on('grab');
    if (!on) gang.on('drag', amountAt(r.x));
    document.documentElement.classList.add('grabbing');
  });
  addEventListener('pointermove', e => {
    if (stage.now !== page) return;
    const p = spotOf(e),
      r = p && room(p);
    if (hold) {
      if (hold.id === e.pointerId && r) gang.on('drag', amountAt(r.x - hold.off));
      return;
    }
    if (e.pointerType === 'touch') return;
    const close = !!r && onKnob(r, gang.near ? 0.3 : 0.12);
    if (close !== gang.near) gang.on(close ? 'near' : 'leave');
    const hot =
      stage.behind() &&
      r &&
      e.target === stage.canvas &&
      (onText(r) ? 'text' : onCheck(r) ? 'pointer' : onLine(r) || onCart(r) ? 'grab' : '');
    stage.canvas.style.cursor = hot || '';
  });
  const drop = e => {
    if (!hold || (e && hold.id !== e.pointerId)) return;
    hold = null;
    gang.on('drop');
    gang.on('leave');
    document.documentElement.classList.remove('grabbing');
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  addEventListener('blur', () => drop());
  const release = () => {
    clearTimeout(timer);
    timer = 0;
    if (!hold && gang.drag !== null) (gang.on('drop'), gang.on('leave'));
  };
  level.addEventListener('keydown', e => {
    const way = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, Home: -999, End: 999 }[e.key];
    if (!way) return;
    e.preventDefault();
    e.stopPropagation();
    if (gang.drag === null) (gang.on('near'), gang.on('grab'));
    gang.on('drag', clamp(amountAt(gang.drag) + way, 0, 100));
    clearTimeout(timer);
    timer = setTimeout(release, 500);
  });
  page.letGo = () => {
    drop();
    release();
    text.blur();
    stage.canvas.style.cursor = '';
    if (gang.near) gang.on('leave');
  };
  return page;
}
