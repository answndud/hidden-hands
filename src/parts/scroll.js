// 스크롤 한 벌. 앞모습은 브라우저의 스크롤 그대로이고, 뒤에서는 두 일꾼이 바퀴를 돌려 종이를 감는다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, drawn, paint, wood } from '../worker/material.js';
import { createAct, HUB } from './scroll-act.js';

const UP = 0.5; // 바퀴에 매달려 돌 수 있게 양쪽 디딤대를 높인다
const GEAR = 150; // 앞면이 이만큼(px) 움직이면 바퀴가 1라디안 돈다

function front() {
  const root = document.getElementById('front');
  return {
    target: null, // 화면에 따로 놓이는 자리가 없다. 뒷면이 화면을 따라다닌다
    listen: emit => addEventListener('scroll', () => emit('scroll', scrollY / GEAR), { passive: true }),
    start: act => act.jump(scrollY / GEAR),
    // 세게 감다가 멈추면 앞면이 덜컥한다. 뒤집히는 동안에는 main.js가 앞면을 움직이므로 건드리지 않는다
    leak: act => root.style.setProperty('--jolt', `${act.jolt.toFixed(1)}px`),
  };
}

function back() {
  const group = new THREE.Group(),
    act = createAct(),
    dolls = [createDoll({ band: '#2f9e62', size: [0.88, 1] }), createDoll({ band: '#2f9e62', size: [1.1, 0.96] })];

  /* 바퀴. 여덟 손잡이 가운데 하나만 파랗게 칠해 도는 것이 보인다 */
  const wheel = new THREE.Group(),
    oak = wood('#a5805a', '#6b4c30', { seed: 4 }),
    pale = wood('#d2b48c', '#9c7c56', { seed: 8 }),
    blue = paint('#1f5eff', 0.7);
  wheel.position.set(0, HUB, 0.34);
  const disc = (r, depth, z, material) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, depth, 32), material);
    m.rotation.x = Math.PI / 2;
    m.position.z = z;
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const roll = drawn(256, 256, (c, s) => {
    c.fillStyle = '#f4f7ff';
    c.fillRect(0, 0, s, s);
    c.strokeStyle = '#a9b7d2';
    c.lineWidth = 3;
    c.beginPath();
    for (let a = 0; a < 44; a += 0.1) c.lineTo(s / 2 + Math.cos(a) * a * 2.8, s / 2 + Math.sin(a) * a * 2.8);
    c.stroke();
  });
  wheel.add(disc(0.34, 0.24, -0.1, new THREE.MeshStandardMaterial({ map: roll, roughness: 1 })), disc(0.08, 0.14, 0.08, oak));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.032, 8, 40), oak);
  rim.castShadow = true;
  rim.position.z = 0.05;
  rim.receiveShadow = true;
  wheel.add(rim);
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Group();
    spoke.rotation.z = (i * Math.PI) / 4;
    spoke.add(block(0.5, 0.045, 0.04, 0.28, 0, 0.06, i ? pale : blue));
    const knob = block(0.07, 0.07, 0.13, 0.5, 0, 0.09, i ? pale : blue);
    spoke.add(knob);
    wheel.add(spoke);
  }
  group.add(wheel, block(0.12, HUB + UP, 0.1, 0, (HUB - UP) / 2, 0.06, oak));

  // 바퀴에 매달리면 몸이 통째로 바퀴와 함께 돈다
  const rider = new THREE.Group();
  rider.position.set(0, HUB, 0);
  dolls[1].group.position.y = -HUB;
  rider.add(dolls[1].group);
  group.add(dolls[0].group, rider);

  for (const s of [-1, 1]) {
    group.add(block(0.86, 0.07, 1.1, s * 0.92, -0.035, 0.62, pale));
    for (const x of [0.56, 1.28]) for (const z of [0.16, 1.08]) group.add(block(0.07, UP, 0.07, s * x, -UP / 2, z, oak));
  }
  // 발판의 바닥이 원점이 되게 통째로 올린다
  const lift = new THREE.Group();
  group.position.y = UP;
  lift.add(group);

  const draw = () => {
    wheel.rotation.z = act.angle + act.tug;
    rider.rotation.z = act.ride;
    dolls.forEach((doll, i) => doll.pose(act.workers[i].body, 0, !i || !act.ride));
  };
  return { group: lift, act, on: act.on, step: act.step, draw, face: () => 0.02 };
}

export const scroll = { front, back };
