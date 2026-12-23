// 주인공의 모양을 실제 방의 빛에서 돌려 보는 화면(figure.html). 작업할 때만 쓴다.
import { createBody } from '../worker/body.js';
import { BUILD, POSES } from './hero.js';
import { createStage } from './stage.js';

const canvas = document.getElementById('view'),
  stage = await createStage(canvas),
  stand = { ...POSES.stand },
  body = createBody(stand, BUILD),
  hero = { body, depth: 0, shake: 0, chalked: 0 },
  view = { turn: 0, scale: 2.4, x: 0, y: 0.5 };
body.z = 0.95;
const fit = () => {
  const [w, h] = [innerWidth, innerHeight],
    unit = Math.min(h * 0.2, w * 0.4);
  stage.fit({ w, h, spot: { left: w / 2 - unit * 1.75, top: h * 0.71, width: unit * 3.5, height: unit * 0.84 }, lines: [] });
};
const draw = () => {
  Object.assign(body.now, stand, { turn: view.turn });
  body.plant();
  stage.look({ turn: 176, tilt: 4, pull: 2200 * (1 / view.scale - 1) }, 1, { x: view.x, y: view.y });
  stage.pose(hero, 0);
  stage.point(null, 0, false);
  stage.draw();
};
fit();
await stage.prepare(hero);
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
