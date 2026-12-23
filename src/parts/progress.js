// 진행 막대. 뒤에서는 유리관에 물감을 붓는다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, brass, fuse, paint } from '../worker/material.js';
import { html } from './dom.js';
import { BLUE, group, oak, put, round } from './kit.js';
import { createAct } from './progress-act.js';

function front(spec) {
  const button = html('button', { type: 'button', className: 'soft' }, spec.action),
    fill = html('i'),
    track = html(
      'div',
      { className: 'track', role: 'progressbar', ariaValueMin: 0, ariaValueMax: 100, ariaValueNow: 0, ariaLabel: spec.label },
      fill,
    ),
    note = html('p', { className: 'note live', role: 'status' }, spec.notes[0]),
    el = html('div', { className: 'part progress' }, html('p', { className: 'label' }, spec.label), button, note, track);
  let was = 0,
    send = null;
  const show = n => {
    fill.style.width = `${n}%`;
    track.ariaValueNow = n;
    note.textContent = n >= 100 ? spec.notes[2] : n ? `${spec.notes[1]} ${n}%` : spec.notes[0];
  };
  button.addEventListener('click', () => (send ? send('start') : show(100)));
  return {
    el,
    target: el,
    track,
    fill: () => was / 100,
    listen: emit => (send = emit),
    leak: act => {
      const n = act.percent();
      if (n !== was) show((was = n));
    },
  };
}
function back({ w, front: f, unit }) {
  const act = createAct({ w, fill: f.fill() }),
    doll = createDoll({ band: '#19c2ff', size: [1, 1] }),
    y = (f.track.offsetHeight / 2 + 6) / unit + 0.28,
    glass = round(
      0.17,
      w,
      new THREE.MeshStandardMaterial({ color: '#dfeaff', transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.1 }),
    ),
    inside = round(0.135, 1, paint(BLUE, 0.3)),
    rest = group(...[-1, -0.33, 0.33, 1].map(k => block(0.1, y, 0.3, (w / 2 - 0.3) * k, y / 2, 0.3, oak)));
  glass.castShadow = false;
  glass.rotation.z = inside.rotation.z = Math.PI / 2;
  put(glass, 0, y + 0.14, 0.3);
  const tub = w < 7 ? [w / 2 - 0.3, 1.5] : [w / 2 + 0.55, 0.95];
  const spout = put(round(0.06, 0.28, brass(), 0.24), w / 2 - 0.12, y + 0.44, 0.3),
    bucket = group(round(0.13, 0.22, paint('#8b95a5', 0.35), 0.16), put(round(0.13, 0.02, paint(BLUE, 0.4)), 0, 0.1, 0)),
    pail = group(put(round(0.26, 0.26, oak, 0.3), tub[0], 0.13, tub[1]), put(round(0.26, 0.02, paint(BLUE, 0.3)), tub[0], 0.255, tub[1])),
    at = new THREE.Vector3();
  const draw = () => {
    const { body } = act.workers[0],
      k = Math.max(0.002, act.fill);
    doll.pose(body, 0);
    inside.visible = act.fill > 0.004;
    inside.scale.y = k * w * 0.985;
    put(inside, (w / 2) * 0.985 - (k * w * 0.985) / 2, y + 0.14, 0.3);
    bucket.position.copy(doll.palms(at));
    bucket.position.y -= 0.02;
    bucket.rotation.x = -act.tip * 1.9 * Math.sign(Math.cos(body.now.turn) || 1) * -1;
  };
  return {
    group: group(glass, inside, spout, bucket, pail, fuse(rest), doll.group),
    act,
    on: act.on,
    step: act.step,
    draw,
    face: () => 0.5,
  };
}
export const progress = { front, back, wander: true };
