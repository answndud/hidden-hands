// 지금 접속 중인 사람의 수. 뒤에서는 주사위로 정한다.
import { createDoll } from '../worker/doll.js';
import { block, fuse, paint } from '../worker/material.js';
import { html } from './dom.js';
import { card, group, oak, put, stand } from './kit.js';
import { createAct } from './visitors-act.js';

const show = n => n.toLocaleString('ko-KR');
function front(spec) {
  const number = html('i', {}, show(spec.value)),
    figure = html(
      'button',
      { type: 'button', className: 'figure live', ariaLabel: `${spec.label}. 다시 세기` },
      number,
      html('small', {}, spec.unit),
    ),
    el = html('div', { className: 'part stat' }, html('p', { className: 'label' }, spec.label), figure);
  let now = spec.value;
  return {
    el,
    target: figure,
    value: () => now,
    listen: emit => figure.addEventListener('click', () => emit('roll')),
    leak: act => {
      if (now !== act.value) number.textContent = show((now = act.value));
      number.style.transform = act.tilt ? `rotate(${act.tilt.toFixed(1)}deg)` : '';
    },
    poke: () => figure.click(),
  };
}
function back({ w, h, unit, front: f }) {
  const mid = h * 0.52,
    tall = Math.min(h * 0.72, 1.4),
    up = Math.max(0.1, mid - tall / 2 - 0.75),
    act = createAct({ value: f.value(), x: 0, up }),
    doll = createDoll({ band: '#ff8a3d', size: [0.9, 1] }),
    frame = fuse(group(block(w + 0.2, 0.08, 0.09, 0, mid + tall / 2 + 0.07, 0.05, oak))),
    stool = stand(0.1, up, 0.8, 0.9, 0.6),
    sign = put(card(w * 0.96, tall, unit, { size: 0.68 }), 0, mid, 0.1),
    dice = [0, 1].map(() => block(0.13, 0.13, 0.13, 0, 0, 0, paint('#ffffff', 0.35)));
  const draw = () => {
    const { body, state } = act.workers[0],
      k = 1 - act.dice;
    sign.write(`${show(act.value)}명`);
    sign.rotation.z = (act.tilt * Math.PI) / 180;
    sign.rotation.x = act.flip > 0 && act.flip < 1 ? -Math.sin(act.flip * Math.PI) * 1.2 : 0;
    doll.pose(body, 0);
    dice.forEach((d, i) => {
      const out = ['look', 'hang'].includes(state);
      if (!out) return put(d, body.x + (i ? 0.05 : -0.05), body.up + body.now.y + 0.2 + body.now.ly, body.z + 0.22);
      put(d, body.x + 0.2 + i * 0.22 + k * 0.5, Math.max(0.065, up + 0.55 + k * 0.4 - k * k * (up + 0.95)), 0.95 + k * 0.45 - i * 0.1);
      d.rotation.set((1 - k) * 12 + i * 0.4, 0.4 + i, (1 - k) * 9);
    });
  };
  return { group: group(frame, stool, sign, ...dice, doll.group), act, on: act.on, step: act.step, draw, face: () => 0.2 };
}
export const visitors = { front, back };
