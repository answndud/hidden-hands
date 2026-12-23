// 쿠키 알림. 뒤에서는 쿠키를 먹는다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, fuse, paint, wood } from '../worker/material.js';
import { createAct, JAR } from './notice-act.js';
import { html } from './dom.js';
import { ball, group, oak, put, round } from './kit.js';

function front(spec) {
  const yes = html('button', { type: 'button', className: 'soft' }, spec.yes),
    no = html('button', { type: 'button', className: 'soft' }, spec.no),
    note = html('p', { className: 'note live', role: 'status' }),
    el = html(
      'div',
      { className: 'part cookie' },
      html('p', { className: 'label' }, spec.label),
      html('p', { className: 'text' }, spec.text),
      html('div', { className: 'picks' }, yes, no),
      note,
    );
  let send = () => {};
  const pick = ok => {
    note.textContent = spec.notes[ok ? 0 : 1];
    send('cookie', ok);
  };
  yes.addEventListener('click', () => pick(true));
  no.addEventListener('click', () => pick(false));
  return { el, target: el, drop: 0.5, listen: emit => (send = emit), leak() {} };
}
const dough = wood('#c98d4b', '#8f5d2a', { seed: 9 });
function cookie(r) {
  const chip = paint('#4a2c1a', 0.7),
    m = round(r, r * 0.35, dough);
  for (let i = 0; i < 6; i++)
    m.add(put(ball(r * 0.17, chip), Math.cos(i * 2.4) * r * 0.25 * Math.sqrt(i), r * 0.17, Math.sin(i * 2.4) * r * 0.25 * Math.sqrt(i)));
  return m;
}
function back() {
  const act = createAct({ x: -0.25 }),
    doll = createDoll({ band: '#c98d4b', size: [1.3, 1.05] }),
    at = new THREE.Vector3(),
    glass = new THREE.MeshStandardMaterial({ color: '#e6f0ff', transparent: true, opacity: 0.3, roughness: 0.05 }),
    jar = put(round(0.27, 0.5, glass), JAR.x, 0.55, JAR.z),
    lid = put(round(0.2, 0.05, oak), JAR.x + 0.42, 0.03, JAR.z + 0.25),
    stool = fuse(
      group(
        block(0.66, 0.06, 0.6, JAR.x, 0.27, JAR.z, oak),
        ...[-1, 1].flatMap(s => [-1, 1].map(z => block(0.06, 0.25, 0.06, JAR.x + s * 0.26, 0.125, JAR.z + z * 0.22, oak))),
      ),
    ),
    pile = [0, 1, 2, 3, 4, 5, 6].map(i => {
      const m = put(cookie(0.12), JAR.x + Math.cos(i * 2.4) * 0.11, 0.35 + i * 0.045, JAR.z + Math.sin(i * 2.4) * 0.11);
      m.rotation.set(i % 2 ? 0.3 : -0.2, i, 0.2);
      return m;
    }),
    held = cookie(0.13),
    bits = [0, 1, 2, 3, 4, 5, 6, 7].map(() => ball(0.017, dough));
  jar.castShadow = false;
  const draw = () => {
    const { body } = act.workers[0];
    doll.pose(body, 0);
    held.position.copy(doll.palms(at));
    held.position.z += 0.03;
    held.rotation.set(Math.PI / 2 - 0.3, 0, -body.now.turn);
    held.scale.setScalar(1 - act.bite * 0.75);
    bits.forEach((m, i) => {
      const t = (act.crumbs * 1.6 + i / 8) % 1;
      m.visible = act.crumbs > 0;
      put(m, at.x + Math.sin(i * 5) * t * 0.3, Math.max(0.02, at.y + t * 0.3 - t * t * 1.6), at.z + 0.06 + Math.cos(i * 3) * t * 0.16);
    });
  };
  return { group: group(jar, lid, stool, ...pile, held, ...bits, doll.group), act, on: act.on, step: act.step, draw, face: () => 0.02 };
}
export const notice = { front, back };
