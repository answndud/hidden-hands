// 어느 일꾼이든 함께 쓰는 몸짓: 두 손의 자리, 떨기, 걷기. 화면과 상관없는 계산만 한다.
import { clamp } from '../util.js';

export const hands = (x, y, z) => ({ lx: x, ly: y, lz: z, rx: x, ry: y, rz: z });
export const tremble = (t, size, fast = 1) => Math.sin(t * 83 * fast) * size + Math.sin(t * 131 * fast) * size * 0.5;

// 몸을 옮긴다. axis는 'x'나 'z'. 남은 거리를 돌려준다
export function glide(body, axis, want, dt, fast = 9, most = 3.2) {
  const v = `v${axis}`,
    far = want - body[axis];
  body[v] += (clamp(far * fast, -most, most) - body[v]) * Math.min(1, dt * 22);
  return Math.abs(far);
}
