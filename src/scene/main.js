// 시작하는 곳. 화면을 하나씩 넘기고, 한 장으로 뒤집고, 다 돌면 카메라가 다가간다. 화면마다의 일은 *-page.js에 있다.
import { createFlip } from '../flip.js';
import { css, isBack, lay } from '../sheet.js';
import { clamp, ease } from '../util.js';
import { createEdge, DEEP } from './edge.js';
import { createLost } from './lost-page.js';
import { createNight } from './night-page.js';
import { createOpening } from './opening-page.js';
import { readInk } from './paper.js';
import { createPrice } from './price-page.js';
import { createProduct } from './product-page.js';
import { createSlack } from './slack.js';
import { createSound } from './sound.js';
import { createStage } from './stage.js';
import { createTrial } from './trial-page.js';

const STEP = 1 / 120,
  FAR = 0.84, // 좁은 화면에서 뒷면을 보는 크기. 종이의 가장자리까지 들어온다
  DARK = 0.34, // 뒤에서 방을 옮길 때 어두워지는 시간
  LIGHT = 0.55, // 다음 방이 밝아지는 시간
  DAY = 1440,
  query = new URLSearchParams(location.search),
  still = query.has('still'), // 검사용. 저절로 움직이지 않고 app.step으로 한 장씩 넘긴다
  root = document.documentElement,
  $ = id => document.getElementById(id),
  main = $('front'),
  track = $('track'),
  canvas = $('view'),
  corner = $('corner'),
  hour = $('hour'),
  dots = [...$('scenes').children],
  calm = matchMedia('(prefers-reduced-motion: reduce)'),
  fixed = matchMedia('(pointer: coarse)').matches; // 손가락으로 쓰는 기기는 창의 크기를 끌어 바꾸지 않는다. 끝을 붙드는 두 사람도 없다

let stage = null,
  line = Promise.resolve(), // 방을 짓는 차례
  perf = null,
  pose = lay(0),
  near = 0, // 주인공에게 다가간 정도
  seen = 0, // 뒷면이 다 보인 뒤 지난 시간
  visits = 0,
  faced = false, // 이번에 뒤집힌 것을 뒤의 사람들이 알아챘다
  finger = null,
  over = false,
  swap = null, // 뒤에서 방을 옮기는 중: { to, t }
  want = null, // 뒤집거나 옮기는 중에 고른 화면. 끝나는 대로 간다
  moved = -1e4, // 마지막으로 화면을 옮긴 때
  coasting = false, // 화면을 넘긴 그 손짓의 관성이 아직 남아 있다
  linger = 0, // 이 화면에 머문 시간
  morning = false, // 다시 켰다. 다음 장면은 이튿날 아침이다
  time = null, // 시계: { now, from, to, k }. 화면을 옮기면 그 사이의 시간이 흘러간다
  tilt = { x: 0, y: 0 }, // 커서를 따라 시점이 조금 움직인다
  aim = { x: 0, y: 0 },
  shot = { x: 0, y: 1, tall: 0, yaw: 0 }; // 카메라가 향한 자리, 주인공의 크기, 더 돌아본 각도
const rooms = new Map(), // 짓고 있거나 다 지은 방
  frames = new Map(), // 세우기는 했으나 아직 빛을 담지 않은 방까지
  behind = () => isBack(pose),
  wide = () => innerWidth / innerHeight > 0.8,
  // 휴대폰처럼 좁은 화면에서는 다가가지 않는다. 다가가면 함께 일하는 사람들이 화면 밖으로 밀려난다
  small = () => !wide() || innerHeight < 520,
  zoomed = () => (visualViewport?.scale ?? 1) > 1.05, // 확대해서 보는 중에는 미는 손짓이 화면을 넘기지 않는다
  edge = createEdge(),
  slack = createSlack(),
  link = { behind, canvas, now: null, shut: false }; // 화면들이 함께 보는 것
// 뒷면을 다 보인 다음 카메라가 볼 자리와 크기: { x, y, tall, yaw }
function aimAt(page) {
  if (!small()) return page.frame();
  // 종이 한 장이 다 보이는 채로 있는다. 누가 종이의 끝을 벗어나 있으면 그쪽으로 비켜서고, 그래도 넘치면 조금 물러난다
  const { x, y, unit } = page.place,
    people = (page.set?.props.dolls ?? []).filter(d => d.group.visible).map(d => d.hip),
    middle = { x: (x - innerWidth / 2) / unit, y: (y - innerHeight / 2) / unit },
    fit = (key, size, below, above) => {
      const list = people.map(p => p[key]),
        [low, high] = [Math.min(middle[key], ...list) - below, Math.max(middle[key], ...list) + above],
        scale = Math.min(FAR, size / unit / (high - low));
      return { low, high, scale, half: size / unit / 2 };
    },
    across = fit('x', innerWidth * 0.94, 0.7, 0.7),
    along = fit('y', innerHeight * 0.86, 0.8, 1),
    scale = Math.min(across.scale, along.scale),
    keep = ({ low, high, half }, at) =>
      high - low > (half * 2) / scale ? (low + high) / 2 : clamp(at, high - half / scale, low + half / scale);
  return { x: keep(across, middle.x), y: keep(along, middle.y), tall: (scale * unit) / innerHeight };
}
// 뒷면에서 비치는 부품을 누른 것. 손가락은 화면을 넘기려고 쓸었을 수도 있으므로, 제자리에서 뗐을 때만 누른 것으로 친다
link.tap = (e, act) => {
  if (e.pointerType !== 'touch') return act();
  const page = link.now,
    end = up => {
      if (up.pointerId !== e.pointerId) return;
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      if (up.type === 'pointerup' && link.now === page && Math.hypot(up.clientX - e.clientX, up.clientY - e.clientY) < 14) act();
    };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
};
// 없는 주소(404.html)에는 화면이 하나뿐이다
const pages = document.querySelector('.lost')
    ? [createLost(link)]
    : [createOpening(link), createProduct(link), createTrial(link), createPrice(link), createNight(link)],
  sound = createSound($('sound')),
  live = () => !!link.now.set?.ready, // 지금 화면의 뒷면을 그릴 준비가 되었는가
  at = () => pages.indexOf(link.now),
  flip = createFlip(corner, {
    quick: () => calm.matches,
    last: () => at() === pages.length - 1 && !coasting && !zoomed() && performance.now() - moved > 1100,
  });

/* ---------- 화면 옮기기 ---------- */
function show(page) {
  link.now?.letGo?.();
  link.now = page;
  edge.clear();
  slack.cancel();
  const i = at();
  track.style.setProperty('--at', i);
  linger = 0;
  if (!link.shut) tick(page, morning); // 문을 닫은 뒤에는 시계를 돌릴 사람도 없다
  morning = false;
  root.classList.toggle('big', !!page.big);
  canvas.setAttribute('aria-label', page.scene);
  pages.forEach((p, k) => (p.section.inert = k !== i));
  dots.forEach((d, k) => (k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
  finger = null;
}
// 시각은 하루의 몇 분째인가로 센다
const minutes = clock => {
    const [half, rest] = clock.split(' '),
      [h, m] = rest.split(':').map(Number);
    return (half === '오후' && h < 12 ? h + 12 : h) * 60 + m;
  },
  read = m => {
    const h = Math.floor(m / 60) % 24;
    return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  };
function tick(page, overnight = false) {
  let to = minutes(page.clock);
  if (!time) time = { now: to, to, from: to, k: 1 };
  time.now %= DAY;
  if (overnight && to < time.now) to += DAY;
  Object.assign(time, { from: time.now, to, k: calm.matches ? 1 : 0 });
  if (time.k) time.now = to;
  hour.textContent = $('clock').textContent = read(time.now);
}
function pass(dt) {
  if (time.k >= 1) return;
  time.k = Math.min(1, time.k + dt / 1.1);
  time.now = time.from + (time.to - time.from) * ease(time.k);
  hour.textContent = $('clock').textContent = read(time.now);
}
// 가게 문을 닫거나 연다. 닫으면 마지막 장면 말고는 글자가 모두 누워 있고, 눌리지도 뒤집히지도 않는다
const resting = page => link.shut && page !== pages.at(-1);
link.close = on => {
  link.shut = on;
  root.classList.toggle('shut', on);
  for (const page of pages) {
    if (!page.lie) continue;
    page.lie(on);
    for (const el of page.section.querySelectorAll('.keep')) {
      if ('disabled' in el) el.disabled = on;
      else (el.setAttribute('aria-disabled', on), on ? el.removeAttribute('tabindex') : (el.tabIndex = 0));
    }
  }
};
// 다시 켠다. 밤이 지나고 새 아침이 온다. 단추가 있는 자리가 같아서, 화면을 옮기지 않고 불만 켜면 첫 화면이다
function wake() {
  if (swap || (flip.k > 0 && flip.k < 1)) return false;
  link.close(false);
  morning = true;
  if (flip.k === 1) return go(0);
  root.classList.add('jump', 'dawn');
  show(pages[0]);
  void track.offsetWidth;
  root.classList.remove('jump');
  for (const page of pages) (page.renew(), page.paint()); // 어제의 글자가 남아 보이지 않게 바로 그린다
  canvas.setAttribute('aria-label', pages[0].scene);
  moved = performance.now();
  setTimeout(() => root.classList.remove('dawn'), 1800);
  return true;
}
const busy = () => !!swap || (flip.k > 0 && flip.k < 1);
function go(to) {
  if (to < 0 || to >= pages.length || busy() || to === at()) return false;
  want = null;
  moved = performance.now();
  // 문을 닫은 뒤에는 뒤에 아무도 없다. 앞면으로 돌아와서 옮긴다
  if (flip.k === 1 && resting(pages[to])) return ((flip.goal = 0), (want = to), true);
  if (flip.k === 1) swap = { to, t: 0, way: Math.sign(to - at()), lift: 0 };
  else show(pages[to]);
  if (location.hash) history.replaceState(null, '', location.pathname + location.search); // 다시 열면 아침부터다
  return true;
}
go.at = at;
// 콕 집어 고른 화면은 바쁜 중에도 잊지 않는다
const ask = to => go(to) || (want = busy() ? to : null);
// 뒷면을 쓸 수 없게 되었다. 앞면만 남긴다
function lose() {
  root.classList.remove('coming');
  root.classList.add('no-back');
  flip.goal = flip.k = 0;
  swap = null;
  canvas.style.opacity = '';
}
Object.assign(link, { flip, go, wake, pages, able: () => !root.classList.contains('no-back') });
go.next = () => go((at() + 1) % pages.length);
dots.forEach((d, i) => d.addEventListener('click', () => ask(i)));

let rolled = 0, // 휠이 한쪽으로 구른 거리
  wheeled = 0,
  pace = 0; // 휠의 요즘 세기. 관성은 줄기만 하므로, 다시 세지면 새 손짓이다
addEventListener('wheel', e => {
  if (e.ctrlKey || zoomed()) return;
  const now = performance.now(),
    far = Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1),
    // 미끄러지며 남은 휠은 한 번 멈출 때까지 세지 않는다
    rest = now - wheeled > 160;
  wheeled = now;
  if (rest || far > pace * 1.6 + 12 || (far >= 90 && far >= pace * 0.98 && now - moved > 1100)) coasting = false; // 마우스 휠은 세기가 고르다
  pace = rest ? far : pace + (far - pace) * 0.35;
  if (rest) rolled = 0;
  if (coasting || now - moved < (rest ? 500 : 1100)) return;
  rolled += e.deltaY * (e.deltaMode ? 30 : 1);
  if (Math.abs(rolled) > 70) ((coasting = go(at() + Math.sign(rolled))), (rolled = 0));
}, { passive: true }); // prettier-ignore
addEventListener('keydown', e => {
  const way = { PageDown: 1, ArrowDown: 1, PageUp: -1, ArrowUp: -1 }[e.key];
  // 글자를 고르거나(Shift, Command) 한글을 조합하는 중의 화살표는 화면을 넘기지 않는다
  if (way && !e.repeat && !e.isComposing && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) go(at() + way);
});
let swipe = null;
addEventListener('touchstart', e => {
  coasting = false;
  swipe = e.touches.length > 1 || zoomed() ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true }); // prettier-ignore
addEventListener('touchmove', e => {
  if (!swipe || root.classList.contains('grabbing')) return;
  const far = swipe.y - e.touches[0].clientY;
  if (Math.abs(far) < 56 || Math.abs(far) < Math.abs(swipe.x - e.touches[0].clientX) * 1.3) return;
  swipe = null;
  coasting = go(at() + Math.sign(far));
}, { passive: true }); // prettier-ignore

/* ---------- 재기 ---------- */
// 화면마다 제자리에 놓았을 때의 글자와 부품의 자리를 잰다
function measure(list = pages, sized = true) {
  const before = main.style.transform,
    was = at();
  const { shut } = link;
  root.classList.add('jump');
  if (shut) link.close(false); // 선 자리에서 잰다
  main.style.transform = 'none';
  if (sized) stage?.size(innerWidth, innerHeight);
  list.forEach(page => {
    root.classList.toggle('big', !!page.big);
    // 불을 끄면 제목은 사라지고 "영업 종료"가 된다. 뒤에 비치는 글도 그렇다
    const header = readInk(document.querySelector('header')),
      open = text => header.map(l => (l.text.startsWith('영업') ? { ...l, text } : l));
    track.style.setProperty('--at', pages.indexOf(page));
    page.place = page.anchor();
    page.choose();
    if (stage && !page.set?.ready) build(page).catch(lose); // 화면을 돌려 구도가 바뀌면 그 구도의 방을 새로 짓는다
    if (!page.set) return;
    const said = page.section.querySelector('.said'),
      style = getComputedStyle(said),
      size = parseFloat(style.fontSize),
      box = page.section.getBoundingClientRect(),
      find = q => page.section.querySelector(q).getBoundingClientRect();
    page.set.fit({
      anchor: page.place,
      lines: [...open(page.state ?? '영업 중'), ...readInk(page.section)],
      late: [...open('영업 종료'), ...readInk(page.section, '[data-dry], h2, .lead')],
      say: {
        size,
        font: `${style.fontWeight} ${size}px ${style.fontFamily}`,
        ...(page.big
          ? { left: true, x: box.left + said.offsetLeft, y: box.top + said.offsetTop, line: parseFloat(style.lineHeight) }
          : { x: box.left + box.width / 2, y: box.top + said.offsetTop + size * 0.6 }),
      },
      find,
      ink: q => readInk(page.section.querySelector(q), 'none'),
    });
  });
  track.style.setProperty('--at', was);
  root.classList.toggle('big', !!pages[was].big);
  main.style.transform = before;
  if (shut) link.close(true);
  void track.offsetWidth;
  root.classList.remove('jump');
}

/* ---------- 진행 ---------- */
function step(dt) {
  if (want !== null && !busy()) go(want);
  if (!live() && flip.goal && !swap) flip.k = Math.min(flip.k, 0.06); // 아직 준비 중이면 들썩이며 기다린다
  flip.step(dt);
  if (!live() && !swap && flip.k < 1) flip.k = Math.min(flip.k, 0.06);
  if (swap) {
    // 방을 옮기는 중에 되돌리면 옮기기부터 마친다. 다음 방이 아직이면 그만둔다
    if (!flip.goal && link.now !== pages[swap.to] && !pages[swap.to].set?.ready) ((swap = null), (canvas.style.opacity = ''));
    else flip.k = 1;
  }
  // 뒤에서 옮기기: 어두워진 사이에 방을 바꾼다. 다음 방이 아직이면 어두운 채로 기다린다
  if (swap) {
    const next = pages[swap.to];
    swap.t += dt;
    if (link.now !== next && swap.t >= DARK) {
      swap.t = DARK;
      if (next.set?.ready) {
        show(next);
        next.set.show();
        near = 0.35;
        const f = aimAt(next);
        shot = { x: f.x, y: f.y, tall: f.tall, yaw: f.yaw ?? 0 };
        next.flipped();
      }
    }
    // 카메라가 바닥을 지나 아래층으로 내려가듯 옮긴다
    const there = link.now === next,
      k = there ? 1 - clamp((swap.t - DARK) / LIGHT, 0, 1) : clamp(swap.t / DARK, 0, 1);
    swap.lift = calm.matches ? 0 : swap.way * (there ? -1.5 * k ** 3 : 1.5 * k ** 2);
    canvas.style.opacity = 1 - k;
    if (there && !k) ((swap = null), (canvas.style.opacity = ''));
  }
  const page = link.now,
    settled = flip.k === 1 && flip.goal === 1;
  seen = settled ? seen + dt : 0;
  // 다 돌고 나서 한 박자 멈췄다가 다가간다. 처음에는 정적이 더 길다
  const wait = calm.matches ? 0 : visits > 1 ? 0.15 : 0.75,
    long = calm.matches ? 0.01 : visits > 1 ? 1.5 : 2.7,
    goal = settled && seen > wait ? 1 : 0;
  near = clamp(near + (goal ? dt / long : -dt / 0.55), 0, 1);
  const k = ease(ease(near));

  // 멀어지면 전체, 다가가면 그 화면이 고른 틀. 좁은 화면은 다가가지 않고 비스듬한 각도만 조금 바로 선다
  const frame = aimAt(page),
    follow = 1 - Math.exp(-dt * 1.8),
    snap = flip.k < 0.5 || !shot.tall ? 1 : follow;
  shot.tall += (frame.tall - shot.tall) * snap;
  shot.yaw += ((frame.yaw ?? 0) - shot.yaw) * snap;
  const far = small() ? FAR : 0.8,
    close = clamp((innerHeight * shot.tall) / page.place.unit, 0.3, 3.4),
    scale = 1 / (1 / far + (1 / close - 1 / far) * k);
  tilt.x += (aim.x - tilt.x) * Math.min(1, dt * 2.5);
  tilt.y += (aim.y - tilt.y) * Math.min(1, dt * 2.5);
  pose = lay(flip.k, { yaw: 17 - k * 8 + shot.yaw * k, pitch: 8 - k * 3, scale, width: innerWidth });
  pose.turn += tilt.x * 2.6 * k;
  pose.tilt += tilt.y * 1.4 * k;
  // 주인공이 멀리 가면 카메라도 조금 따라간다
  shot.x += (frame.x - shot.x) * follow;
  shot.y += (frame.y - shot.y) * (flip.k < 0.5 ? 1 : follow);

  // 모서리를 끌고 있는 동안은 아직 넘어온 것이 아니다. 놓아서 뒤로 넘어가기로 정해지면 알아챈다
  if (pose.turn < 100) faced = false;
  else if (flip.goal && !faced) {
    faced = true;
    visits++;
    page.flipped();
  }
  if (resting(page)) flip.goal = 0;
  else for (let left = dt; left > 1e-6; left -= STEP) (slack.busy ? slack : page).step(Math.min(STEP, left));
  for (const { kind, x } of slack.sounds) sound.play(kind, { x });
  slack.sounds.length = 0;
  if (!resting(page)) page.paint();
  sound.hear(page, behind());
  pass(dt);
  hint(dt, settled);

  const turned = flip.k > 0;
  root.classList.toggle('turned', turned);
  root.classList.toggle('behind', behind());
  root.classList.toggle('settled', settled && seen > (visits > 1 ? 0.4 : 4));
  if (turned) {
    main.style.transform = behind() ? 'none' : css(pose);
    main.style.setProperty('--dim', (Math.min(1, pose.turn / 90) * 0.4).toFixed(3));
  } else if (main.style.transform) main.style.transform = '';
  if (!turned || !live()) return;
  const { set } = page;
  if (stage.now() !== set) set.show();
  set.look(pose, k, shot, swap?.lift);
  set.pose(page.actor, dt);
  set.point(finger, dt, over || page.near());
  if (edge.busy) {
    const ends = DEEP.map((z, i) => set.ends(z)[i]);
    for (let left = dt; left > 1e-6; left -= STEP) edge.step(Math.min(STEP, left), ends);
    for (const { kind, ...how } of edge.sounds) sound.play(kind, how);
    edge.sounds.length = 0;
  }
  set.guard(edge);
  const said = page.section.querySelector('.said');
  set.say(said.textContent, said.classList.contains('on'), dt);
}
// 말없이 알려 주는 것 둘. 한 번도 뒤집지 않았으면 모서리가 들썩이고, 한 화면을 오래 봤으면 다음 화면의 점이 숨을 쉰다
function hint(dt, settled) {
  linger += dt;
  const last = at() === pages.length - 1,
    waits = link.now.waits?.() ?? false, // 뒤에서 누가 기다린다
    show = !flip.k && (waits || (!visits && linger > 7)) && (linger - 1) % 6 < 1.2,
    next = settled && !last && linger > 26;
  corner.classList.toggle('nudge', show);
  dots.forEach((d, i) => d.classList.toggle('cue', next && i === at() + 1));
  hour.classList.toggle('on', settled && (time.k < 1 || linger < 3.2));
  hour.style.setProperty('--i', at());
}
const draw = force => live() && (force || flip.k > 0) && stage.draw();
const label = () => (corner.querySelector('.label').textContent = flip.goal ? '못 본 걸로 하기' : '뒤집지 마세요');

/* ---------- 손짓 ---------- */
addEventListener('pointermove', e => {
  aim = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
  over = e.target === canvas || main.contains(e.target);
  if (over && live()) finger = behind() ? link.now.set.at(e) : { x: e.clientX, y: e.clientY };
});
root.addEventListener('pointerleave', () => (over = false));
for (const el of [canvas, corner]) el.addEventListener('mousedown', e => e.preventDefault()); // 치던 자리를 잃지 않는다
let timer = 0;
let size = { w: innerWidth, h: innerHeight, x: screenX };
addEventListener('resize', () => {
  const far = innerWidth - size.w + (innerHeight - size.h) * 0.6,
    left = Math.abs(screenX - size.x) > Math.abs(innerWidth - size.w) / 2; // 왼쪽 끝을 끌면 창의 자리도 함께 바뀐다
  size = { w: innerWidth, h: innerHeight, x: screenX };
  if (behind()) {
    stage.peek(innerWidth, innerHeight);
    if (far) squeeze(clamp(far, -150, 150), left ? -1 : 1);
  }
  clearTimeout(timer);
  timer = setTimeout(behind() ? settle : measure, behind() ? 260 : 120);
});
// 뒤에서는 연기가 한창이므로 한꺼번에 재지 않는다: 그림판, 지금 방, 나머지 방을 한 번에 하나씩
function settle(left = null) {
  if (!left) stage.size(innerWidth, innerHeight);
  else measure([left[0]], false);
  const rest = left ? left.slice(1) : [link.now, ...pages.filter(p => p !== link.now)];
  if (rest.length) timer = setTimeout(settle, 50, rest);
}
// 창을 좁히거나 넓히면 화면의 양 끝을 붙들던 두 사람이 떠밀리고, 방 안의 사람들도 휘청한다
function squeeze(far, side) {
  if (!live() || swap || near < 0.9 || fixed) return;
  if (link.now.alone || link.now.empty?.()) return; // 모두 집에 갔다. 막을 사람이 없다
  edge.on(far, side);
  for (const { body, state } of link.now.cast())
    if (state !== 'gone') body.speed.roll = clamp(body.speed.roll + side * far * 0.012, -2.2, 2.2);
}
// 창을 다른 모니터로 옮기면 크기는 같아도 점의 촘촘함이 달라진다
(function dense() {
  const now = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
  now.addEventListener('change', () => (measure(), dense()), { once: true });
})();

/* ---------- 다른 탭에 갔다 오기 ---------- */
// 뒤를 보다가 떠나면 모두 퍼져 쉰다. 떠나는 순간에 자세를 바꿔 두므로, 돌아온 첫 장면부터 쉬는 모습이다
const title = document.title;
let left = 0; // 떠난 때
function away() {
  left = performance.now();
  if (!live() || swap || perf || near < 0.9 || flip.goal !== 1 || link.now.empty?.()) return;
  if (!slack.start(link.now.cast())) return;
  document.title = '(쉬는 중) 무인';
  link.now.set.pose(link.now.actor, 0);
  draw();
}
function home() {
  document.title = title;
  if (performance.now() - left < 1200) slack.cancel();
}
document.addEventListener('visibilitychange', () => (document.hidden ? away() : home()));
for (const name of ['pointerdown', 'keydown']) addEventListener(name, slack.hurry, { passive: true });

/* ---------- 시작 ---------- */
if (still) root.classList.add('still');
show(pages[clamp((parseInt(location.hash.slice(1), 10) || 1) - 1, 0, pages.length - 1)]);
addEventListener('hashchange', () => ask(clamp((parseInt(location.hash.slice(1), 10) || 1) - 1, 0, pages.length - 1)));
for (const page of pages) page.paint();
measure();
root.classList.add('ready');
if (!still) {
  let before = performance.now(),
    was = 0,
    idle = 0; // 마지막 손짓 뒤로 지난 시간
  for (const name of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(name, () => (idle = 0), { passive: true });
  const frame = now => {
    requestAnimationFrame(frame);
    const ms = now - before;
    // 오래 손대지 않으면 한 장씩 건너뛰어 기기를 식힌다. 뒷면은 가만히 구경하는 자리라 1분은 매끄럽게 둔다
    idle += ms / 1000;
    if (!perf && idle > (flip.k ? 60 : 6) && (seen > 9 || !flip.k) && ms < 30) return void (idle -= ms / 1000);
    before = now;
    const from = performance.now();
    step(Math.min(0.05, ms / 1000));
    if (was !== flip.goal) label((was = flip.goal));
    // 앞면에서 한숨 돌리는 사이에 뒤집을 준비를 마저 한다
    if (root.classList.contains('loaded') && live() && !flip.k && !flip.goal && link.now.set.cold && linger > 1 && idle > 0.15)
      link.now.set.warm();
    draw();
    perf?.(ms, performance.now() - from);
  };
  requestAnimationFrame(frame);
}
// 404에서 길을 찾아 준 일꾼이 출근한다. 새벽 4시 4분에서 아침 9시로, 처음부터 뒤집힌 채 연다
function arrive() {
  history.replaceState(null, '', location.pathname + location.search);
  if (!root.classList.contains('coming') || flip.goal) return;
  link.now.actor.arrive();
  flip.k = flip.goal = 1;
  time = { now: 4 * 60 + 4 };
  tick(link.now);
  linger = 0;
  // 카메라는 이미 사다리 곁에 있다
  seen = near = 1;
  const f = aimAt(link.now);
  shot = { x: f.x, y: f.y, tall: f.tall, yaw: f.yaw ?? 0 };
  root.classList.remove('coming');
}
// 화면 하나의 뒷면을 준비한다. 여는 중에 화면을 돌려도 방마다 한 번씩, 차례로 짓는다
function build(page) {
  const { def } = page;
  if (!rooms.has(def)) rooms.set(def, (line = line.then(() => raise(page, def))));
  return rooms.get(def);
}
async function raise(page, def) {
  // 차례를 기다리거나 짓는 사이에 화면을 돌렸으면 그만둔다. 다시 돌리면 그때 이어서 짓는다
  if (page.def !== def) return rooms.delete(def);
  if (!frames.has(def)) frames.set(def, await stage.add(def, page.furnish));
  const set = frames.get(def);
  page.keep(set);
  if (page.set !== set) return rooms.delete(def);
  measure([page], false); // 이 화면만 잰다. 다시 재면 이미 올려 둔 다른 방의 종이까지 다시 올리게 된다
  await new Promise(done => setTimeout(done));
  await set.prepare(page.actor);
}
// 절전이나 앱 전환으로 그래픽 장치가 끊기면 앞면으로 돌아와 기다렸다가, 되살아나면 보던 장면을 다시 연다. 방을 짓는 중에 끊겨도 같다
canvas.addEventListener('webglcontextlost', lose);
canvas.addEventListener('webglcontextrestored', () => {
  if (performance.now() < 1e4) return; // 열자마자 끊기는 기기에서 되풀이하지 않는다
  history.replaceState(null, '', `${location.pathname}${location.search}#${at() + 1}`);
  location.reload();
});
try {
  // 앞면이 먼저 보이고, 뒷면은 그다음에 틈틈이 준비한다
  await document.fonts?.ready;
  if (!still) await sound.open().catch(error => console.warn('소리를 열 수 없습니다', error));
  if (!still) await new Promise(done => setTimeout(done, 120));
  stage = await createStage(canvas);
  stage.size(innerWidth, innerHeight);
  while (!live()) await build(link.now);
  if (location.hash === '#come') arrive();
  root.classList.add('first');
  for (const page of pages) if (!page.set?.ready) await build(page);
  if (!link.now.alone && !fixed) await stage.guard();
} catch (error) {
  // WebGL이 안 되는 기기: 앞면은 그대로 쓴다. 몇 장만 준비되었으면 중간에 막히므로 아예 접는다
  console.warn('뒷면을 그릴 수 없습니다', error);
  lose();
}
if (query.has('perf') && live()) perf = (await import('./perf.js')).createPerf({ stage, page: () => link.now, flip, go });
window.app = {
  edge,
  slack,
  away,
  home,
  pages,
  page: () => link.now,
  go,
  flip,
  stage,
  step,
  draw,
  label,
  live,
  sound,
  sheet: () => ({ pose, near }),
};
root.classList.add('loaded');
if (!still) sound.load().catch(error => console.warn('소리를 틀 수 없습니다', error));
