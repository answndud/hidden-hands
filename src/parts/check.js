// 체크박스. 뒤에서는 큰 붓으로 칠하고 걸레로 닦는다.
import { createDoll } from '../worker/doll.js';
import { block, paint } from '../worker/material.js';
import { createAct, stroke } from './check-act.js';
import { html, svg } from './dom.js';
import { BLUE, group, pale, pane, put, rod, round } from './kit.js';

const path = k => Array.from({ length: Math.ceil(24 * k) + 1 }, (_, i) => stroke(Math.min(k, i / 24)));
function front(spec) {
  const target = html('input', { type: 'checkbox' }),
    line = svg('polyline', {
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 0.26,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }),
    box = html('span', { className: 'tick' }, target, svg('svg', { viewBox: '-1 -1 2 2', 'aria-hidden': 'true' }, line)),
    el = html('div', { className: 'part check' }, html('label', {}, box, spec.label));
  let was = -1;
  const show = (ink, fade = 1) => {
    if (was === ink + fade * 2) return;
    was = ink + fade * 2;
    line.setAttribute('points', ink ? path(ink).map(([x, y]) => `${x.toFixed(3)},${(-y).toFixed(3)}`).join(' ') : ''); // prettier-ignore
    line.style.opacity = fade;
  };
  let send = null;
  target.addEventListener('change', () => (send ? send('check', target.checked) : show(+target.checked)));
  return {
    el,
    target: el,
    tick: box,
    drop: 0.35,
    on: () => target.checked,
    listen: emit => (send = emit),
    leak: act => show(act.ink, act.fade),
    poke: () => target.click(),
  };
}
function back({ w, unit, h, front: f }) {
  const { tick } = f,
    size = tick.offsetWidth / unit,
    x = w / 2 - (tick.offsetLeft + tick.offsetWidth / 2) / unit,
    y = h - (tick.offsetTop + tick.offsetHeight / 2) / unit,
    act = createAct({ x, y, r: size / 2, on: f.on() }),
    doll = createDoll({ band: '#ff5c5c', size: [0.94, 1.05] }),
    paper = pane(size, size, unit, (c, pw, ph) => {
      c.fillStyle = '#eef3fd';
      c.fillRect(0, 0, pw, ph);
      if (!act.ink) return;
      c.globalAlpha = act.fade;
      c.strokeStyle = BLUE;
      c.lineWidth = pw * 0.14;
      c.lineCap = c.lineJoin = 'round';
      c.beginPath();
      for (const [px, py] of path(act.ink)) c.lineTo(pw / 2 + (px * pw) / 2, ph / 2 - (py * ph) / 2);
      c.stroke();
      c.globalAlpha = 1;
    }),
    handle = rod(0.022, pale),
    hair = rod(0.05, paint(BLUE, 0.9)),
    rag = block(0.24, 0.2, 0.05, 0, 0, 0, paint('#e9e4d8', 1)),
    pot = group(
      put(round(0.13, 0.2, paint('#8b95a5', 0.35), 0.15), x + size / 2 + 0.35, 0.1, 0.55),
      put(round(0.13, 0.01, paint(BLUE, 0.3)), x + size / 2 + 0.35, 0.2, 0.55),
    );
  put(paper, x, y - size / 2, 0);
  let was = '';
  const draw = () => {
    const now = act.ink + '/' + act.fade;
    if (now !== was) {
      was = now;
      paper.print();
    }
    const { body } = act.workers[0];
    doll.pose(body, 0);
    rag.visible = act.rag && !!body.hold;
    handle.visible = hair.visible = !rag.visible;
    if (body.hold) {
      const [a, b] = body.hold[0];
      handle.span([a, b, 0.16], [a - 0.12, b - 0.12, 0.66]);
      hair.span([a, b, 0.07], [a, b, 0.17]);
      put(rag, a, b, 0.13);
    } else {
      const s = Math.sin(body.now.turn) * 0.2,
        z = Math.cos(body.now.turn) * 0.24;
      handle.span([body.x + s, 0.14, body.z + z], [body.x + s, 0.82, body.z + z * 0.8]);
      hair.span([body.x + s, 0.01, body.z + z], [body.x + s, 0.15, body.z + z]);
    }
  };
  return { group: group(paper, handle, hair, rag, pot, doll.group), act, on: act.on, step: act.step, draw, face: () => 0.11 };
}
export const check = { front, back, free: true };
