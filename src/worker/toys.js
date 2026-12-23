// 딴짓과 파업에 쓰는 소품. body.toy에 적힌 이름대로 손에 쥐여 준다. 처음 쓸 때 만들어 두고 다시 쓴다.
import * as THREE from 'three';
import { block, drawn, paint, smudge } from './material.js';

const stuff = {
    pot: new THREE.MeshStandardMaterial({ color: '#e3b63f', roughness: 0.3, metalness: 0.55 }),
    noodle: paint('#f6d98a', 0.8),
    stick: paint('#8a5a34', 0.7),
    red: paint('#d8352a', 0.6),
    white: paint('#fbfbf7', 0.8),
    lead: paint('#5b6470', 0.4),
    leather: paint('#7a4a2c', 0.6),
  },
  shadow = m => ((m.castShadow = true), m);
const drum = (r, h, material, top = r) => shadow(new THREE.Mesh(new THREE.CylinderGeometry(top, r, h, 18), material));

let fist = null;
// 주먹을 그린 팻말
const poster = () =>
  (fist ??= new THREE.MeshStandardMaterial({
    roughness: 0.9,
    map: drawn(160, 128, (c, w, h) => {
      c.fillStyle = '#fffaf0';
      c.fillRect(0, 0, w, h);
      c.fillStyle = c.strokeStyle = '#d8352a';
      c.lineWidth = 5;
      c.lineJoin = 'round';
      c.beginPath();
      c.roundRect(58, 78, 42, 44, 4);
      c.fill();
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.roundRect(42 + i * 19, 24 + (i === 0 || i === 3 ? 4 : 0), 17, 42, 8);
        c.fill();
      }
      c.beginPath();
      c.roundRect(42, 60, 74, 26, 10);
      c.fill();
      c.strokeStyle = '#fffaf0';
      c.beginPath();
      c.moveTo(46, 68);
      c.lineTo(92, 68);
      c.stroke();
    }),
  }));

const make = {
  ramen() {
    const g = new THREE.Group(),
      pot = new THREE.Group(),
      top = drum(0.082, 0.02, stuff.noodle),
      sticks = [-1, 1].map(() => drum(0.007, 0.24, stuff.stick)),
      steam = [0, 1, 2].map(() => smudge('#ffffff', 0.5, 0.16, 0.2));
    top.position.y = 0.045;
    pot.add(drum(0.08, 0.1, stuff.pot, 0.09), top);
    for (const s of [-1, 1]) {
      const ear = block(0.04, 0.016, 0.05, s * 0.105, 0.03, 0, stuff.pot);
      pot.add(ear);
    }
    g.add(pot, ...sticks, ...steam);
    return {
      g,
      draw({ grips: [l, r], t }) {
        pot.position.set(l.x, l.y + 0.05, l.z).lerp(r, 0.12);
        pot.position.y = l.y + 0.05;
        sticks.forEach((m, i) => {
          m.position.set(r.x + (i - 0.5) * 0.022, r.y + 0.01, r.z);
          m.rotation.set(0.5, 0, 0.35);
        });
        steam.forEach((m, i) => {
          const k = (t * 0.55 + i / 3) % 1;
          m.position.set(pot.position.x + Math.sin(k * 5 + i) * 0.03, pot.position.y + 0.12 + k * 0.38, pot.position.z);
          m.scale.setScalar(0.6 + k);
          m.material.opacity = Math.sin(k * Math.PI) * 0.45;
        });
      },
    };
  },
  cards() {
    const g = new THREE.Group(),
      card = () => block(0.055, 0.085, 0.008, 0, 0, 0, stuff.red),
      fan = [-2, -1, 0, 1, 2].map(card),
      one = card(),
      floor = [0, 1, 2, 3].map(card);
    g.add(...fan, one, ...floor);
    return {
      g,
      draw({ grips: [l, r], body, t }) {
        fan.forEach((m, i) => {
          m.position.set(l.x + (i - 2) * 0.026, l.y + 0.07 - Math.abs(i - 2) * 0.008, l.z + i * 0.004);
          m.rotation.set(-0.3, 0, (2 - i) * 0.24);
        });
        one.position.set(r.x, r.y + 0.05, r.z);
        one.visible = t % 1.9 < 1.3;
        const c = Math.cos(body.now.turn),
          s = Math.sin(body.now.turn);
        floor.forEach((m, i) => {
          const x = -0.12 + (i % 2) * 0.1,
            z = 0.46 + i * 0.045;
          m.position.set(body.x + x * c + z * s, body.up + 0.01 + i * 0.004, body.z - x * s + z * c);
          m.rotation.set(-Math.PI / 2, 0, i * 1.3);
        });
      },
    };
  },
  jegi() {
    const g = new THREE.Group(),
      feathers = [0, 1, 2, 3, 4].map(i => {
        const m = block(0.012, 0.13, 0.03, Math.cos(i * 1.26) * 0.022, 0.07, Math.sin(i * 1.26) * 0.022, stuff.white);
        m.rotation.set(Math.sin(i * 1.26) * 0.35, 0, -Math.cos(i * 1.26) * 0.35);
        return m;
      });
    g.add(drum(0.032, 0.02, stuff.lead), ...feathers);
    return {
      g,
      draw({ body, t }) {
        const p = (t * 1.35) % 1,
          c = Math.cos(body.now.turn),
          s = Math.sin(body.now.turn);
        g.position.set(body.x - 0.1 * c + 0.2 * s, body.up + 0.24 + 4 * p * (1 - p) * 0.95, body.z + 0.1 * s + 0.2 * c);
        g.rotation.z = Math.sin(p * 9) * 0.2;
      },
    };
  },
  radio() {
    const g = new THREE.Group(),
      face = block(0.13, 0.12, 0.01, -0.06, 0.12, 0.076, stuff.lead),
      dial = drum(0.034, 0.02, stuff.pot);
    dial.position.set(0.085, 0.12, 0.08);
    dial.rotation.x = Math.PI / 2;
    const wire = drum(0.006, 0.42, stuff.pot);
    wire.position.set(0.12, 0.42, 0);
    wire.rotation.z = -0.3;
    g.add(block(0.32, 0.22, 0.14, 0, 0.12, 0, stuff.red), face, dial, wire);
    return {
      g,
      draw({ body, t }) {
        const c = Math.cos(body.now.turn),
          s = Math.sin(body.now.turn);
        g.position.set(body.x + 0.36 * c + 0.12 * s, body.up, body.z - 0.36 * s + 0.12 * c);
        g.rotation.y = body.now.turn - 0.25;
        g.scale.y = 1 + Math.abs(Math.sin(t * 3.7)) * 0.05;
      },
    };
  },
  fist() {
    const g = new THREE.Group(),
      board = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.03), poster()));
    board.position.y = 0.5;
    g.add(drum(0.014, 0.75, stuff.stick), board);
    return {
      g,
      draw({ grips: [, r], t }) {
        g.position.copy(r);
        g.rotation.z = Math.sin(t * 7) * 0.1;
      },
    };
  },
  bag() {
    const g = new THREE.Group();
    g.add(block(0.2, 0.14, 0.07, 0, -0.11, 0, stuff.leather), block(0.07, 0.04, 0.02, 0, -0.03, 0, stuff.leather));
    return {
      g,
      draw({ grips: [l], body }) {
        g.position.copy(l);
        g.rotation.y = body.now.turn + Math.PI / 2;
      },
    };
  },
};

// 인형 하나의 소품 주머니
export function createToys(group) {
  const mine = new Map();
  return (body, grips) => {
    const name = body.toy;
    for (const [key, { g }] of mine) g.visible = key === name;
    if (!make[name]) return;
    if (!mine.has(name)) {
      mine.set(name, make[name]());
      group.add(mine.get(name).g);
    }
    mine.get(name).draw({ grips, body, t: body.time });
  };
}
