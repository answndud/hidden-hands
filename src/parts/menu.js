// 메뉴. 앞에서는 밑줄이 미끄러지고, 뒤에서는 그 밑줄을 들고 뛴다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, paint } from '../worker/material.js';
import { clamp } from '../util.js';
import { html } from './dom.js';
import { BLUE, group } from './kit.js';
import { createAct } from './menu-act.js';

function front(spec) {
  const line = html('span', { className: 'line' }),
    links = spec.items.map(([text, to]) => html('a', { href: `#${to}` }, text)),
    el = html('nav', { className: 'menu', ariaLabel: '메뉴' }, ...links, line);
  let on = 0,
    send = () => {};
  const spot = i => ({ x: links[i].offsetLeft + links[i].offsetWidth / 2, w: links[i].offsetWidth });
  const go = i => {
    if (i === on) return;
    on = i;
    send();
  };
  links.forEach((a, i) => {
    a.addEventListener('pointerenter', () => go(i));
    a.addEventListener('focus', () => go(i));
  });
  return {
    el,
    target: el,
    drop: 1,
    spot: () => spot(on),
    listen: emit => (send = () => emit('at', el.offsetWidth / 2 - spot(on).x)),
    leak: act => {
      const { w } = spot(on);
      line.style.width = `${w}px`;
      line.style.transform = `translateX(${(el.offsetWidth / 2 - act.workers[0].body.x * act.unit - w / 2).toFixed(1)}px) rotate(${(act.workers[0].body.now.roll * -5).toFixed(1)}deg)`;
    },
  };
}
function back({ w, unit, front: f }) {
  const { x, w: long } = f.spot(),
    act = createAct({ x: w / 2 - x / unit, w: long / unit }),
    doll = createDoll({ band: '#8a5cff', size: [0.9, 0.98] }),
    bar = block(Math.max(0.5, long / unit), 0.06, 0.09, 0, 0, 0, paint(BLUE, 0.5));
  act.unit = unit;
  const at = new THREE.Vector3();
  const draw = () => {
    const { body } = act.workers[0];
    doll.pose(body, 0);
    // 막대는 두 손바닥 위에 얹혀 있다
    const [l, r] = doll.grips;
    bar.position.copy(doll.palms(at));
    bar.position.y += 0.06;
    bar.rotation.z = Math.atan(clamp((l.y - r.y) / (l.x - r.x || 1), -0.5, 0.5));
  };
  const on = (name, value) => act.on(name, name === 'at' ? value / unit : value);
  return { group: group(bar, doll.group), act, on, step: act.step, draw, face: () => 0.02 };
}
export const menu = { front, back, wander: true };
