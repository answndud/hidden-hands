// 시작하는 곳. 앞면의 단추와 뒷면의 주인공을 사건으로 잇고, 한 장으로 뒤집고, 다 돌면 카메라가 다가간다.
import { createFlip } from '../flip.js';
import { css, isBack, lay } from '../sheet.js';
import { clamp, ease } from '../util.js';
import { watch } from '../watch.js';
import { createHero } from './hero.js';
import { readInk } from './paper.js';
import { createStage } from './stage.js';

const STEP = 1 / 120,
  query = new URLSearchParams(location.search),
  still = query.has('still'), // 검사용. 저절로 움직이지 않고 app.step으로 한 장씩 넘긴다
  root = document.documentElement,
  $ = id => document.getElementById(id),
  main = $('front'),
  canvas = $('view'),
  corner = $('corner'),
  start = $('start'),
  said = document.querySelector('.said'),
  calm = matchMedia('(prefers-reduced-motion: reduce)'),
  hero = createHero(),
  flip = createFlip(corner, { quick: () => calm.matches });

let stage = null,
  live = false, // 뒷면을 그릴 준비가 되었는가
  pose = lay(0),
  near = 0, // 주인공에게 다가간 정도
  seen = 0, // 뒷면이 다 보인 뒤 지난 시간
  visits = 0,
  spot = null, // 단추의 네모
  finger = null,
  over = false,
  tilt = { x: 0, y: 0 }, // 커서를 따라 시점이 조금 움직인다
  aim = { x: 0, y: 0 },
  shot = { x: 0, y: 1 };
const behind = () => isBack(pose),
  wide = () => innerWidth / innerHeight > 0.8;

function measure() {
  const before = main.style.transform;
  main.style.transform = 'none';
  start.style.setProperty('--in', 0);
  const r = start.parentElement.getBoundingClientRect();
  spot = { left: r.left, top: r.top, width: r.width, height: r.height };
  stage?.fit({ w: innerWidth, h: innerHeight, spot, lines: readInk(main) });
  main.style.transform = before;
}

/* ---------- 앞면의 사건 → 주인공 ---------- */
const where = e => (behind() ? stage.at(e) : { x: e.clientX, y: e.clientY });
watch(start, (name, value) => hero.on(name, name === 'move' ? { ...stage_room(value) } : value), {
  at: where,
  rect: () => spot,
  back: e => behind() && e.target === canvas,
  poke: () => start.click(),
});
// 단추의 가운데에서 잰 px를 방의 길이로 바꾼다
function stage_room({ x, y }) {
  const unit = spot.height / 0.84;
  return { x: -x / unit, y: 0.5 - y / unit };
}
start.addEventListener('click', () => {
  said.textContent = '시작되었습니다. 앞으로는 아무것도 하지 않으셔도 됩니다.';
  said.classList.add('on');
});

/* ---------- 진행 ---------- */
function step(dt) {
  const was = pose.turn;
  if (!live && flip.goal) flip.k = Math.min(flip.k, 0.06); // 아직 준비 중이면 들썩이며 기다린다
  flip.step(dt);
  if (!live) flip.k = Math.min(flip.k, 0.06);
  const settled = flip.k === 1 && flip.goal === 1;
  seen = settled ? seen + dt : 0;
  // 다 돌고 나서 한 박자 멈췄다가 다가간다. 처음에는 정적이 더 길다
  const wait = calm.matches ? 0 : visits > 1 ? 0.15 : 0.75,
    long = calm.matches ? 0.01 : visits > 1 ? 1.5 : 2.7,
    goal = settled && seen > wait ? 1 : 0;
  near = clamp(near + (goal ? dt / long : -dt / 0.55), 0, 1);
  const k = ease(ease(near));

  // 멀어지면 전체, 다가가면 주인공이 화면 높이의 18%
  const far = wide() ? 0.8 : 0.84,
    unit = spot.height / 0.84,
    close = clamp((innerHeight * (wide() ? 0.205 : 0.135)) / unit, 1, 2.6),
    scale = 1 / (1 / far + (1 / close - 1 / far) * k);
  tilt.x += (aim.x - tilt.x) * Math.min(1, dt * 2.5);
  tilt.y += (aim.y - tilt.y) * Math.min(1, dt * 2.5);
  pose = lay(flip.k, { yaw: 17 - k * 8, pitch: 8 - k * 3, scale, width: innerWidth });
  pose.turn += tilt.x * 2.6 * k;
  pose.tilt += tilt.y * 1.4 * k;
  // 주인공이 멀리 가면 카메라도 조금 따라간다
  const x = clamp(hero.body.x * 0.45, -1.3, 0.6) + (wide() ? 0.12 : 0),
    follow = 1 - Math.exp(-dt * 1.8);
  shot.x += (x - shot.x) * follow;
  shot.y = wide() ? 1.5 : 1.7;

  if (was < 100 && pose.turn >= 100 && flip.goal) {
    visits++;
    hero.flipped();
  }
  for (let left = dt; left > 1e-6; left -= STEP) hero.step(Math.min(STEP, left));
  hero.sounds.length = 0; // 소리는 녹음이 오면 여기서 튼다
  start.style.setProperty('--in', (hero.depth + Math.sin(performance.now() * 0.07) * 0.025 * hero.shake * (hero.depth > 0.05)).toFixed(3));

  const turned = flip.k > 0;
  root.classList.toggle('turned', turned);
  root.classList.toggle('behind', behind());
  root.classList.toggle('settled', settled && seen > (visits > 1 ? 0.4 : 4));
  if (turned) {
    main.style.transform = behind() ? 'none' : css(pose);
    main.style.setProperty('--dim', (Math.min(1, pose.turn / 90) * 0.4).toFixed(3));
  } else if (main.style.transform) main.style.transform = '';
  if (!live) return;
  if (turned) {
    stage.look(pose, k, shot);
    stage.pose(hero, dt);
    stage.point(finger, dt, over || hero.near, hero.depth);
  }
}
const draw = force => live && (force || flip.k > 0) && stage.draw();
const label = () => (corner.querySelector('.label').textContent = flip.goal ? '못 본 걸로 하기' : '뒤집지 마세요');

/* ---------- 손짓 ---------- */
addEventListener('pointermove', e => {
  aim = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
  over = e.target === canvas || main.contains(e.target);
  if (over && live) finger = where(e);
});
root.addEventListener('pointerleave', () => (over = false));
for (const el of [canvas, corner]) el.addEventListener('mousedown', e => e.preventDefault()); // 치던 자리를 잃지 않는다
let timer = 0;
addEventListener('resize', () => {
  clearTimeout(timer);
  timer = setTimeout(measure, 120);
});

/* ---------- 시작 ---------- */
measure();
root.classList.add('ready');
if (still) root.classList.add('still');
let perf = null;
if (!still) {
  let before = performance.now(),
    was = 0,
    idle = 0; // 마지막 손짓 뒤로 지난 시간
  for (const name of ['pointermove', 'pointerdown', 'keydown']) addEventListener(name, () => (idle = 0));
  const frame = now => {
    requestAnimationFrame(frame);
    const ms = now - before;
    // 아무도 손대지 않고 가만히 보고 있으면 한 장씩 건너뛰어 기기를 식힌다. 앞면만 보일 때도 같다
    idle += ms / 1000;
    if (!perf && idle > 6 && (seen > 9 || !flip.k) && ms < 30) return void (idle -= ms / 1000);
    before = now;
    const from = performance.now();
    step(Math.min(0.05, ms / 1000));
    if (was !== flip.goal) label((was = flip.goal));
    draw();
    perf?.(ms, performance.now() - from);
  };
  requestAnimationFrame(frame);
}
try {
  // 앞면이 먼저 보이고, 뒷면은 그다음에 틈틈이 준비한다
  await document.fonts?.ready;
  if (!still) await new Promise(done => setTimeout(done, 120));
  stage = await createStage(canvas);
  measure();
  await new Promise(done => setTimeout(done));
  await stage.prepare(hero);
  live = true;
} catch (error) {
  // WebGL이 안 되는 기기: 앞면은 그대로 쓴다
  console.warn('뒷면을 그릴 수 없습니다', error);
  root.classList.add('no-back');
  flip.goal = 0;
}
if (query.has('perf') && live) perf = (await import('./perf.js')).createPerf({ stage, hero, flip, start });
window.app = { hero, flip, stage, step, draw, label, live: () => live, sheet: () => ({ pose, near, spot }) };
root.classList.add('loaded');
