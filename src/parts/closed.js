// 꺼진 단추. 뒤에서는 밥그릇 팻말을 걸어 놓고 밥을 먹는다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, brass, paint } from '../worker/material.js';
import { createAct } from './closed-act.js';
import { html } from './dom.js';
import { FONT, group, oak, pale, pane, put, rod, round, sheet } from './kit.js';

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
    // 밥그릇을 그린 팻말
    sign = group(
      block(0.62, 0.5, 0.05, 0, -0.42, 0, pale),
      put(
        sheet(0.54, 0.42, unit, (c, pw, ph) => {
          c.fillStyle = '#fffaf0';
          c.fillRect(0, 0, pw, ph);
          c.fillStyle = '#e2452f';
          c.beginPath();
          c.arc(pw / 2, ph * 0.52, pw * 0.28, 0, Math.PI);
          c.fill();
          c.fillRect(pw * 0.4, ph * 0.86, pw * 0.2, 2);
          c.strokeStyle = '#9aa3b2';
          c.lineWidth = 1.6;
          for (const dx of [-5, 0, 5]) {
            c.beginPath();
            c.moveTo(pw / 2 + dx, ph * 0.42);
            c.quadraticCurveTo(pw / 2 + dx + 3, ph * 0.3, pw / 2 + dx, ph * 0.15);
            c.stroke();
          }
        }),
        0,
        -0.42,
        0.03,
      ),
      rod(0.008, oak).span([-0.26, -0.18, 0], [0, 0, 0]),
      rod(0.008, oak).span([0.26, -0.18, 0], [0, 0, 0]),
    ),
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
