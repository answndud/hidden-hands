// 만든 사람의 다른 작품. 뒤에서는 게시판에 붙인 포스터다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, drawn, paint } from '../worker/material.js';
import { createAct } from './board-act.js';
import { html } from './dom.js';
import { FONT, group, oak, put, round } from './kit.js';

function front(spec) {
  const el = html(
    'a',
    { className: 'part board', href: spec.href, target: '_blank', rel: 'noopener noreferrer', ariaLabel: `${spec.title}. 새 창에서 열기` },
    html('b', { className: 'live' }, spec.title),
    html('span', { className: 'live' }, spec.text),
  );
  return { el, target: el, listen: emit => el.addEventListener('click', () => emit('open')), leak() {}, poke: () => el.click() };
}
function back({ w, h, unit, spec }) {
  const tall = h * 0.94,
    act = createAct({ y: h * 0.6, w }),
    doll = createDoll({ band: spec.color, size: spec.size ?? [1, 1] }),
    map = drawn(Math.round(w * unit * 2), Math.round(tall * unit * 2), (c, cw, ch) => {
      c.translate(cw, 0);
      c.scale(-2, 2);
      const pw = cw / 2,
        ph = ch / 2;
      c.fillStyle = '#f7f1e2';
      c.fillRect(0, 0, pw, ph);
      c.fillStyle = spec.color;
      c.fillRect(8, 8, pw - 16, ph - 16);
      c.fillStyle = '#ffffff';
      c.font = `700 20px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(spec.title, pw / 2, ph * 0.42);
      c.globalAlpha = 0.6;
      c.fillRect(pw * 0.25, ph * 0.62, pw * 0.5, 3);
      c.fillRect(pw * 0.32, ph * 0.7, pw * 0.36, 3);
    }),
    paper = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.94, tall, 14, 14),
      new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide }),
    ),
    flat = paper.geometry.attributes.position.clone(),
    pos = paper.geometry.attributes.position,
    pot = group(
      put(round(0.14, 0.2, paint('#8b95a5', 0.35), 0.16), w / 2 - 0.1, 0.1, 0.7),
      put(round(0.145, 0.01, paint('#fffdf2', 0.4)), w / 2 - 0.1, 0.2, 0.7),
    );
  paper.castShadow = paper.receiveShadow = true;
  put(paper, 0, h * 0.53, 0.09);
  // 왼쪽 아래 귀퉁이가 말려 올라온다
  const curl = k => {
    for (let i = 0; i < pos.count; i++) {
      const x = flat.getX(i),
        y = flat.getY(i),
        far = Math.max(0, 0.75 - Math.hypot(x + w * 0.47, y + tall / 2)) * k;
      pos.setXYZ(i, x + far * 0.35, y + far * 0.35, far * 0.75);
    }
    pos.needsUpdate = true;
    paper.geometry.computeVertexNormals();
  };
  let was = -1;
  const draw = () => {
    if (Math.abs(was - act.peel) > 0.01) curl((was = act.peel));
    doll.pose(act.workers[0].body, 0);
  };
  return {
    group: group(block(w + 0.1, h, 0.06, 0, h / 2, 0.035, oak), paper, pot, doll.group),
    act,
    on: act.on,
    step: act.step,
    draw,
    face: () => 0.1,
  };
}
export const board = { front, back, free: true };
