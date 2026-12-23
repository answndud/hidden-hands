// 자동 저장되는 메모. 뒤에서는 필경사가 공책에 베껴 쓴다.
import { createDoll } from '../worker/doll.js';
import { block, fuse, paint } from '../worker/material.js';
import { html } from './dom.js';
import { FONT, group, oak, pale, pane, rod, sheet } from './kit.js';
import { createAct, DESK } from './save-act.js';

function front(spec) {
  const target = html('textarea', { id: 'memo', placeholder: spec.placeholder, maxLength: 120, spellcheck: false }),
    state = html('span', { className: 'live state', role: 'status' }, spec.states[1]),
    box = html('div', { className: 'box memo' }, target),
    el = html('div', { className: 'part save' }, html('label', { htmlFor: 'memo' }, spec.label), state, box);
  target.addEventListener('input', () => (state.textContent = spec.states[1])); // 뒷면이 없으면 바로 저장된 것으로 친다
  return {
    el,
    target,
    box,
    listen: emit => target.addEventListener('input', () => emit('value', target.value.length)),
    leak: act => {
      const text = spec.states[act.left > 0 ? 0 : 1];
      if (state.textContent !== text) state.textContent = text;
    },
    poke: () => target.focus({ preventScroll: true }),
  };
}
function back({ w, h, unit, spec, front: f }) {
  const act = createAct({ length: f.target.value.length }),
    doll = createDoll({ band: '#1f2a44', size: [0.88, 1.06] });
  const text = (c, words, size, wide, top, line) => {
    c.font = `500 ${size}px ${FONT}`;
    c.textBaseline = 'top';
    let row = '',
      y = top;
    for (const ch of words) {
      if (ch === '\n' || c.measureText(row + ch).width > wide) {
        c.fillText(row, 18, y);
        row = ch === '\n' ? '' : ch;
        y += line;
      } else row += ch;
    }
    c.fillText(row, 18, y);
  };
  const paper = pane(w, h, unit, (c, pw, ph) => {
    c.fillStyle = '#eef3fd';
    c.fillRect(0, 0, pw, ph);
    c.fillStyle = f.target.value ? '#31405e' : '#a5b1c8';
    text(c, f.target.value || spec.placeholder, 18, pw - 36, 16, 27);
  });
  const desk = fuse(
      group(
        block(0.86, 0.06, 0.56, 0, DESK.y, DESK.z, pale),
        ...[-1, 1].flatMap(x => [-1, 1].map(z => block(0.06, DESK.y, 0.06, x * 0.36, DESK.y / 2, DESK.z + z * 0.21, oak))),
      ),
    ),
    book = sheet(0.62, 0.4, unit, (c, pw, ph) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, pw, ph);
      c.fillStyle = '#9aa7c0';
      for (let i = 0; i < 6; i++) c.fillRect(4, 4 + i * 3.4, pw - 9 - ((i * 7) % 9), 1);
    }),
    pen = rod(0.014, paint('#1f5eff', 0.4));
  book.rotation.x = -Math.PI / 2;
  book.position.set(0, DESK.y + 0.035, DESK.z);
  let was = f.target.value;
  const draw = () => {
    if (was !== f.target.value) {
      was = f.target.value;
      paper.print();
    }
    const { body } = act.workers[0];
    doll.pose(body, 0);
    const [x, y, z] = body.hold?.[1] ?? [0.3, DESK.y + 0.06, DESK.z + 0.1];
    pen.span([x, y - 0.07, z + 0.03], [x - 0.06, y + 0.15, z - 0.05]);
  };
  return { group: group(paper, desk, book, pen, doll.group), act, on: act.on, step: act.step, draw, face: () => 0.11 };
}
export const save = { front, back };
