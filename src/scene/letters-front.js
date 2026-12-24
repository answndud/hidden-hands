// 앞면에 "무인"의 획을 놓는다. three.js를 기다리지 않고 먼저 보이게 따로 부른다.
import { kindOf, LAYOUTS } from './letters.js';

const section = document.querySelector('.opening'),
  word = section?.querySelector('.word'),
  hold = section?.querySelector('.hold'),
  part = {};
let kind = null;

const set = (el, values) => {
  for (const [name, v] of Object.entries(values)) el.style.setProperty(`--${name}`, v);
};
export function place() {
  const now = kindOf(innerWidth, innerHeight);
  if (now === kind) return now;
  kind = now;
  const { strokes, texts } = LAYOUTS[kind];
  for (const [id, s] of Object.entries(strokes)) {
    const el = (part[id] ??= id === 'bar' ? hold : word.appendChild(document.createElement('i')));
    el.dataset.stroke = id;
    el.classList.add(s.kind);
    set(el, { x: s.x - s.w / 2, y: s.y, w: s.w, h: s.h, t: s.t ?? 0, s: s.s ?? s.t ?? 0 });
  }
  for (const [name, { x, y = 0, top = 0, w }] of Object.entries(texts)) set(section.querySelector(name === 'h1' ? 'h1' : `.${name}`), { x, y, top, w }); // prettier-ignore
  section.classList.add('placed');
  return kind;
}
// 뒤에서 움직인 만큼 앞의 획도 움직인다
export function move(strokes) {
  for (const [id, { x, y, tilt }] of Object.entries(strokes)) {
    const still = Math.abs(x) + Math.abs(y) + Math.abs(tilt) < 2e-4,
      css = still ? '' : `translate(calc(${x.toFixed(4)} * var(--b)), calc(${(-y).toFixed(4)} * var(--b))) rotate(${tilt.toFixed(5)}rad)`;
    if (part[id].was !== css) part[id].style.transform = part[id].was = css;
  }
}
if (word) {
  place();
  addEventListener('resize', place);
}
