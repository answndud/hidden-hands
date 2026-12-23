// 월간과 연간을 넘기는 단추. 뒤에서는 둘이 시소를 탄다.
import { createDoll } from '../worker/doll.js';
import { block, paint } from '../worker/material.js';
import { html } from './dom.js';
import { BLUE, group, oak, pale, put, round } from './kit.js';
import { ARM, createAct, PIVOT } from './toggle-act.js';

function front(spec) {
  const knob = html('i'),
    target = html('button', { type: 'button', className: 'switch', role: 'switch', ariaChecked: 'false', ariaLabel: spec.label }, knob),
    el = html('div', { className: 'part toggle' }, html('span', {}, spec.sides[0]), target, html('span', {}, spec.sides[1]));
  let send = null;
  const show = k => target.style.setProperty('--at', k.toFixed(3));
  target.addEventListener('click', () => {
    const on = target.ariaChecked !== 'true';
    target.ariaChecked = on;
    dispatchEvent(new CustomEvent('billing', { detail: on }));
    if (send) send('flip', on);
    else show(+on);
  });
  return {
    el,
    target,
    drop: 1,
    on: () => target.ariaChecked === 'true',
    listen: emit => (send = emit),
    leak: act => show(act.at),
    poke: () => target.click(),
  };
}
function back({ front: f }) {
  const act = createAct({ on: f.on() }),
    dolls = [createDoll({ band: '#f2a900', size: [1.25, 1.06] }), createDoll({ band: '#f2a900', size: [0.84, 0.97] })],
    plank = put(
      group(
        block(ARM * 2.3, 0.07, 0.42, 0, 0, 0, pale),
        ...[-1, 1].map(s => block(0.05, 0.03, 0.42, s * ARM * 1.1, 0.045, 0, paint(BLUE, 0.6))),
      ),
      0,
      PIVOT,
      0.62,
    ),
    log = put(round(0.13, 0.5, oak), 0, PIVOT - 0.15, 0.62),
    foot = [-1, 1].map(s => {
      const m = block(0.08, 0.34, 0.46, s * 0.13, 0.13, 0.62, oak);
      m.rotation.z = s * 0.5;
      return m;
    });
  log.rotation.x = Math.PI / 2;
  const draw = () => {
    plank.rotation.z = act.tilt;
    dolls.forEach((d, i) => d.pose(act.workers[i].body, 0, false));
  };
  return { group: group(plank, log, ...foot, ...dolls.map(d => d.group)), act, on: act.on, step: act.step, draw, face: () => 0.02 };
}
export const toggle = { front, back };
