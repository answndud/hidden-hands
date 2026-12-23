// 단추 한 벌: 앞모습 + 뒷면의 연기. 앞에서는 매끈한 단추, 뒤에서는 일꾼이 받치고 있는 나무 상자.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { drawn, paint, wood } from '../worker/material.js';
import { createAct, faceAt } from './button-act.js';

function front(spec) {
  const el = document.createElement('div'),
    target = document.createElement('button'),
    done = document.createElement('p');
  el.className = 'part button';
  target.type = 'button';
  target.textContent = spec.label;
  done.className = 'done';
  done.setAttribute('role', 'status');
  target.onclick = () => (done.textContent = spec.done);
  el.append(target, done);
  // 뒤에서 일꾼이 밀어 넣는 만큼만 단추가 돌아온다. 뒷면이 없으면 CSS의 :active가 대신한다
  const leak = act => target.style.setProperty('--in', act.depth.toFixed(3));
  return { el, target, leak };
}

function back({ w, unit, spec }) {
  const group = new THREE.Group(),
    act = createAct(),
    doll = createDoll();

  /* 상자: 파란 단추의 뒤. 나무 틀에 종이를 발라 앞면의 글자가 거꾸로 비친다 */
  const box = new THREE.Group(),
    frame = wood('#c99a62', '#9a6d3c', { seed: 5 }),
    rail = wood('#c99a62', '#9a6d3c', { seed: 6, repeat: [1, 1] }),
    blue = paint('#1f5eff', 0.6),
    T = 0.085;
  const bar = (sx, sy, sz, x, y, z, material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    box.add(m);
  };
  const deep = 0.62;
  // 옆면은 앞에서 흘러온 파란 칠
  bar(w - 0.01, 0.99, deep, 0, 0.5, -deep / 2 - 0.05, blue);
  bar(w, T, 0.07, 0, 1 - T / 2, -0.035, rail);
  bar(w, T, 0.07, 0, T / 2, -0.035, rail);
  for (const s of [-1, 1]) bar(T, 1 - T * 2, 0.07, s * (w / 2 - T / 2), 0.5, -0.035, frame);
  const paper = new THREE.Mesh(
    new THREE.PlaneGeometry(w - T * 2, 1 - T * 2),
    new THREE.MeshStandardMaterial({
      roughness: 1,
      map: drawn(1024, Math.round((1024 * (1 - T * 2)) / (w - T * 2)), (c, cw, ch) => {
        c.fillStyle = '#b9cdfb';
        c.fillRect(0, 0, cw, ch);
        const px = cw / (w - T * 2) / unit; // 앞면의 1px
        c.translate(cw / 2, ch / 2);
        c.scale(-px, px);
        c.fillStyle = '#eef3ff';
        c.font = '600 18px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(spec.label, 0, 0);
      }),
    }),
  );
  paper.position.set(0, 0.5, -0.045);
  paper.receiveShadow = true;
  box.add(paper);
  group.add(box, doll.group);

  const draw = () => {
    const face = faceAt(act.depth);
    box.position.z = face;
    doll.pose(act.body, face);
  };
  draw();
  return { group, act, on: act.on, step: act.step, draw, face: () => faceAt(act.depth) };
}

export const button = { front, back };
