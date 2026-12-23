// 시작하는 곳. 내용 파일로 앞면을 짓고, 같은 부품의 뒷면을 놓고, 둘을 사건으로 잇고, 한 장으로 뒤집는다.
import { createAlbum } from './album.js';
import { CARDS } from './cards.js';
import { content } from './content.js';
import { createDay, hoursAt } from './day.js';
import { createEnding } from './ending.js';
import { mealSign } from './parts/kit.js';
import { createRoster } from './roster.js';
import { createBack } from './back.js';
import { createFlip } from './flip.js';
import { buildFront, readInk } from './front.js';
import { css, isBack, lay } from './sheet.js';
import { createSound } from './sound.js';
import { watch } from './watch.js';

const STEP = 1 / 120,
  CALM = 1 / 30, // 앞면에서 쉬고 있을 때는 덜 계산한다. 뒷면은 구경하는 화면이라 늘 다 그린다
  YAW = 28,
  query = new URLSearchParams(location.search),
  still = query.has('still'), // 검사용. 저절로 움직이지 않고 app.step으로 한 장씩 넘긴다
  root = document.documentElement,
  // 시간과 결말을 미리 본다: ?at=12:30, ?at=23:00, ?ending
  [hour, minute = 0] = (query.get('at') ?? '').split(':').map(Number),
  now = () => (query.get('at') ? new Date(2026, 0, 1, hour || 0, minute || 0) : new Date()),
  $ = id => document.getElementById(id);

const main = $('front'),
  canvas = $('view'),
  corner = $('corner'),
  zoom = $('zoom'),
  { parts } = buildFront(main, content),
  sound = createSound();
corner.querySelector('span').textContent = content.flip[0];
zoom.textContent = content.zoom[0];

const flip = createFlip(corner, { quick: () => matchMedia('(prefers-reduced-motion: reduce)').matches });
const unit = parts.find(p => p.spec.kind === 'button').front.target.offsetHeight; // 일꾼의 키는 단추의 높이다
let back = null,
  size = null,
  pose = lay(0),
  big = 0, // 크게 보는 정도
  focus = null, // 크게 볼 때 가운데에 둘 자리
  last = null, // 마지막에 다룬 부품
  finger = null, // 커서가 가리키는 종이 위의 자리
  over = false, // 종이 위에 커서가 있는가
  keyed = false, // 마지막 손짓이 키보드였는가
  quiet = false, // 놀라게 하지 않고 입력창을 고른다
  clock = 0,
  ready3d = false, // 뒷면을 미리 다 그려 두었는가
  asleep = 0, // 마지막 사건 뒤로 지난 시간
  shop = 'open', // 불을 끄면 leaving(모두 퇴근하는 중), 그다음 closed
  gone = 0, // 퇴근을 시작한 뒤 지난 시간
  dwell = 0, // 한 일꾼 곁에 머문 시간
  hours = hoursAt(now()),
  checked = 0, // 시계를 본 때
  offered = 1.2; // 다 만난 뒤 앞면에서 그림이 나올 때까지
const wake = () => (asleep = 0),
  behind = () => isBack(pose),
  // 좁은 화면에서는 덜 물러나야 몸짓이 읽힌다
  far = () => (innerWidth < 760 ? 0.9 : 0.85);

/* ---------- 하루, 사원증, 결말 ---------- */
const day = createDay({ hours: () => hours, eye: (YAW * Math.PI) / 180 }),
  storage = (() => {
    try {
      return query.has('ending') ? null : localStorage;
    } catch {
      return null; // 막혀 있으면 이번 방문 동안만 기억한다
    }
  })(),
  roster = createRoster(
    storage,
    CARDS.map(c => c.kind),
  ),
  looks = {}, // 부품마다 그 일꾼의 띠 색과 체형
  album = createAlbum(content.cards, {
    roster,
    look: kind => looks[kind] ?? { band: '#8793a8', size: [1, 1] },
    photo(card) {
      const picture = back.photo({ ...looks[card.kind], pose: card.pose, seed: card.years });
      draw(); // 사진관으로 쓴 귀퉁이를 바로 덮는다
      return picture;
    },
    again: () => {
      flip.goal = 0;
      ending.shown = false;
      offered = 0.5;
    },
  }),
  ending = createEnding(content.ending, {
    off() {
      if (!back || shop !== 'open') return;
      shop = 'leaving';
      gone = 0;
      flip.goal = 1;
    },
    on() {
      shop = 'open';
      roster.open();
      day.back();
      shut(false);
      main.querySelector('button')?.focus({ preventScroll: true });
    },
  });
if (query.has('ending')) for (const { kind } of CARDS) roster.meet(kind);
const shut = on => {
  ending.night.hidden = !on;
  root.classList.toggle('closed', on);
};
main.prepend(ending.night);
document.body.append(ending.gift, album.opener, album.box);
album.refresh();
function meet({ spec: { kind } }) {
  if (shop !== 'open' || !roster.meet(kind)) return;
  album.refresh(kind);
  sound.play('card');
}

/* ---------- 뒷면 짓기 ---------- */
function build() {
  const before = main.style.transform;
  main.style.transform = 'none';
  const origin = main.getBoundingClientRect();
  size = { w: main.offsetWidth, h: main.offsetHeight };
  const list = parts.map(part => {
    const target = part.front.box ?? part.front.target;
    // drop은 부품 아래에 일꾼이 설 만큼 더 내려 잡는 높이(일꾼의 키가 1)
    if (target) part.rect = { left: 0, top: 0, width: target.offsetWidth, height: target.offsetHeight + (part.front.drop ?? 0) * unit };
    // 눌려서 작아진 단추도 제 크기로 잰다
    for (let el = target; el && el !== main; el = el.offsetParent) {
      part.rect.left += el.offsetLeft;
      part.rect.top += el.offsetTop;
    }
    part.back = part.kind.back({
      w: (part.rect?.width ?? 0) / unit,
      h: (part.rect?.height ?? 0) / unit,
      unit,
      spec: part.spec,
      front: part.front,
    });
    part.front.start?.(part.back.act);
    Object.assign(part, { act: part.back.act, free: part.kind.free });
    part.back.group.traverse(m => m.userData.band && (looks[part.spec.kind] ??= m.userData));
    return { part, rect: part.rect ?? null };
  });
  day.staff(parts);
  for (const part of parts) {
    if (!part.eats || part.spec.kind !== 'button') continue;
    part.sign = mealSign(unit);
    part.sign.position.set(Math.min(part.rect.width / unit / 2 + 0.42, 2.4), 1.05, 0.12);
    part.back.group.add(part.sign);
  }
  back.resize();
  back.build(list, size, readInk(main, origin));
  main.style.transform = before;
}

try {
  back = createBack(canvas, { unit, yaw: YAW });
  build();
} catch (error) {
  // WebGL이 안 되는 기기: 앞면은 그대로 쓴다
  console.warn('뒷면을 그릴 수 없습니다', error);
  root.classList.add('no-back');
  back = null;
}

/* ---------- 사건 잇기 ---------- */
function connect(part) {
  const emit = (name, value) => {
    if (name === 'move') value = back.toBack(value, part.rect.height);
    if (['press', 'value', 'near'].includes(name)) last = part;
    if (name !== 'move') part.used = clock;
    wake();
    if (shop !== 'open') return;
    if (behind() && !['near', 'leave', 'move', 'release'].includes(name)) meet(part);
    if (day.takes(part, name, value)) part.back.on(name, value);
  };
  part.front.listen?.(emit);
  if (part.front.target)
    watch(
      part.front.target,
      (name, value) => {
        if (name === 'move' && value.x === 0 && value.y === 0) finger = middle(part);
        emit(name, value);
      },
      {
        at: where,
        rect: () => part.rect,
        quiet: () => quiet,
        back: e => behind() && e.target === canvas,
        poke: e => (part.front.poke ? part.front.poke() : press(part, back.at(e))),
      },
    );
}
// 화면의 한 점이 종이의 어디인가. 부품마다 묻는데 답은 같으므로 사건 하나에 한 번만 잰다
let asked = null,
  answer = null;
function where(e) {
  if (asked !== e) [asked, answer] = [e, behind() ? back.at(e) : { x: e.clientX, y: e.clientY + scrollY }];
  return answer;
}
// 뒷면에서 누른 자리에 비치는 진짜 단추, 입력창, 막대를 찾아 대신 누른다
function press(part, at) {
  if (!at) return;
  const inside = el => {
      const r = el.getBoundingClientRect();
      return at.x >= r.left && at.x <= r.right && at.y - scrollY >= r.top && at.y - scrollY <= r.bottom;
    },
    all = [...part.front.el.querySelectorAll('button, a, input, select, textarea, [tabindex]')],
    el = all.find(inside) ?? (all.length === 1 ? all[0] : null);
  if (!el || el.disabled) return;
  if (el.type === 'range') {
    const r = el.getBoundingClientRect();
    el.value = +el.min + ((at.x - r.left) / r.width) * (el.max - el.min);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  } else if (el.matches('input[type=text], textarea, select, [tabindex]')) el.focus({ preventScroll: true });
  else el.click();
}
// 화면 가까이 있는 부품만 움직인다. 방금 다룬 부품은 화면 밖에서도 하던 일을 마친다
function awake({ rect: r, used = -9 }) {
  const more = innerHeight * 0.6;
  return !r || clock - used < 5 || (r.top + r.height > scrollY - more && r.top < scrollY + innerHeight + more);
}
const middle = ({ rect: r }) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// 뒤집은 채로도 바로 칠 수 있게, 화면에 보이는 입력창을 골라 둔다. 마지막에 치던 것이 먼저다.
// 키보드로 뒤집었으면 있던 자리를 지키고, 손가락이면 자판이 올라오므로 하지 않는다
const fields = [...main.querySelectorAll('input[type=text], textarea')];
main.addEventListener('input', e => {
  const i = fields.indexOf(e.target);
  if (i > 0) fields.unshift(...fields.splice(i, 1));
});
function ready() {
  if (keyed || !matchMedia('(pointer: fine)').matches) return;
  const shown = fields.find(el => {
    // 도는 중이라 화면의 자리 대신 종이의 자리로 잰다
    const { rect } = parts.find(p => p.front.el?.contains(el));
    return rect.top > scrollY && rect.top + rect.height < scrollY + innerHeight;
  });
  quiet = true;
  shown?.focus({ preventScroll: true });
  quiet = false;
}
// 크게 볼 때는 지금 일하는 자리를 따라다닌다
function follow(dt) {
  const part = last ?? parts.find(p => p.rect),
    { x, y } = middle(part),
    aside = part.kind.wander ? part.back.act.workers[0].body.x * unit : 0,
    k = focus ? 1 - Math.exp(-dt * 5) : 1;
  focus ??= { x: x - aside, y: y - unit * 0.3 };
  focus.x += (x - aside - focus.x) * k;
  focus.y += (y - unit * 0.3 - focus.y) * k;
  focus.top = scrollY;
}

// 퇴근. 발판에 선 일꾼은 갈 데가 없어 손만 흔들고, 나머지는 가까운 끝으로 걸어간다
function way(part) {
  if (!part.rect || part.kind.ledge || part.kind.hung) return 0;
  const { x } = middle(part),
    out = x > size.w / 2 ? -1 : 1;
  // 종이의 끝에 있으면 안쪽으로 걷는다. 허공으로 나가지 않는다
  return Math.min(x, size.w - x) < unit * 5 ? -out : out;
}
function leave(dt) {
  const was = gone;
  gone += dt;
  if (was < 4.6 && gone >= 4.6) sound.play('off');
  if (gone < 7) return;
  shop = 'closed';
  gone = 0;
  roster.close();
  shut(true);
  flip.goal = 0;
}

/* ---------- 진행 ---------- */
function step(dt) {
  asleep += dt;
  const was = pose.turn;
  flip.step(dt);
  const zooming = zoom.getAttribute('aria-pressed') === 'true' && flip.goal ? 1 : 0;
  big += (zooming - big) * (1 - Math.exp(-dt * 7));
  if (big < 0.001) big = 0;
  if (zooming || big) follow(dt);
  else focus = null;
  const scale = far() + (2.6 - far()) * big;
  pose = lay(flip.k, { yaw: YAW, scale, width: size.w });
  if (flip.k > 0 && flip.k < 1) wake();

  // 앞면이 막 사라졌다. 들켰다
  if (was < 100 && pose.turn >= 100 && flip.goal) {
    // 화면 가운데에 가까운 일꾼부터 차례를 준다
    const away = p => (p.rect ? Math.abs(middle(p).y - scrollY - innerHeight / 2) : 0);
    if (shop === 'leaving') day.home(way);
    else if (shop === 'open') {
      day.flip(parts.toSorted((a, b) => away(a) - away(b)));
      ready();
    }
  }
  clock += dt;
  if (clock > checked + 20) ((checked = clock), (hours = hoursAt(now())));
  if (shop === 'open') {
    day.step(dt, { quiet: asleep, back: behind() });
    // 뒷면에서 곁에 머물거나 일을 시키면 만난 것이다
    const beside = behind() && flip.k === 1 ? parts.filter(p => p.back.act.near) : [];
    dwell = beside.length ? dwell + dt : 0;
    if (dwell > 0.35) beside.forEach(meet);
    if (roster.full() && !ending.shown && !flip.k && (offered -= dt) < 0) ending.slide();
  } else if (shop === 'leaving' && flip.k === 1) leave(dt);
  for (const part of parts) if (part.sign) part.sign.visible = day.eats(part);
  for (const part of parts) {
    part.act.off = shop === 'closed' || gone > 4.6;
    if (shop === 'closed' || !awake(part)) continue; // 퇴근한 뒤에는 아무도 움직이지 않는다
    for (let left = dt; left > 1e-6; left -= STEP) part.back.step(Math.min(STEP, left));
    part.front.leak(part.back.act);
    for (const name of part.back.act.sounds.splice(0)) sound.play(name);
  }
  sound.open(flip.k);

  const turned = flip.k > 0;
  root.classList.toggle('turned', turned);
  root.classList.toggle('behind', behind());
  if (turned) {
    main.style.transformOrigin = `50% ${scrollY + canvas.clientHeight / 2}px`;
    main.style.transform = behind() ? 'none' : css(pose);
    main.style.setProperty('--dim', (Math.min(1, pose.turn / 90) * 0.32).toFixed(3)); // 빛을 등질수록 어두워진다
  } else main.style.transform = '';
  const night = parts.some(p => p.back.act.dark);
  root.classList.toggle('dark', night);
  back.mood(night ? 1 : hours === 'night' ? 0.55 : 0, dt, shop === 'closed' || gone > 4.6 ? 1 : 0);
  back.look(pose, scrollY, scale, big && focus);
  back.point(finger, over || parts.some(p => p.back.act.near));
}
// 앞면만 보일 때는 뒷면을 그리지 않는다
const draw = force => (force || flip.k > 0) && back.draw();

if (back) {
  parts.forEach(connect);
  if (roster.closed()) {
    shop = 'closed';
    back.mood(1, 9, 1);
    shut(true);
  }
  // 창을 떠났다 돌아오면 그사이 딴짓을 하고 있다
  let left = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) left = performance.now();
    else if (shop === 'open' && performance.now() - left > 3000) day.alone();
  });
  // 휴대폰을 엎어 두었다가 들어도 같다. 허락을 받지 않아도 되는 기기에서만 저절로 된다
  let down = 0;
  const lying = e => {
    const flat = Math.abs(e.beta ?? 0) > 150;
    if (flat) down ||= performance.now();
    else {
      if (down && performance.now() - down > 1500 && shop === 'open') day.alone();
      down = 0;
    }
  };
  const ask = globalThis.DeviceOrientationEvent?.requestPermission;
  if (!ask) addEventListener('deviceorientation', lying);
  else {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'watch';
    button.textContent = content.cards.watch;
    button.onclick = async () => {
      if ((await DeviceOrientationEvent.requestPermission().catch(() => '')) !== 'granted') return;
      addEventListener('deviceorientation', lying);
      button.remove();
    };
    album.box.append(button);
  }
  addEventListener('pointermove', e => {
    over = e.target === canvas || main.contains(e.target);
    if (over) finger = where(e);
    wake();
  });
  addEventListener('pointerdown', () => {
    keyed = false;
    sound.start();
    wake();
  });
  addEventListener('keydown', () => {
    keyed = true;
    sound.start();
    wake();
  });
  addEventListener(
    'wheel',
    () => {
      keyed = false;
      wake();
    },
    { passive: true },
  );
  root.addEventListener('pointerleave', () => (over = false));
  corner.addEventListener('click', () => queueMicrotask(label));
  const label = () => {
    corner.querySelector('span').textContent = content.flip[flip.goal];
    corner.classList.toggle('home', !!flip.goal);
  };
  // 뒷면을 누르거나 단추를 눌러도 치던 자리를 잃지 않는다
  for (const el of [canvas, corner, zoom, album.opener]) el.addEventListener('mousedown', e => e.preventDefault());
  addEventListener('sound', e => sound.turn(e.detail));
  zoom.onclick = () => {
    const on = zoom.getAttribute('aria-pressed') !== 'true';
    zoom.setAttribute('aria-pressed', on);
    zoom.textContent = content.zoom[on ? 1 : 0];
  };

  let width = innerWidth,
    timer = 0;
  addEventListener('resize', () => {
    back.resize();
    // 휴대폰의 주소창이 접힐 때는 높이만 바뀐다. 너비가 바뀌었을 때만 다시 짓는다
    if (innerWidth === width) return;
    width = innerWidth;
    clearTimeout(timer);
    timer = setTimeout(() => {
      build();
      for (const { front } of parts) if (front.target?.value) front.target.dispatchEvent(new Event('input'));
      ready3d = false;
      wake();
    }, 150);
  });

  // 뒤집힌 모습을 미리 한 번 그려 두면 처음 뒤집을 때 끊기지 않는다
  back.look(lay(1, { yaw: YAW, scale: far(), width: size.w }), scrollY, far());
  back.draw();
  step(0);
  if (!still) {
    // 뒷면이 계속 밀리면 화면을 조금씩 덜 촘촘하게 그린다. 1초 가까이 지켜본 가운뎃값으로 정한다
    const paces = [];
    const pace = ms => {
      if (flip.k < 1 || document.hidden) return (paces.length = 0);
      if (paces.push(ms) < 50) return;
      if (paces.sort((a, b) => a - b)[25] > 21) back.soften();
      paces.length = 0;
    };
    let before = performance.now(),
      owed = 0;
    const frame = now => {
      requestAnimationFrame(frame);
      pace(now - before);
      owed += Math.min(0.05, (now - before) / 1000);
      before = now;
      if (!flip.k && asleep > 6 && owed < CALM) return;
      // 앞면에 손을 대지 않는 틈에 뒷면을 조금씩 미리 그려 둔다
      if (!flip.k && !ready3d && asleep > 0.25) ready3d = back.warm();
      const goal = flip.goal;
      step(owed);
      if (goal !== corner.classList.contains('home') * 1) label();
      owed = 0;
      draw();
    };
    requestAnimationFrame(frame);
    setTimeout(sound.prepare, 600);
  }
  window.app = { day, roster, album, ending, shop: () => shop, parts, back, flip, step, draw, label, sheet: () => ({ pose, size, unit }) };
}
root.classList.add('ready');
if (still) root.classList.add('still');
