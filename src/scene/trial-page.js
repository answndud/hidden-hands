// 세 번째 장면의 앞면: 방문자가 친 말이 화면만 하게 선다. 글자는 뒤에서 끼운 것만 또렷해지고, ㅇ과 체크 표시는 뒤의 사람들이 잡고 있는 자리를 그대로 따른다.
import { clamp } from '../util.js';
import { KNOB, pile } from './fallen.js';
import { kindOf } from './letters.js';
import { trial as front } from './letters-front.js';
import { createGang } from './trial-crew.js';
import { define } from './trial.js';
import { LAYOUTS, SAMPLE, TICK } from './trial-letters.js';
import { furnishTrial } from './trial-props.js';

export function createTrial(stage) {
  const section = document.querySelector('.trial'),
    text = section.querySelector('#text'),
    level = section.querySelector('#level'),
    human = section.querySelector('#human'),
    box = section.querySelector('.human'),
    tick = section.querySelector('polyline'),
    amount = section.querySelector('.amount'),
    said = section.querySelector('.said'),
    letters = [...section.querySelectorAll('.letters b')],
    shown = letters.map(() => ''),
    // 구도마다 방이 따로 있다. 지금 것만 짓고, 화면을 돌리면 그때 다른 것을 짓는다
    defs = { wide: define('wide'), tall: define('tall') },
    sets = {},
    first = kindOf(innerWidth, innerHeight),
    asked = new Set([first]);
  let gang = createGang(first),
    place = null, // 방의 원점과 길이 1의 px
    hold = null,
    timer = 0,
    told = -1,
    done = false,
    looked = 0; // 체크 표시를 비추는 남은 시간
  const page = {
    big: true, // 글자가 화면만 하다. 머리글과 점이 자리를 비켜 준다
    def: defs[first],
    // 화면에 맞는 구도를 고른다. 아직 짓지 않은 방이면 true
    choose() {
      const kind = front.place();
      if (page.def === defs[kind]) return false;
      page.def = defs[kind];
      page.set = sets[kind];
      gang.fit(kind);
      page.paint();
      return !asked.has(kind) && !!asked.add(kind);
    },
    keep(set) {
      sets[set.def.kind] = set;
      page.set = sets[page.def.kind];
    },
    furnish: furnishTrial,
    section,
    actor: gang,
    clock: '오후 2:30',
    scene:
      '페이지의 뒷면. 오후의 볕이 옆으로 드는 작업장에서 나무 인형 네 명이 일합니다. 한 명이 제 키의 세 배나 되는 글자판을 던지면 한 명이 받아 끼우고, 한 명은 커다란 바퀴를 실은 수레를 밀고, 한 명은 체크 표시를 장대로 들고 있습니다',
    anchor() {
      const r = box.getBoundingClientRect(),
        { x, y, w } = LAYOUTS[kindOf(innerWidth, innerHeight)].strokes.human,
        { scale } = page.def.place.CHECK,
        unit = r.width / w;
      place = { unit, x: r.left + r.width / 2 - x * unit, y: r.bottom + y * unit };
      // 체크 표시의 획
      tick.setAttribute('points', TICK.points.map(p => `${p[0] * scale * unit},${-p[1] * scale * unit}`).join(' '));
      tick.setAttribute('stroke-width', TICK.thick * scale * unit);
      return { ...place };
    },
    // 다가갔을 때 화면 가운데에 둘 자리와 주인공이 차지할 높이
    frame(wide) {
      const { x, up } = gang.hero.body,
        { CHECK, DECK, PILE, base } = page.def.place,
        tall = page.def.kind === 'tall',
        [left, right] = tall ? [-2.4, 2.8] : [-3.4, 4.6];
      if (looked > 0) return { x: CHECK.x + (tall ? 0 : 1.2), y: CHECK.y + 0.2, tall: wide ? 0.15 : 0.13 }; // 방금 누른 체크 표시
      if (hold) return { x: clamp(gang.cart, left, right), y: base + 2.2, tall: wide ? 0.15 : 0.13 };
      const high = (up - base) / (DECK.y - base),
        fell = ['fall', 'lie'].includes(gang.porter.state) ? 0.5 : 0; // 떨어진 이도 함께 비춘다
      return {
        x: clamp(x + (PILE.x - x) * fell, left, right),
        y: wide ? base + 2.35 + high * (fell ? 0.3 : 1.5) : up + 0.9 - high * (fell ? 2 : 0.6),
        tall: wide ? (fell ? 0.125 : 0.14) : 0.12,
      };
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
      const { TRACK, CHECK } = page.def.place,
        list = [...text.value],
        now = Math.min(gang.sample ? letters.length - 1 : list.length, letters.length - 1);
      let ready = !gang.sample && gang.cells.some(c => c.want);
      letters.forEach((b, i) => {
        const { ch, on, set, tilt, sag } = gang.shown(i),
          full = list.length >= letters.length,
          key = `${ch}${on}${set}${tilt.toFixed(3)}${sag.toFixed(3)}${i === now}${full}`;
        if (ch.trim() && !(set && Math.abs(tilt) < 0.05)) ready = false;
        if (key === shown[i]) return;
        shown[i] = key;
        const plate = b.firstChild;
        if (plate.textContent !== ch) plate.firstChild.textContent = ch;
        b.classList.toggle('on', on);
        b.classList.toggle('set', set);
        b.classList.toggle('now', i === now);
        b.classList.toggle('full', i === now && full);
        plate.style.transform = tilt || sag ? `translateY(calc(${sag.toFixed(4)} * var(--b))) rotate(${tilt.toFixed(4)}rad)` : '';
      });
      if (ready !== done) {
        done = ready;
        if (ready) said.textContent = '기계가 정확하게 새겼습니다.';
        said.classList.toggle('on', ready);
      }
      const at = (gang.cart - TRACK.zero) / (TRACK.full - TRACK.zero),
        value = Math.round(gang.value);
      section.style.setProperty('--at-x', at.toFixed(4));
      level.classList.toggle('low', at < 0.5); // 이름이 ㅇ에 가리지 않게 빈 쪽으로 옮긴다
      if (value !== told) {
        amount.textContent = `${(told = value)}%`;
        level.setAttribute('aria-valuenow', value);
      }
      section.style.setProperty('--sink', (CHECK.y - gang.plate).toFixed(4));
    },
    near: () => gang.near,
    renew() {
      gang = page.actor = createGang(page.def.kind);
      text.value = '';
      human.checked = false;
    },
    // 불이 꺼진 가게. 적어 둔 말이 그대로 쌓여 있다
    lie(on) {
      const { kind, strokes } = page.def,
        { w, t } = strokes.level,
        word = letters.map((_, i) => [...(text.value || SAMPLE)][i] ?? ' ');
      front.lie(on ? pile(kind, strokes, word) : null);
      said.classList.remove('on');
      done = false;
      shown.fill('');
      if (!on) return;
      section.style.setProperty('--at-x', (KNOB[kind] + w / 2 - t) / (w - t * 2));
      level.classList.remove('low');
      letters.forEach((b, i) => {
        const plate = b.firstChild,
          full = !!word[i].trim();
        plate.firstChild.textContent = word[i];
        plate.style.transform = '';
        b.classList.toggle('on', full);
        b.classList.toggle('set', full);
        b.classList.remove('now');
      });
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

  /* 적기. 칸은 다섯 개다. 한글은 다 조합한 다음에 자른다 */
  const send = () => gang.on('text', text.value),
    trim = () => {
      const list = [...text.value];
      if (list.length > letters.length) text.value = list.slice(0, letters.length).join('');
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
    amountAt = x => {
      const { zero, full } = page.def.place.TRACK;
      return ((x - zero) / (full - zero)) * 100;
    },
    // ㅇ을 잡았는가. 뒤에서는 수레의 몸통을 잡아도 된다
    onKnob = (r, more = 0) => {
      const { TRACK } = page.def.place,
        { t } = LAYOUTS[page.def.kind].strokes.level;
      return Math.hypot(r.x - gang.cart, r.y - TRACK.y) < t + more || (stage.behind() && r.y > TRACK.base && r.y < TRACK.y && Math.abs(r.x - gang.cart) < 0.7); // prettier-ignore
    },
    inside = ({ x, y, w, h }, r) => Math.abs(r.x + x) < w / 2 && r.y > y && r.y < y + h,
    onText = r => inside(LAYOUTS[page.def.kind].row, r),
    onCheck = r => inside(LAYOUTS[page.def.kind].strokes.human, r);
  addEventListener('pointerdown', e => {
    if (e.button || stage.now !== page) return;
    const back = stage.behind() && e.target === stage.canvas;
    if (!back && !level.contains(e.target)) return;
    const p = spotOf(e);
    if (!p) return;
    const r = room(p);
    if (back && onText(r)) return stage.tap(e, () => text.focus({ preventScroll: true }));
    if (back && onCheck(r)) return stage.tap(e, () => human.click());
    const on = onKnob(r, 0.1);
    if (!on) return; // 검은 ㅡ는 만질 수 없다. 만지는 것은 파란 ㅇ뿐이다
    e.preventDefault();
    hold = { id: e.pointerId, off: r.x - gang.cart };
    gang.on('near');
    gang.on('grab');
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
    const hot = stage.behind() && r && e.target === stage.canvas && (onText(r) ? 'text' : onCheck(r) ? 'pointer' : onKnob(r) ? 'grab' : '');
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
