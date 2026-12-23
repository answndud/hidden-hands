// 이용약관. 뒤에서는 커다란 두루마리이고, 그 위에서 누가 자고 있다.
import * as THREE from 'three';
import { random } from '../util.js';
import { createDoll } from '../worker/doll.js';
import { block, drawn, fuse } from '../worker/material.js';
import { html } from './dom.js';
import { FONT, group, oak, pane, put, round } from './kit.js';
import { createAct, R } from './terms-act.js';

function front(spec) {
  const paper = html(
      'div',
      { className: 'paper live', tabIndex: 0, role: 'region', ariaLabel: spec.label },
      ...spec.lines.map(t => html('p', {}, t)),
    ),
    el = html('div', { className: 'part terms' }, html('p', { className: 'label' }, spec.label), paper);
  return {
    el,
    target: paper,
    drop: 0.6,
    text: spec.lines,
    listen: emit => paper.addEventListener('scroll', () => emit('scroll', paper.scrollTop / 60)),
    leak() {},
    // 뒤에서 누르면 한 단락씩 넘긴다. 고른 뒤에는 화살표로도 넘긴다
    poke() {
      paper.focus({ preventScroll: true });
      const end = paper.scrollTop + paper.clientHeight >= paper.scrollHeight - 4;
      paper.scrollTo({ top: end ? 0 : paper.scrollTop + 90, behavior: 'smooth' });
    },
  };
}
function back({ w, h, unit, front: f }) {
  const long = Math.min(w, 5),
    act = createAct({ at: f.target.scrollTop / 60 }),
    doll = createDoll({ band: '#7a8494', size: [1.2, 1] });
  // 빽빽한 글. 읽히지 않아야 한다
  const print = (c, cw, ch, row) => {
    const roll = random(3);
    c.fillStyle = '#f1ead8';
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#a99f8a';
    for (let y = row; y < ch - 2; y += row)
      for (let x = 10; x < cw - 12;) {
        const n = 8 + roll() * 34;
        c.fillRect(x, y, Math.min(n, cw - 12 - x), row * 0.32);
        x += n + 5;
      }
  };
  const map = drawn(1024, 512, (c, cw, ch) => print(c, cw, ch, 14));
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.rotation = Math.PI / 2;
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(R, R, long, 40, 1), [
    new THREE.MeshStandardMaterial({ map, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: '#e2d8bf', roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: '#e2d8bf', roughness: 1 }),
  ]);
  roll.castShadow = roll.receiveShadow = true;
  roll.rotation.order = 'ZXY';
  roll.rotation.z = Math.PI / 2;
  put(roll, 0, R, 0.75);
  const knobs = [-1, 1].map(s => put(round(0.09, 0.3, oak), s * (long / 2 + 0.12), R, 0.75));
  knobs.forEach(m => (m.rotation.z = Math.PI / 2));
  const rest = group(
      ...[-1, 1].flatMap(s => [-1, 1].map(z => block(0.14, 0.16, 0.2, s * (long / 2 - 0.3), 0.08, 0.75 + z * (R - 0.02), oak))),
    ),
    face = put(
      pane(w, h - 0.6, unit, (c, pw, ph) => {
        c.fillStyle = '#eef3fd';
        c.fillRect(0, 0, pw, ph);
        c.fillStyle = '#7f8ca8';
        c.font = `400 13px ${FONT}`;
        c.textBaseline = 'top';
        let y = 14 - f.target.scrollTop;
        for (const line of f.text) {
          let row = '';
          for (const ch of `${line}\n`) {
            if (ch === '\n' || c.measureText(row + ch).width > pw - 40) {
              if (y > -20 && y < ph) c.fillText(row, 18, y);
              y += 22;
              row = '';
            }
            if (ch !== '\n') row += ch;
          }
          y += 10;
        }
      }),
      0,
      0.6,
      0,
    );
  let was = f.target.scrollTop;
  const draw = () => {
    if (Math.abs(was - f.target.scrollTop) > 1) {
      was = f.target.scrollTop;
      face.print();
    }
    roll.rotation.y = act.roll * 2.2;
    doll.pose(act.workers[0].body, 0, false);
  };
  return { group: group(face, roll, ...knobs, fuse(rest), doll.group), act, on: act.on, step: act.step, draw, face: () => 0.11 };
}
export const terms = { front, back };
