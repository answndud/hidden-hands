// 시작하는 곳. 내용 파일로 앞면을 짓고, 같은 부품의 뒷면을 놓고, 둘을 사건으로 잇는다.
import { content } from './content.js';
import { createBack } from './back.js';
import { buildFront } from './front.js';
import { watch } from './watch.js';

const STEP = 1 / 120,
  CALM = 1 / 30, // 쉬고 있을 때는 덜 그린다
  query = new URLSearchParams(location.search),
  $ = id => document.getElementById(id);

const parts = buildFront($('front'), content),
  canvas = $('view');

let back = null;
try {
  const unit = parts[0].front.target.offsetHeight; // 일꾼의 키는 단추의 높이다
  back = createBack(canvas, { unit, yaw: Number(query.get('yaw') ?? 40) });
  parts.forEach(back.add);
} catch (error) {
  // WebGL이 안 되는 기기: 앞면은 그대로 쓴다
  console.warn('뒷면을 그릴 수 없습니다', error);
  document.body.classList.add('no-back');
  back = null;
}

for (const part of parts)
  watch(part.front.target, (name, value) => {
    if (!back) return;
    if (name === 'move') {
      value = back.toBack(value);
      part.at = value;
    }
    part.back.on(name, value);
    wake();
  });

let asleep = 0; // 마지막 사건 뒤로 지난 시간
const wake = () => (asleep = 0);

function step(dt) {
  asleep += dt;
  for (const part of parts) {
    for (let left = dt; left > 1e-6; left -= STEP) part.back.step(Math.min(STEP, left));
    part.front.leak(part.back.act);
    if (part.at) back.point(part, part.at, part.back.act.near);
  }
}

if (back) {
  const zoom = $('zoom');
  zoom.onclick = () => {
    const big = zoom.getAttribute('aria-pressed') !== 'true';
    zoom.setAttribute('aria-pressed', big);
    back.zoom = big ? 4 : 1;
    back.look();
    back.draw();
  };
  new ResizeObserver(() => {
    back.resize();
    back.draw();
  }).observe(canvas);
  back.resize();
  back.draw();

  // ?still 이면 저절로 움직이지 않는다. 검사가 app.step으로 한 장씩 넘긴다
  if (!query.has('still')) {
    let last = performance.now(),
      owed = 0;
    const frame = now => {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      owed += dt;
      if (asleep > 6 && owed < CALM) return;
      step(owed);
      owed = 0;
      back.draw();
    };
    requestAnimationFrame(frame);
  }
  window.app = { parts, back, step, draw: back.draw };
}
document.documentElement.classList.add('ready');
