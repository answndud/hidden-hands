// 매끈한 구체. 뒤에서는 종이를 덧바른 공을 낚싯줄에 매달아 손으로 돌린다.
import * as THREE from 'three';
import { random } from '../util.js';
import { createDoll } from '../worker/doll.js';
import { block, drawn, paint } from '../worker/material.js';
import { html } from './dom.js';
import { group, oak, rod } from './kit.js';
import { createAct } from './orb-act.js';

function front(spec) {
  const el = html('button', { type: 'button', className: 'orb', ariaLabel: spec.label });
  return {
    el,
    target: el,
    listen: emit => el.addEventListener('click', () => emit('spin')),
    leak: act => {
      el.style.setProperty('--turn', `${((act.angle * 100) / Math.PI).toFixed(1)}%`);
      el.style.rotate = `${(act.tilt * 9).toFixed(2)}deg`;
    },
    poke: () => el.click(),
  };
}
function back({ h, w }) {
  const r = Math.min(w, h) / 2,
    act = createAct({ r }),
    doll = createDoll({ band: '#ff7ab6', size: [1.2, 1.04] });
  // 신문지를 덧바르듯 조각을 붙인 공
  const skin = drawn(512, 256, (c, cw, ch) => {
    const roll = random(5);
    c.fillStyle = '#5f86f5';
    c.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 90; i++) {
      c.save();
      c.translate(roll() * cw, roll() * ch);
      c.rotate(roll() * 3);
      c.fillStyle = ['#7b9cff', '#4a74f0', '#8fabff', '#e9eefc', '#3f66df'][i % 5];
      c.globalAlpha = 0.85;
      c.fillRect(-26, -16, 40 + roll() * 26, 24 + roll() * 16);
      c.restore();
    }
  });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(r * 0.97, 40, 28), new THREE.MeshStandardMaterial({ map: skin, roughness: 0.75 })),
    swing = group(orb),
    peg = block(0.1, 0.1, 0.8, 0, r * 2 + 1.1, 0.4, oak),
    string = rod(0.008, paint('#30384a', 0.6));
  orb.castShadow = orb.receiveShadow = true;
  orb.scale.z = 1;
  orb.position.set(0, -r - 1.1, 0);
  swing.position.set(0, r * 2 + 1.1, 0.7);
  swing.add(string.span([0, 0, 0], [0, -1.12, 0]));
  swing.scale.z = 0.62; // 벽에 닿지 않게 납작하다. 앞에서는 모른다
  const g = group(swing, peg, doll.group);
  const draw = () => {
    orb.rotation.y = act.angle;
    swing.rotation.z = -act.tilt * 0.16;
    doll.pose(act.workers[0].body, 0);
  };
  return { group: g, act, on: act.on, step: act.step, draw, face: () => 0.7 + r * 0.62 };
}
export const orb = { front, back, free: true };
