// 주인공의 모양을 실제 방의 빛에서 돌려 보는 화면(figure.html). 작업할 때만 쓴다.
import { createBody } from '../worker/body.js';
import { BUILD, POSES } from './hero.js';
import { createSway } from './letters.js';
import { define } from './opening.js';
import { furnishOpening } from './opening-props.js';
import { createStage } from './stage.js';

const canvas = document.getElementById('view'),
  stage = await createStage(canvas),
  set = await stage.add(define('wide'), furnishOpening),
  stand = { ...POSES.stand },
  body = createBody(stand, BUILD),
  hero = { body, depth: 0, shake: 0, chalked: 0, prop: 0, sway: createSway() },
  view = { turn: 0, scale: 2.4, x: 0, y: 0.5 };
body.z = 0.95;
const fit = () => {
  const [w, h] = [innerWidth, innerHeight],
    unit = Math.min(h * 0.2, w * 0.4);
  stage.size(w, h);
  set.fit({ anchor: { x: w / 2, y: h * 0.92, unit }, lines: [] });
};
const draw = () => {
  Object.assign(body.now, stand, { turn: view.turn });
  body.plant();
  set.look({ turn: 176, tilt: 4, pull: 2200 * (1 / view.scale - 1) }, 1, { x: view.x, y: view.y });
  set.pose(hero, 0);
  set.point(null, 0, false);
  stage.draw();
};
fit();
await set.prepare(hero);
draw();
let last = null;
canvas.onpointerdown = e => (canvas.setPointerCapture(e.pointerId), (last = e.clientX));
canvas.onpointerup = () => (last = null);
canvas.onpointermove = e => {
  if (last === null) return;
  view.turn += (e.clientX - last) * 0.01;
  last = e.clientX;
  draw();
};
addEventListener('resize', () => (fit(), draw()));
window.figure = { view, draw, stand, body };
document.documentElement.classList.add('loaded');
