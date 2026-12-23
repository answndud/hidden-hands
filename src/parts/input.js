// 입력창 한 벌. 앞에서는 매끈한 입력창, 뒤에서는 두 일꾼이 활자를 골라 종이 뒤에서 찍는다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, drawn, glowing, wood } from '../worker/material.js';
import { createAct, juggled } from './input-act.js';

const split = new Intl.Segmenter('ko', { granularity: 'grapheme' }),
  letters = text => [...split.segment(text)].map(s => s.segment);

function front(spec) {
  const el = document.createElement('div'),
    label = document.createElement('label'),
    box = document.createElement('div'),
    target = document.createElement('input'),
    ink = document.createElement('div'), // 일꾼이 찍은 모양. 값은 진짜 입력창에 그대로 있다
    line = document.createElement('span');
  el.className = 'part input';
  box.className = 'box';
  ink.className = 'ink';
  ink.setAttribute('aria-hidden', 'true');
  Object.assign(target, {
    type: 'text',
    id: 'write',
    placeholder: spec.placeholder,
    autocomplete: 'off',
    spellcheck: false,
    maxLength: 60,
  });
  label.htmlFor = target.id;
  label.textContent = spec.label;
  ink.append(line);
  box.append(target, ink);
  el.append(label, box);

  const measure = document.createElement('canvas').getContext('2d'),
    widths = new Map();
  const width = ch => {
    if (!widths.has(ch)) {
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(target);
      measure.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      measure.fontKerning = 'none';
      widths.set(ch, measure.measureText(ch).width);
    }
    return widths.get(ch);
  };
  let version = -1,
    shown = null,
    measured = null,
    starts = [0],
    scrolled = 0; // 글이 길어 왼쪽으로 밀린 거리
  return {
    el,
    target,
    box,
    // i번째 글자가 놓일 자리. 입력창의 왼쪽에서 잰 px
    place(i) {
      // 연기가 1초에 수백 번 묻는다. 글이나 글꼴이 바뀌었을 때만 다시 잰다
      if (measured !== target.value + target.offsetWidth) {
        measured = target.value + target.offsetWidth;
        starts = [parseFloat(getComputedStyle(target).paddingLeft)];
        for (const ch of letters(target.value)) starts.push(starts.at(-1) + width(ch));
      }
      return starts[Math.min(i, starts.length - 1)] - scrolled;
    },
    listen(emit) {
      box.classList.add('inked'); // 이제부터 글자는 일꾼이 찍는 대로 보인다
      const send = () => emit('value', letters(target.value));
      target.addEventListener('input', send);
      target.addEventListener('scroll', () => {
        scrolled = target.scrollLeft;
        line.style.left = `${-scrolled}px`;
      });
      if (target.value) send();
    },
    leak(act) {
      if (act === shown && act.version === version) return;
      shown = act;
      version = act.version;
      line.replaceChildren(
        ...act.glyphs.map(g => {
          const s = document.createElement('i');
          s.textContent = g.ch;
          s.style.opacity = g.shown ? 1 : 0;
          s.style.transform = `translateY(${g.drop.toFixed(1)}px) rotate(${(g.tilt + (g.wrong ? 180 : 0)).toFixed(1)}deg)`;
          return s;
        }),
      );
      scrolled = target.scrollLeft;
      line.style.left = `${-scrolled}px`;
    },
    poke: () => target.focus({ preventScroll: true }),
  };
}

function back({ w, unit, spec, front }) {
  const group = new THREE.Group(),
    act = createAct({ w, place: i => w / 2 - front.place(i) / unit }),
    dolls = [createDoll({ band: '#e2452f' }), createDoll({ band: '#e2452f', size: [1.22, 1.06] })];

  /* 창: 나무 틀에 바른 종이. 찍은 글자가 거꾸로 비친다 */
  const T = 0.075,
    rail = wood('#cfa878', '#94703f', { seed: 6 }),
    type = wood('#6b4a33', '#47301f', { seed: 3 }),
    R = 2,
    cw = Math.round(w * unit * R),
    ch = unit * R;
  for (const y of [T / 2, 1 - T / 2]) group.add(block(w, T, 0.1, 0, y, 0.05, rail));
  for (const s of [-1, 1]) group.add(block(T, 1 - T * 2, 0.1, s * (w / 2 - T / 2), 0.5, 0.05, rail));
  const map = drawn(cw, ch, () => {}),
    c = map.image.getContext('2d'),
    paper = new THREE.Mesh(new THREE.PlaneGeometry(w, 1), glowing(map));
  paper.position.set(0, 0.5, 0.012);
  paper.receiveShadow = true;
  const { fontWeight, fontSize, fontFamily, paddingLeft } = getComputedStyle(front.target);
  let version = -1;
  function print() {
    version = act.version;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#eef3fd';
    c.fillRect(0, 0, cw, ch);
    // 뒤에서 보므로 좌우를 뒤집는다. 여기부터 앞면의 px
    c.setTransform(-R, 0, 0, R, cw, 0);
    c.font = `${fontWeight} ${fontSize} ${fontFamily}`;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = '#a5b1c8';
    if (!act.glyphs.length) c.fillText(spec.placeholder, parseFloat(paddingLeft), unit / 2);
    c.textAlign = 'center';
    c.fillStyle = '#31405e';
    act.glyphs.forEach((g, i) => {
      if (!g.shown) return;
      c.save();
      c.translate((front.place(i) + front.place(i + 1)) / 2, unit / 2 + g.drop);
      c.rotate(((g.tilt + (g.wrong ? 180 : 0)) * Math.PI) / 180);
      c.fillText(g.ch, 0, 0);
      c.restore();
    });
    map.needsUpdate = true;
  }

  /* 활자 상자와 활자 */
  const box = act.workers[1].home,
    bin = { x: box.x + 0.42, z: 0.62 };
  group.add(block(0.52, 0.06, 0.6, bin.x, 0.03, bin.z, rail));
  for (const s of [-1, 1]) {
    group.add(block(0.05, 0.3, 0.6, bin.x + s * 0.26, 0.15, bin.z, rail));
    group.add(block(0.52, 0.3, 0.05, bin.x, 0.15, bin.z + s * 0.3, rail));
  }
  for (let i = 0; i < 9; i++) {
    const m = block(0.12, 0.12, 0.12, bin.x - 0.15 + (i % 3) * 0.15, 0.22 + (i % 2) * 0.04, bin.z - 0.17 + Math.floor(i / 3) * 0.17, type);
    m.rotation.set(i, i * 2, 0);
    group.add(m);
  }
  const held = block(0.17, 0.2, 0.13, 0, 0, 0, type),
    flying = [0, 1, 2].map(() => block(0.15, 0.17, 0.12, 0, 0, 0, type)),
    spilled = [0, 1, 2].map(() => block(0.15, 0.15, 0.13, 0, 0, 0, type));
  group.add(paper, held, ...flying, ...spilled, ...dolls.map(d => d.group));

  const at = new THREE.Vector3();
  const draw = () => {
    if (version !== act.version) print();
    dolls.forEach((doll, i) => doll.pose(act.workers[i].body, 0));
    const { body } = act.workers[0];
    held.position.copy(dolls[0].palms(at));
    held.rotation.set(body.now.lean * 0.6, body.now.turn, 0, 'YXZ');
    held.scale.setScalar(1 + act.seat * 0.25);
    if (act.seat) held.position.lerp(at.set(body.x, 0.125, body.z), act.seat);
    // 저글링하다 떨어뜨린 활자. 들킨 자리에 그대로 남는다
    spilled.forEach((m, i) => {
      m.visible = act.spilled > 0;
      if (!m.visible) return;
      const [x, y, z, a] = juggled(i, act.spilled);
      m.position.set(box.x + x * Math.cos(0.3) + z * Math.sin(0.3), y, box.z - x * Math.sin(0.3) + z * Math.cos(0.3));
      m.rotation.set(a, a * 0.6, 0);
    });
    flying.forEach((m, i) => {
      const f = act.flying[i];
      m.visible = !!f;
      if (!f) return;
      const from = act.workers[1].body,
        x = from.x + (body.x - from.x) * f.t;
      m.position.set(x, 0.85 + Math.sin(f.t * Math.PI) * (0.35 + Math.abs(body.x - from.x) * 0.12), from.z + (body.z - from.z) * f.t);
      m.rotation.set(f.t * 9, f.t * 5, 0);
      m.scale.setScalar(f.big ? 2 : 1);
    });
  };
  return { group, act, on: act.on, step: act.step, draw, face: () => 0.11 };
}

export const input = { front, back, wander: true }; // wander: 첫 일꾼이 부품 안을 돌아다닌다
