// 고르기. 뒤에서는 두루마리를 끌어내려 고른 줄을 창에 맞춘다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, drawn, glowing } from '../worker/material.js';
import { html } from './dom.js';
import { BLUE, FONT, group, oak, pale, put, rail, round } from './kit.js';
import { createAct } from './select-act.js';

const DROP = 1.05;
function front(spec) {
  const target = html('select', { id: 'role' }, ...spec.options.map(o => html('option', {}, o))),
    el = html('div', { className: 'part select' }, html('label', { htmlFor: 'role' }, spec.label), target);
  return {
    el,
    target,
    drop: DROP,
    listen: emit => target.addEventListener('change', () => emit('pick', target.selectedIndex)),
    leak() {},
    // 뒤에서는 목록을 펼칠 수 없으니 누를 때마다 다음 것을 고른다
    poke() {
      target.focus({ preventScroll: true });
      target.selectedIndex = (target.selectedIndex + 1) % target.length;
      target.dispatchEvent(new Event('change', { bubbles: true }));
    },
  };
}
function back({ w, h, unit, spec, front: f }) {
  const n = spec.options.length,
    high = h - DROP, // 창의 높이
    act = createAct({ at: f.target.selectedIndex, y: h }),
    doll = createDoll({ band: '#0fb39a', size: [1, 1.05] });
  // 두루마리에는 모든 줄이 적혀 있고, 고른 줄이 창에 온다. 무늬의 자리만 옮긴다
  const wide = w - 0.3,
    map = drawn(Math.round(wide * unit * 2), Math.round(n * high * unit * 2), (c, cw, ch) => {
      c.translate(cw, 0);
      c.scale(-2, 2);
      const pw = cw / 2,
        row = ch / 2 / n;
      c.fillStyle = '#f3f0e4';
      c.fillRect(0, 0, pw, ch / 2);
      c.textBaseline = 'middle';
      spec.options.forEach((o, i) => {
        c.fillStyle = i % 2 ? '#e8e4d4' : '#f3f0e4';
        c.fillRect(0, i * row, pw, row);
        c.fillStyle = BLUE;
        c.font = `600 19px ${FONT}`;
        c.fillText(o, 14, (i + 0.5) * row);
      });
    });
  map.wrapT = THREE.RepeatWrapping;
  const scroll = new THREE.Mesh(new THREE.PlaneGeometry(wide, h - 0.1), glowing(map));
  map.repeat.y = (h - 0.1) / (n * high);
  put(scroll, 0, (h + 0.1) / 2, 0.14).receiveShadow = true;
  const rolls = [put(round(0.1, w - 0.1, pale), 0, h + 0.06, 0.2), put(round(0.08, w - 0.2, pale), 0, 0.09, 0.3)];
  rolls.forEach(m => (m.rotation.z = Math.PI / 2));
  const frame = [
    block(w, 0.06, 0.08, 0, DROP, 0.19, rail),
    ...[-1, 1].map(s => block(0.08, h, 0.12, s * (w / 2 - 0.04), h / 2, 0.12, oak)),
  ];
  const draw = () => {
    // 창의 가운데(바닥에서 DROP + high / 2)에 고른 줄이 오게 한다
    const rows = (DROP + high / 2 - 0.1) / high;
    map.offset.y = 1 - (act.at + 0.5 + rows) / n;
    rolls.forEach((m, i) => (m.rotation.x = act.at * (i ? 9 : -9)));
    doll.pose(act.workers[0].body, 0);
  };
  return { group: group(scroll, ...rolls, ...frame, doll.group), act, on: act.on, step: act.step, draw, face: () => 0.2 };
}
export const select = { front, back, free: true };
