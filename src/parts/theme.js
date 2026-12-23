// 다크 모드 단추. 뒤에서는 사다리를 타고 올라가 전구를 뺀다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, brass, fuse } from '../worker/material.js';
import { html, svg } from './dom.js';
import { ball, group, oak, pale, put, rod, round } from './kit.js';
import { BULB, BULB_Z, createAct, LADDER } from './theme-act.js';

function front(spec) {
  const icon = svg(
      'svg',
      { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' },
      svg('path', { d: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z', fill: 'currentColor' }),
    ),
    el = html('button', { type: 'button', className: 'icon', ariaLabel: spec.label, ariaPressed: 'false' }, icon);
  let send = null;
  el.addEventListener('click', () => {
    const dark = el.ariaPressed !== 'true';
    el.ariaPressed = dark;
    if (send) send('dark', dark);
    else document.documentElement.classList.toggle('dark', dark);
  });
  return {
    el,
    target: el,
    get drop() {
      return matchMedia('(max-width: 760px)').matches ? 1.73 : 1;
    }, // 좁은 화면에서는 메뉴와 같은 선반에 선다

    listen: emit => (send = emit),
    leak() {},
    poke: () => el.click(),
    dark: () => el.ariaPressed === 'true',
  };
}
function back({ front: f }) {
  const act = createAct({ dark: f.dark() }),
    doll = createDoll({ band: '#ffffff', size: [0.88, 1] }),
    ladder = group();
  for (const s of [-1, 1]) ladder.add(block(0.05, 1.75, 0.06, s * 0.19, 0.87, 0, pale));
  for (let i = 0; i < 5; i++) ladder.add(block(0.36, 0.04, 0.05, 0, 0.22 + i * 0.32, 0, pale));
  put(ladder, LADDER.x, 0, LADDER.z).rotation.x = -LADDER.slant;
  const lit = new THREE.MeshBasicMaterial({ color: '#ffe08a' }),
    off = new THREE.MeshStandardMaterial({ color: '#6d7078', roughness: 0.2 }),
    bulb = put(ball(0.15, lit), LADDER.x, BULB, BULB_Z),
    cap = put(round(0.07, 0.12, brass()), LADDER.x, BULB + 0.17, BULB_Z),
    cord = rod(0.012, oak).span([LADDER.x, BULB + 0.2, BULB_Z], [LADDER.x, BULB + 3, BULB_Z]);
  const draw = () => {
    bulb.material = act.dark || act.off ? off : lit;
    bulb.castShadow = false;
    bulb.rotation.z = act.workers[0].state === 'twist' ? Math.sin(act.clock * 26) * 0.2 : 0;
    doll.pose(act.workers[0].body, 0, act.workers[0].body.up < 0.03);
  };
  return { group: group(fuse(ladder), bulb, cap, cord, doll.group), act, on: act.on, step: act.step, draw, face: () => 0.02 };
}
export const theme = { front, back, free: true };
