// 꺼진 단추. 뒤에서는 밥그릇 팻말을 걸어 놓고 밥을 먹는다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, brass, paint } from '../worker/material.js';
import { createAct } from './closed-act.js';
import { html } from './dom.js';
import { FONT, group, mealSign, oak, pane, put, rod, round } from './kit.js';

function front(spec) {
  const target = html('button', { type: 'button', disabled: true }, spec.label),
    el = html('div', { className: 'part button closed' }, target, html('p', { className: 'done' }, spec.note));
  return { el, target, leak() {}, poke() {} };
}
function back({ w, unit, spec }) {
  const act = createAct({ x: -0.35 }),
    doll = createDoll({ band: '#a7afbd', size: [1.25, 1.02] }),
    paper = pane(w, 1, unit, (c, pw, ph) => {
      c.fillStyle = '#dfe4ec';
      c.fillRect(0, 0, pw, ph);
      c.fillStyle = '#9aa3b2';
      c.font = `600 18px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(spec.label, pw / 2, ph / 2);
    }),
    sign = mealSign(unit),
    seat = put(round(0.2, 0.26, oak, 0.18), -0.35, 0.13, 0.56),
    bowl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), paint('#ffffff', 0.3)),
    rice = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), paint('#fffdf2', 1)),
    spoon = rod(0.012, brass());
  bowl.castShadow = true;
  rice.scale.y = 0.45;
  put(sign, 0.62, 1.02, 0.2);
  const at = new THREE.Vector3();
  const draw = () => {
    const { body } = act.workers[0];
    doll.pose(body, 0.1);
    sign.rotation.z = Math.sin(act.clock * 1.3) * 0.02 + act.tap * 0.1;
    const [l, r] = doll.grips;
    at.copy(l);
    put(bowl, at.x, at.y + 0.1, at.z + 0.03);
    put(rice, at.x, at.y + 0.1, at.z + 0.03);
    spoon.span([r.x, r.y, r.z], [r.x + 0.02, r.y + 0.1, r.z - 0.06]);
  };
  return { group: group(paper, sign, seat, bowl, rice, spoon, doll.group), act, on: act.on, step: act.step, draw, face: () => 0.12 };
}
export const closed = { front, back };
