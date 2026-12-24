// 앞면에 큰 글자의 획을 놓는다. three.js를 기다리지 않고 먼저 보이게 따로 부른다.
import { kindOf, LAYOUTS } from './letters.js';
import { LAYOUTS as LOST } from './lost-letters.js';
import { LAYOUTS as OFF } from './off-letters.js';
import { LAYOUTS as PRICE } from './price-letters.js';
import { LAYOUTS as COUNT } from './product-letters.js';
import { LAYOUTS as TRIAL } from './trial-letters.js';

const set = (el, values) => {
  for (const [name, v] of Object.entries(values)) el.style.setProperty(`--${name}`, v);
};
// layouts는 구도마다의 획과 글의 자리. 파란 획은 단추이고 나머지는 그림이다
function letters(section, layouts) {
  if (!section) return null;
  const word = section.querySelector('.word'),
    hold = section.querySelector('.hold'),
    part = {};
  let kind = null;
  function place() {
    const now = kindOf(innerWidth, innerHeight);
    if (now === kind) return now;
    kind = now;
    const { strokes, texts, size = 0, stretch = 1, row } = layouts[kind];
    set(section, { size, stretch });
    if (row) set(section, { 'row-x': row.x - row.w / 2, 'row-y': row.y, 'row-w': row.w, 'row-h': row.h }); // 글을 치는 자리
    for (const [id, s] of Object.entries(strokes)) {
      const el = (part[id] ??=
        section.querySelector(`[data-stroke="${id}"]`) ?? (id === 'bar' ? hold : word.appendChild(document.createElement('i'))));
      el.dataset.stroke = id;
      el.classList.add(s.kind);
      set(el, { x: s.x - s.w / 2, y: s.y, w: s.w, h: s.h, t: s.t ?? 0, s: s.s ?? s.t ?? 0 });
    }
    for (const [name, { x, y = 0, top = 0, w }] of Object.entries(texts)) set(section.querySelector(name[0] === 'h' ? name : `.${name}`), { x, y, top, w }); // prettier-ignore
    section.classList.add('placed');
    return kind;
  }
  // 뒤에서 움직인 만큼 앞의 획도 움직인다
  function move(strokes) {
    for (const [id, { x, y, tilt }] of Object.entries(strokes)) {
      const still = Math.abs(x) + Math.abs(y) + Math.abs(tilt) < 2e-4,
        css = still ? '' : `translate(calc(${x.toFixed(4)} * var(--b)), calc(${(-y).toFixed(4)} * var(--b))) rotate(${tilt.toFixed(5)}rad)`;
      if (part[id].was !== css) part[id].style.transform = part[id].was = css;
    }
  }
  place();
  addEventListener('resize', place);
  return { place, move };
}
export const opening = letters(document.querySelector('.opening'), LAYOUTS),
  lost = letters(document.querySelector('.lost'), LOST),
  off = letters(document.querySelector('.night'), OFF),
  count = letters(document.querySelector('.product'), COUNT),
  trial = letters(document.querySelector('.trial'), TRIAL),
  price = letters(document.querySelector('.price'), PRICE);
