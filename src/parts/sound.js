// 소리 단추. 뒤에서는 나팔 달린 축음기를 손으로 돌리고, 끄면 방석으로 막는다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, brass, fuse, paint } from '../worker/material.js';
import { html } from './dom.js';
import { group, oak, put, rod } from './kit.js';
import { createAct, HORN } from './sound-act.js';

function front(spec) {
  let on = true,
    send = () => {};
  const el = html('button', { type: 'button', id: 'mute' }, spec.labels[0]);
  el.addEventListener('click', () => {
    on = !on;
    el.textContent = spec.labels[on ? 0 : 1];
    dispatchEvent(new CustomEvent('sound', { detail: on }));
    send('sound', on);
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
    on: () => on,
  };
}
function back({ front: f }) {
  const act = createAct({ on: f.on() }),
    doll = createDoll({ band: '#2bb8c4', size: [1.15, 1] }),
    metal = brass();
  metal.side = THREE.DoubleSide;
  const horn = new THREE.Mesh(
    new THREE.LatheGeometry(
      [[0.03, 0], [0.045, 0.12], [0.08, 0.24], [0.15, 0.34], [0.27, 0.42]].map(p => new THREE.Vector2(...p)), // prettier-ignore
      24,
    ),
    metal,
  );
  horn.castShadow = true;
  put(horn, HORN.x + 0.2, HORN.y - 0.18, HORN.z - 0.06).rotation.set(0.35, 0, 0.85);
  const stand = fuse(
      group(block(0.5, 0.3, 0.42, HORN.x + 0.05, 0.36, HORN.z - 0.05, oak), block(0.6, 0.2, 0.5, HORN.x + 0.05, 0.1, HORN.z - 0.05, oak)),
    ),
    crank = rod(0.018, metal),
    pillow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), paint('#e2452f', 1));
  pillow.castShadow = true;
  const draw = () => {
    const [w] = act.workers,
      k = act.plug;
    doll.pose(w.body, 0);
    crank.span([HORN.x - 0.2, 0.42, HORN.z + 0.02], w.body.hold && act.open ? w.body.hold[1] : [HORN.x - 0.34, 0.33, HORN.z + 0.12]);
    pillow.scale.set(0.85, 1, 0.6);
    pillow.position.set(HORN.x - 0.06 + (1 - k) * 0.5, 0.06 + k * (HORN.y - 0.02), HORN.z + 0.12 + (1 - k) * 0.35);
  };
  return { group: group(horn, stand, crank, pillow, doll.group), act, on: act.on, step: act.step, draw, face: () => 0.02 };
}
export const sound = { front, back, free: true };
