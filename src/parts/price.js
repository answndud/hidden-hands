// 요금제 하나. 뒤에서는 가격표를 갈아 끼운다.
import { createDoll } from '../worker/doll.js';
import { block, brass, fuse, paint } from '../worker/material.js';
import { html } from './dom.js';
import { card, group, oak, pale, put, rod } from './kit.js';
import { createAct } from './price-act.js';

const hemp = paint('#c9a46a', 1);
function front(spec) {
  const amount = html('strong', { className: 'live' }, spec.amounts[0]),
    el = html(
      'div',
      { className: 'part price' },
      html('h3', {}, spec.name),
      html('p', { className: 'amount' }, amount, html('small', {}, spec.per)),
      html('ul', {}, ...spec.points.map(p => html('li', {}, p))),
    );
  let now = spec.amounts[0],
    send = null;
  addEventListener('billing', e => {
    now = spec.amounts[+e.detail];
    if (send) send('price', now);
    else amount.textContent = now;
  });
  return {
    el,
    target: el,
    amount,
    now: () => now,
    listen: emit => (send = emit),
    leak: act => amount.textContent !== act.value && (amount.textContent = act.value),
    poke() {},
  };
}
function back({ w, h, unit, spec, front: f }) {
  const a = f.amount,
    x = w / 2 - (a.offsetLeft + a.offsetWidth / 2) / unit,
    y = h - (a.offsetTop + a.offsetHeight / 2) / unit,
    wide = Math.max(1.7, a.offsetWidth / unit + 0.2),
    tall = (a.offsetHeight / unit) * 0.95,
    up = Math.max(0, y - 0.82),
    act = createAct({ x, y, up, value: f.now(), late: spec.late ?? 0 }),
    doll = createDoll({ band: '#3ddc97', size: spec.size ?? [1, 1] }),
    tag = card(wide, tall, unit, { size: 0.74 }),
    strings = [-1, 1].map(() => rod(0.01, oak)),
    nail = put(block(0.06, 0.06, 0.16, 0, 0, 0, brass()), x, y + tall / 2 + 0.3, 0.08);
  // 위의 들보에 밧줄로 매단 발판. 아래에는 단추가 있어 다리를 세울 자리가 없다
  const high = y + tall / 2 + 0.72,
    beam = fuse(
      group(
        ...[-1, 1].map(s => block(0.08, 0.08, 1.15, x + s * (wide / 2 + 0.3), high, 0.57, oak)),
        block(wide + 0.9, 0.07, 0.08, x, high + 0.06, 0.98, oak),
      ),
    ),
    stage = fuse(
      group(
        block(wide + 0.8, 0.07, 0.3, x, up - 0.035, 0.57, pale),
        block(wide + 0.8, 0.07, 0.3, x, up - 0.035, 0.88, pale),
        ...[-1, 1].map(s => block(0.08, 0.07, 0.72, x + s * (wide / 2 + 0.3), up - 0.1, 0.72, oak)),
      ),
    ),
    ropes = [-1, 1].flatMap(s =>
      [0.5, 0.95].map(z => rod(0.014, hemp).span([x + s * (wide / 2 + 0.3), up - 0.05, z], [x + s * (wide / 2 + 0.3), high, z])),
    );
  const draw = () => {
    tag.write(act.value);
    put(tag, x, y - act.off * 0.3, 0.1 + act.off * 0.14);
    tag.rotation.y = act.off * 0.14;
    tag.rotation.x = -act.off * 0.1;
    tag.rotation.z = act.off * 0.12;
    strings.forEach((m, i) => {
      m.visible = act.off < 0.02;
      m.span([x + (i ? 1 : -1) * wide * 0.4, y + tall / 2, 0.1], [x, y + tall / 2 + 0.3, 0.13]);
    });
    doll.pose(act.workers[0].body, 0);
  };
  return {
    group: group(tag, nail, ...strings, beam, stage, ...ropes, doll.group),
    act,
    on: act.on,
    step: act.step,
    draw,
    face: () => 0.12,
  };
}
export const price = { front, back, free: true, hung: true };
