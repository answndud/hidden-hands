// 실시간 동기화. 앞에서는 두 기기에 같은 그림이 뜨고, 뒤에서는 쌍둥이가 붓으로 그린다.
import { createDoll } from '../worker/doll.js';
import { paint } from '../worker/material.js';
import { html, svg } from './dom.js';
import { BLUE, group, pane, put, rod, stand } from './kit.js';
import { createAct, point } from './sync-act.js';

const N = 48;
function trace(shape, who, k) {
  const out = [];
  for (let i = 0; i <= N * k; i++) out.push(point(shape, i / N, who));
  return out;
}
function front(spec) {
  const picks = spec.shapes.map((name, i) => html('button', { type: 'button', ariaPressed: String(!i) }, name)),
    lines = [0, 1].map(() =>
      svg('polyline', {
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 0.14,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
      }),
    ),
    screens = html(
      'div',
      { className: 'screens', ariaHidden: 'true' },
      ...lines.map((l, i) => html('div', { className: i ? 'screen phone' : 'screen' }, svg('svg', { viewBox: '-1.2 -1.2 2.4 2.4' }, l))),
    ),
    el = html(
      'div',
      { className: 'part sync' },
      html('p', { className: 'label' }, spec.label),
      html('div', { className: 'picks', role: 'group', ariaLabel: spec.label }, ...picks),
      screens,
    );
  let shape = 0;
  const show = drawn => lines.forEach((l, who) => l.setAttribute('points', trace(shape, who, drawn[who]).map(([x, y]) => `${x.toFixed(3)},${(-y).toFixed(3)}`).join(' '))); // prettier-ignore
  show([1, 1]);
  let send = null,
    was = '';
  picks.forEach((b, i) =>
    b.addEventListener('click', () => {
      shape = i;
      picks.forEach((p, n) => (p.ariaPressed = String(n === i)));
      if (send) send('shape', i);
      else show([1, 1]);
    }),
  );
  return {
    el,
    target: el,
    screens,
    shape: () => shape,
    listen: emit => (send = emit),
    leak: act => {
      const now = `${shape}${act.drawn}`;
      if (now === was) return;
      was = now;
      show(act.drawn);
    },
  };
}
function back({ w, unit, front: f }) {
  const boxes = [...f.screens.children],
    base = f.el.offsetHeight,
    spots = boxes.map(b => ({
      x: w / 2 - (b.offsetLeft + b.offsetWidth / 2) / unit,
      w: b.offsetWidth / unit,
      h: b.offsetHeight / unit,
      y: (base - b.offsetTop - b.offsetHeight) / unit,
    })),
    y = spots[0].y + spots[0].h / 2,
    r = (Math.min(...boxes.map(b => Math.min(b.offsetWidth, b.offsetHeight))) / unit) * 0.38,
    up = Math.max(0, y - 0.85),
    act = createAct({ shape: f.shape(), xs: spots.map(s => s.x), y, r, up }),
    dolls = [0, 1].map(() => createDoll({ band: '#e24fae', size: [0.95, 1] }));
  const panes = spots.map((s, who) =>
    put(
      pane(s.w, s.h, unit, (c, pw, ph) => {
        c.fillStyle = '#eef3fd';
        c.fillRect(0, 0, pw, ph);
        c.strokeStyle = BLUE;
        c.lineWidth = 6;
        c.lineJoin = c.lineCap = 'round';
        c.beginPath();
        for (const [x, py] of trace(act.shape, who, act.drawn[who])) c.lineTo(pw / 2 + x * r * unit, ph / 2 - py * r * unit);
        c.stroke();
      }),
      s.x,
      s.y,
      0,
    ),
  );
  const brushes = dolls.map(() => rod(0.018, paint(BLUE, 0.5))),
    stands = act.workers.map(k => stand(k.home.x, up, 0.68, 0.8, 0.56));
  let was = '1,1' + act.shape;
  const draw = () => {
    const now = act.drawn + '' + act.shape;
    if (now !== was) {
      was = now;
      panes.forEach(p => p.print());
    }
    act.workers.forEach(({ body }, i) => {
      dolls[i].pose(body, 0);
      brushes[i].visible = !!body.hold;
      if (body.hold) brushes[i].span([body.hold[1][0], body.hold[1][1], 0.06], dolls[i].grips[body.swap ? 0 : 1].toArray());
    });
  };
  return {
    group: group(...panes, ...brushes, ...stands, ...dolls.map(d => d.group)),
    act,
    on: act.on,
    step: act.step,
    draw,
    face: () => 0.11,
  };
}
export const sync = { front, back, free: true };
