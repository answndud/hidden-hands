// 기본 한 벌. 부품이 아닌 것(제목)도 뒤에서는 누군가 들고 서 있다.
import { createDoll } from '../worker/doll.js';
import { block, fuse } from '../worker/material.js';
import { createAct, TOP } from './hold-act.js';
import { group, oak, pale, put, rod } from './kit.js';

const SIZES = [
  [1, 1],
  [1.2, 1.05],
  [0.88, 0.97],
];
function front({ el }) {
  return {
    el,
    target: el,
    drop: 1.04,
    leak: act =>
      (el.style.transform = act.sag > 0.004 ? `translateY(${(act.sag * 22).toFixed(1)}px) rotate(${(-act.sag * 2.4).toFixed(2)}deg)` : ''),
    poke() {},
  };
}
function back({ w, spec }) {
  const seed = spec.seed ?? 0,
    at = Math.min(w * 0.3, 3.2) * (seed % 2 ? -1 : 1),
    act = createAct({ x: at, seed }),
    doll = createDoll({ band: '#c9ced8', size: SIZES[seed % 3] }),
    plank = group(block(Math.min(2.4, w * 0.8), 0.07, 0.24, at, TOP + 0.09, 0.3, oak), block(0.5, 0.05, 0.34, at, TOP + 0.03, 0.34, pale)),
    broom = rod(0.02, pale),
    brush = block(0.3, 0.12, 0.09, 0, 0, 0, oak);
  fuse(plank);
  const g = group(plank, broom, brush, doll.group);
  const draw = () => {
    const { scene } = act,
      propped =
        !!scene && (scene.first ? scene.t < 4 : scene.lazy ? scene.t < (scene.seen ?? Infinity) + 1.2 : !!scene.home || !!scene.strike),
      x = at + (propped ? 0.36 : 0.72);
    plank.position.y = -act.sag;
    // 혼자 받치고 있는 빗자루. 들키면 치워 둔다
    broom.span([x, 0.1, propped ? 0.36 : 0.62], [x + (propped ? 0 : 0.1), propped ? TOP : 0.98, propped ? 0.32 : 0.04]);
    put(brush, x, 0.07, propped ? 0.36 : 0.63);
    doll.pose(act.workers[0].body, 0);
  };
  return { group: g, act, at, on: act.on, step: act.step, draw, face: () => 0.02 };
}
export const hold = { front, back, free: true, ledge: true };
