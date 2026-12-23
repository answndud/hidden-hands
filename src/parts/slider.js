// 슬라이더. 뒤에서는 밧줄 도르래에 손잡이가 걸려 있고, 한 명이 매달려 간다.
import { createDoll } from '../worker/doll.js';
import { block, brass, fuse, paint } from '../worker/material.js';
import { html } from './dom.js';
import { BLUE, group, oak, put, rod, round } from './kit.js';
import { createAct } from './slider-act.js';

const DROP = 1.05;
function front(spec) {
  const target = html('input', { type: 'range', id: 'level', min: 0, max: 100, value: spec.value }),
    out = html('output', { className: 'live' }),
    el = html('div', { className: 'part slider' }, html('label', { htmlFor: 'level' }, spec.label), out, target);
  const show = () => {
    out.textContent = `${target.value}%`;
    target.style.setProperty('--at', `${target.value}%`);
  };
  target.addEventListener('input', show);
  show();
  // 손잡이의 가운데(px). 양 끝에서 손잡이의 반지름만큼 안쪽이다
  const at = () => 14 + (target.value / 100) * (target.offsetWidth - 28);
  return { el, target, drop: DROP, at, listen: emit => target.addEventListener('input', () => emit('at', at())), leak() {} };
}
function back({ w, unit, h, front: f }) {
  const y = DROP + (h - DROP) / 2,
    flip = px => w / 2 - px / unit,
    act = createAct({ w, x: flip(f.at()), y }),
    dolls = [createDoll({ band: '#38c172', size: [0.88, 1] }), createDoll({ band: '#38c172', size: [1.2, 1.05] })],
    metal = brass(),
    hemp = paint('#c9a46a', 1),
    wheels = [-1, 1].map(s => put(round(0.17, 0.08, metal), s * (w / 2 - 0.05), y, 0.3)),
    ropes = [1, -1].map(s => rod(0.017, hemp).span([-w / 2, y + s * 0.16, 0.3], [w / 2, y + s * 0.16, 0.3])),
    down = [-1, 1].map(s => rod(0.017, hemp).span([-w / 2 + 0.35 + s * 0.02, y - 0.1, 0.5], [-w / 2 + 0.35 + s * 0.02, 0.12, 0.6])),
    beam = group(block(w + 0.5, 0.09, 0.1, 0, y, 0.06, oak)),
    grip = group(round(0.23, 0.14, paint(BLUE, 0.4)), round(0.15, 0.17, paint('#ffffff', 0.5)));
  for (const s of [-1, 1]) beam.add(block(0.1, y + 0.1, 0.1, s * (w / 2 + 0.2), y / 2, 0.06, oak));
  for (const m of [...wheels, grip]) m.rotation.x = Math.PI / 2;
  wheels.forEach(m => m.add(block(0.24, 0.1, 0.04, 0, 0, 0, oak)));
  const draw = () => {
    wheels.forEach(m => (m.rotation.y = act.turned));
    put(grip, act.x, y, 0.3);
    dolls.forEach((d, i) => d.pose(act.workers[i].body, 0, !!i));
  };
  const on = (name, value) => act.on(name, name === 'at' ? flip(value) : value);
  return {
    group: group(fuse(beam), ...wheels, ...ropes, ...down, grip, ...dolls.map(d => d.group)),
    act,
    on,
    step: act.step,
    draw,
    face: () => 0.36,
  };
}
export const slider = { front, back, free: [1] };
