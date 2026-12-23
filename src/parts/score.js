// 가동률 99.99%. 뒤에서는 야구장 점수판이고, 마지막 9는 테이프로 붙였다.
import { createDoll } from '../worker/doll.js';
import { block, fuse, paint } from '../worker/material.js';
import { html } from './dom.js';
import { card, group, oak, pale, put, stand } from './kit.js';
import { createAct } from './score-act.js';

function front(spec) {
  const chars = [...spec.value],
    last = chars.findLastIndex(c => /\d/.test(c)),
    glyphs = chars.map(c => html('i', {}, c)),
    figure = html('button', { type: 'button', className: 'figure live', ariaLabel: `${spec.label} ${spec.value}` }, ...glyphs),
    el = html('div', { className: 'part stat' }, html('p', { className: 'label' }, spec.label), figure);
  return {
    el,
    target: figure,
    last,
    // 글자마다 가운데와 너비(px)
    spots: () => glyphs.map(g => ({ ch: g.textContent, x: g.offsetLeft + g.offsetWidth / 2, w: g.offsetWidth })),
    listen: emit => figure.addEventListener('click', () => emit('check')),
    leak: act =>
      (glyphs[last].style.transform =
        Math.abs(act.slip) > 0.003 ? `rotate(${(act.slip * 74).toFixed(1)}deg) translateY(${(act.slip * 6).toFixed(1)}px)` : ''),
    poke: () => figure.click(),
  };
}
function back({ w, h, unit, front: f }) {
  const spots = f.spots(),
    mid = h * 0.52,
    tall = Math.min(h * 0.8, 1.7),
    at = i => w / 2 - spots[i].x / unit,
    up = Math.max(0.12, mid - tall * 0.36 - 0.88),
    act = createAct({ x: at(f.last), y: mid, h: tall, up }),
    doll = createDoll({ band: '#ffd23e', size: [1.05, 1] }),
    board = group(
      block(w + 0.3, 0.09, 0.08, 0, mid + tall / 2 + 0.08, 0.05, oak),
      block(w + 0.3, 0.09, 0.08, 0, mid - tall / 2 - 0.08, 0.05, oak),
    ),
    stool = stand(at(f.last), up, 0.75, 0.7, 0.55);
  const cards = spots.map((s, i) => {
    const c = card(Math.max(0.2, s.w / unit - 0.03), tall, unit, { size: 0.8 });
    c.write(s.ch);
    return put(c, at(i), mid, 0.1);
  });
  // 마지막 9는 위쪽 귀퉁이의 테이프에 매달려 돈다
  const nine = cards[f.last],
    hinge = put(group(nine), at(f.last), mid + tall * 0.42, 0.14),
    tape = put(block(0.34, 0.12, 0.02, 0, 0, 0, paint('#e8d9a4', 0.9)), at(f.last), mid + tall * 0.44, 0.2),
    hammer = group(block(0.04, 0.34, 0.04, 0, 0, 0, pale), block(0.09, 0.09, 0.2, 0, 0.17, 0, paint('#3a4048', 0.4)));
  put(nine, 0, -tall * 0.42, 0);
  tape.rotation.z = 0.2;
  const g = group(fuse(board), stool, hinge, tape, hammer, doll.group, ...cards.filter(c => c !== nine));
  const draw = () => {
    const { body, state } = act.workers[0];
    hinge.rotation.z = -act.slip * 1.3;
    doll.pose(body, 0);
    hammer.visible = state === 'fix' && !!body.hold;
    if (hammer.visible) put(hammer, body.hold[1][0], body.hold[1][1] + 0.12, body.hold[1][2] + 0.02);
  };
  return { group: g, act, on: act.on, step: act.step, draw, face: () => 0.2 };
}
export const score = { front, back, free: true };
