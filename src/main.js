// 시작하는 곳. 내용 파일로 앞면을 짓고, 같은 부품의 뒷면을 놓고, 둘을 사건으로 잇고, 한 장으로 뒤집는다.
import { content } from './content.js';
import { createBack } from './back.js';
import { createFlip } from './flip.js';
import { buildFront, readInk } from './front.js';
import { css, isBack, lay } from './sheet.js';
import { createSound } from './sound.js';
import { watch } from './watch.js';

const STEP = 1 / 120,
  CALM = 1 / 30, // 쉬고 있을 때는 덜 계산하고 덜 그린다
  YAW = 28,
  query = new URLSearchParams(location.search),
  still = query.has('still'), // 검사용. 저절로 움직이지 않고 app.step으로 한 장씩 넘긴다
  root = document.documentElement,
  $ = id => document.getElementById(id);

const main = $('front'),
  canvas = $('view'),
  corner = $('corner'),
  mute = $('mute'),
  zoom = $('zoom'),
  { header, parts } = buildFront(main, content),
  sound = createSound();
header.append(mute);
corner.querySelector('span').textContent = content.flip[0];
mute.textContent = content.sound[0];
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
  seen = false, // 한 번이라도 뒤집었는가
  keyed = false, // 마지막 손짓이 키보드였는가
  quiet = false, // 놀라게 하지 않고 입력창을 고른다
  asleep = 0; // 마지막 사건 뒤로 지난 시간
const wake = () => (asleep = 0),
  behind = () => isBack(pose),
  // 좁은 화면에서는 덜 물러나야 몸짓이 읽힌다
  far = () => (innerWidth < 760 ? 0.9 : 0.85);

/* ---------- 뒷면 짓기 ---------- */
function build() {
  const before = main.style.transform;
  main.style.transform = 'none';
  const origin = main.getBoundingClientRect();
  size = { w: main.offsetWidth, h: main.offsetHeight };
  const list = parts.map(part => {
    const target = part.front.box ?? part.front.target;
    if (target) part.rect = { left: 0, top: 0, width: target.offsetWidth, height: target.offsetHeight };
    // 눌려서 작아진 단추도 제 크기로 잰다
    for (let el = target; el && el !== main; el = el.offsetParent) {
      part.rect.left += el.offsetLeft;
      part.rect.top += el.offsetTop;
    }
    part.back = part.kind.back({ w: (part.rect?.width ?? 0) / unit, unit, spec: part.spec, front: part.front });
    part.front.start?.(part.back.act);
    return { part, rect: part.rect ?? null };
  });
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
    part.back.on(name, value);
    wake();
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
        at: e => (behind() ? back.at(e) : { x: e.clientX, y: e.clientY + scrollY }),
        rect: () => part.rect,
        quiet: () => quiet,
        back: e => behind() && e.target === canvas,
        poke: part.front.poke,
      },
    );
}
const middle = ({ rect: r }) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// 뒤집은 채로도 바로 칠 수 있게 입력창을 골라 둔다. 키보드로 뒤집었으면 있던 자리를 지키고, 손가락이면 자판이 올라오므로 하지 않는다
const field = parts.find(p => p.front.target?.tagName === 'INPUT')?.front.target;
function ready() {
  if (keyed || !matchMedia('(pointer: fine)').matches) return;
  quiet = true;
  field?.focus({ preventScroll: true });
  quiet = false;
}
// 크게 볼 때는 지금 일하는 자리를 따라다닌다
function follow(dt) {
  const part = last ?? parts.find(p => p.rect),
    { x, y } = middle(part),
    way = part.kind.wander ? part.back.act.workers[0].body.x * unit : 0,
    k = focus ? 1 - Math.exp(-dt * 5) : 1;
  focus ??= { x: x - way, y: y - unit * 0.3 };
  focus.x += (x - way - focus.x) * k;
  focus.y += (y - unit * 0.3 - focus.y) * k;
  focus.top = scrollY;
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
    let order = 0;
    for (const { back: b } of parts) {
      b.act.caught({ first: !seen, order, eye: (YAW * Math.PI) / 180 });
      order += b.act.workers.length;
    }
    seen = true;
    ready();
  }
  for (const part of parts) {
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
  back.look(pose, scrollY, scale, big && focus);
  back.point(finger, over || parts.some(p => p.back.act.near));
}
// 앞면만 보일 때는 뒷면을 그리지 않는다
const draw = force => (force || flip.k > 0) && back.draw();

if (back) {
  parts.forEach(connect);
  addEventListener('pointermove', e => {
    over = e.target === canvas || main.contains(e.target);
    if (over) finger = behind() ? back.at(e) : { x: e.clientX, y: e.clientY + scrollY };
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
  for (const el of [canvas, corner, zoom, mute]) el.addEventListener('mousedown', e => e.preventDefault());
  mute.onclick = () => (mute.textContent = content.sound[sound.toggle() ? 0 : 1]);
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
      wake();
    }, 150);
  });

  // 뒤집힌 모습을 미리 한 번 그려 두면 처음 뒤집을 때 끊기지 않는다
  back.look(lay(1, { yaw: YAW, scale: far(), width: size.w }), scrollY, far());
  back.draw();
  step(0);
  if (!still) {
    let before = performance.now(),
      owed = 0;
    const frame = now => {
      requestAnimationFrame(frame);
      owed += Math.min(0.05, (now - before) / 1000);
      before = now;
      if (asleep > 6 && owed < CALM) return;
      const goal = flip.goal;
      step(owed);
      if (goal !== corner.classList.contains('home') * 1) label();
      owed = 0;
      draw();
    };
    requestAnimationFrame(frame);
    setTimeout(sound.prepare, 600);
  }
  window.app = { parts, back, flip, step, draw, label, sheet: () => ({ pose, size, unit }) };
}
root.classList.add('ready');
if (still) root.classList.add('still');
