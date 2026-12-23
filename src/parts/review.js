// 고객 후기. 뒤에서는 직원이 가발과 가짜 수염을 갈아 쓴다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, brass, fuse, paint } from '../worker/material.js';
import { html, svg } from './dom.js';
import { FONT, group, oak, pale, pane, put, rail, rod, sheet, stand } from './kit.js';
import { createAct } from './review-act.js';

// 사진. 자세히 보면 셋이 같은 나무 얼굴이다
const HAIR = [
  { color: '#2b2f3a', d: 'M13 34C11 14 24 8 33 9c12 1 20 9 18 26-3-8-7-11-10-12-7 4-17 4-22 1-3 2-5 5-6 10Z' },
  { color: '#8a4b2a', d: 'M10 52C5 30 12 9 32 8s27 21 22 44l-8 2c3-10 3-20-1-27-8 3-17 3-26 0-4 7-4 17-1 27Z' },
  { color: '#c9ced8', d: 'M12 30c-4-5 0-12 5-12 1-8 11-11 16-7 6-3 14 1 14 8 6 1 8 8 3 12-2-5-5-7-8-7-7 2-15 2-22-1-4 1-6 3-8 7Z' },
];
function photo(i) {
  const { color, d } = HAIR[i % 3];
  const s = svg('svg', { viewBox: '0 0 64 64', width: 88, height: 88, 'aria-hidden': 'true' });
  const add = (tag, props) => s.append(svg(tag, props));
  add('rect', { width: 64, height: 64, fill: ['#dfe8ff', '#ffe9dc', '#def3ea'][i % 3] });
  add('path', { d: 'M8 66c1-13 11-18 24-18s23 5 24 18Z', fill: '#2f6bff' });
  add('rect', { x: 28, y: 42, width: 8, height: 9, fill: '#c1935a' });
  add('ellipse', { cx: 32, cy: 32, rx: 14, ry: 16, fill: '#d9ae76' });
  add('path', { d: 'M22 26c4 6 4 12 1 17M41 23c-3 7-2 13 1 18', fill: 'none', stroke: '#b98850', 'stroke-width': 0.8, opacity: 0.7 });
  if (i % 3 === 0) add('path', { d: 'M24 39c3-4 6-3 8-1 2-2 5-3 8 1-3 2-6 2-8 0-2 2-5 2-8 0Z', fill: color });
  if (i % 3 === 2) add('path', { d: 'M20 36c2 5 7 6 12 6s10-1 12-6c2 12-3 21-12 21S18 48 20 36Z', fill: color });
  add('path', { d, fill: color });
  return s;
}
function front(spec) {
  const words = html('blockquote', { className: 'live' }),
    who = html('p', { className: 'who live' }),
    face = html('div', { className: 'face live' }),
    prev = html('button', { type: 'button', className: 'round', ariaLabel: '이전 후기' }, '←'),
    next = html('button', { type: 'button', className: 'round', ariaLabel: '다음 후기' }, '→'),
    el = html('div', { className: 'part review', ariaLive: 'polite' }, face, words, who, html('div', { className: 'turns' }, prev, next)),
    n = spec.items.length;
  let at = 0,
    was = '',
    send = null;
  const show = (i, off = 0) => {
    if (was === `${i}${off}`) return;
    was = `${i}${off}`;
    face.replaceChildren(photo(i));
    face.classList.toggle('empty', !!off);
    words.textContent = spec.items[i].words;
    who.textContent = spec.items[i].who;
  };
  const go = way => {
    at = (at + way + n) % n;
    if (send) send('turn', at);
    else show(at);
  };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  show(0);
  return {
    el,
    target: el,
    box: face,
    drop: 0.45,
    words,
    items: spec.items,
    poke: () => next.click(),
    face,
    count: n,
    at: () => at,
    listen: emit => (send = emit),
    leak: act => show(act.shown, act.off),
  };
}
// 가발 셋. 머리의 가운데가 원점이고 +z가 얼굴이다
function wigs() {
  const lump = (material, r, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), material);
    m.castShadow = true;
    m.scale.set(sx, sy, sz);
    return put(m, x, y, z);
  };
  const [black, red, gray] = HAIR.map(h => paint(h.color, 0.95));
  return [
    // 가르마와 콧수염
    group(
      lump(black, 0.165, 0, 0.2, -0.03, 1.08, 0.72, 1.1),
      lump(black, 0.07, 0.07, 0.24, 0.12, 1.5, 0.6, 0.8),
      lump(black, 0.035, 0.035, 0.075, 0.12, 1.4, 0.6, 0.6),
      lump(black, 0.035, -0.035, 0.075, 0.12, 1.4, 0.6, 0.6),
    ),
    // 긴 머리
    group(
      lump(red, 0.175, 0, 0.19, -0.03, 1.08, 0.8, 1.1),
      lump(red, 0.09, 0.14, 0.0, -0.03, 0.8, 2.1, 1),
      lump(red, 0.09, -0.14, 0.0, -0.03, 0.8, 2.1, 1),
      lump(red, 0.12, 0, 0.0, -0.13, 1.2, 1.7, 0.6),
    ),
    // 뽀글머리와 긴 수염
    group(
      ...[0, 1, 2, 3, 4, 5, 6].map(i => lump(gray, 0.085, Math.cos(i * 0.9) * 0.13, 0.2 + (i % 2) * 0.03, Math.sin(i * 0.9) * 0.13 - 0.02)),
      lump(gray, 0.12, 0, 0.27, -0.02),
      lump(gray, 0.08, 0, 0.0, 0.11, 1.15, 1.7, 0.55),
    ),
  ];
}
function back({ w, h, unit, front: f }) {
  const size = w,
    x = 0,
    y = h - w / 2,
    up = Math.max(0, y - 0.72),
    act = createAct({ x, up, count: f.count }),
    dolls = [createDoll({ band: '#ff6f91' }), createDoll({ band: '#ff6f91', size: [1.15, 1.04] })],
    hair = wigs(),
    spare = wigs(),
    // 사진틀. 앞면의 사진 자리에 뚫린 창이다
    frame = group(
      ...[-1, 1].map(s => block(0.1, size + 0.2, 0.14, x + s * (size / 2 + 0.02), y, 0.1, rail)),
      ...[-1, 1].map(s => block(size + 0.24, 0.1, 0.14, x, y + s * (size / 2 + 0.02), 0.1, rail)),
    ),
    glass = put(
      sheet(size, size, unit, (c, pw, ph) => {
        c.fillStyle = '#e6eeff';
        c.fillRect(0, 0, pw, ph);
      }),
      x,
      y,
      0.03,
    ),
    // 가발 걸이
    rack = group(
      block(1.5, 0.08, 0.08, x + 1.75, 1.0, 0.35, oak),
      ...[-1, 1].map(s => block(0.07, 1.0, 0.07, x + 1.75 + s * 0.7, 0.5, 0.35, oak)),
      ...[0, 1, 2].map(i =>
        put(rod(0.03, pale), x + 1.27 + i * 0.48, 1.1, 0.35).span([x + 1.27 + i * 0.48, 1.03, 0.35], [x + 1.27 + i * 0.48, 1.2, 0.35]),
      ),
    );
  // 선반 아래에 매단 대본. 손님이 할 말이 미리 적혀 있다
  const wide = f.el.offsetWidth / unit - 0.2,
    low = -(f.words.offsetTop + f.words.offsetHeight - f.face.offsetTop - f.face.offsetHeight) / unit + 0.45 - 0.55,
    long = f.words.offsetHeight / unit + 0.7;
  const script = put(
      pane(wide, long, unit, (c, pw, ph) => {
        const { words, who } = f.items[act.shown];
        c.fillStyle = '#f7f1e2';
        c.fillRect(0, 0, pw, ph);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#31405e';
        const size = Math.min(27, pw / 14);
        c.font = `600 ${size}px ${FONT}`;
        const lines = [''];
        for (const word of words.split(/(?<= )/)) {
          if (c.measureText(lines.at(-1) + word).width > pw * 0.88) lines.push('');
          lines[lines.length - 1] += word;
        }
        lines.forEach((l, i) => c.fillText(l.trim(), pw / 2, ph * 0.4 + (i - (lines.length - 1) / 2) * size * 1.35));
        c.fillStyle = '#8a7a5c';
        c.font = `500 15px ${FONT}`;
        c.fillText(who, pw / 2, ph - 24);
      }),
      0,
      low,
      0,
    ),
    cords = [-1, 1].map(s =>
      rod(0.014, oak).span([s * Math.min(2, wide * 0.4), low + long, 0.05], [s * Math.min(2, wide * 0.4), -0.05, 0.05]),
    );
  hair.forEach(m => dolls[0].head.add(m));
  spare.forEach((m, i) => put(m, x + 1.27 + i * 0.48, 1.02, 0.35));
  const flash = put(block(0.2, 0.14, 0.16, 0, 0, 0, brass()), 0, 0, 0);
  const at = new THREE.Vector3();
  let told = 0;
  const draw = () => {
    if (told !== act.shown) {
      told = act.shown;
      script.print();
    }
    const show = i => i === act.shown % 3 && !act.off;
    hair.forEach((m, i) => (m.visible = show(i)));
    spare.forEach((m, i) => (m.visible = !show(i)));
    dolls.forEach((d, i) => d.pose(act.workers[i].body, 0));
    flash.position.copy(dolls[1].palms(at));
    flash.rotation.y = act.workers[1].body.now.turn;
  };
  return {
    group: group(
      fuse(frame),
      stand(x, up, 0.6, 0.9, 0.6),
      glass,
      script,
      ...cords,
      fuse(rack),
      ...spare,
      flash,
      ...dolls.map(d => d.group),
    ),
    act,
    on: act.on,
    step: act.step,
    draw,
    face: () => 0.17,
  };
}
export const review = { front, back };
