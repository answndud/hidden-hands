// 어느 부품의 일꾼이든 함께 쓰는 몸짓: 떨기, 걷기, 한숨, 들킨 척. 화면과 상관없는 계산만 한다.
import { clamp } from '../util.js';

export const hands = (x, y, z) => ({ lx: x, ly: y, lz: z, rx: x, ry: y, rz: z });
export const STAND = { y: 0.4, lean: 0, roll: 0, shrug: 0, look: 0, nod: 0, turn: 0, grip: 0, gx: 0.15, gy: 0.5, wide: 0.09, ahead: 0, cross: 0, ...hands(0.05, -0.3, 0.03) }; // prettier-ignore
const INHALE = { ...STAND, y: 0.41, lean: -0.22, shrug: 0.12, nod: -0.45, ...hands(0.1, -0.28, -0.08) },
  SLUMP = { ...STAND, y: 0.385, lean: 0.5, shrug: -0.07, nod: 0.95, ahead: 0.03, ...hands(-0.01, -0.325, 0.07) };

export const tremble = (t, size, fast = 1) => Math.sin(t * 83 * fast) * size + Math.sin(t * 131 * fast) * size * 0.5;

// 몸을 옮긴다. axis는 'x'나 'z'. 남은 거리를 돌려준다
export function glide(body, axis, want, dt, fast = 9, most = 3.2) {
  const v = `v${axis}`,
    far = want - body[axis];
  body[v] += (clamp(far * fast, -most, most) - body[v]) * Math.min(1, dt * 22);
  return Math.abs(far);
}

// 한숨. 어깨가 올라갔다가 툭 떨어지고 팔이 덜렁거린다. 끝나면 true
export function sigh(body, t, turn = -0.45) {
  if (t < 0.12) return false; // 정말 갔나, 한 박자 굳어 있다
  if (t < 0.72) body.set({ ...INHALE, turn });
  else if (t < 2.3) {
    const swing = Math.sin((t - 0.72) * 6) * 0.07 * Math.exp(-(t - 0.72) * 1.4),
      z = SLUMP.lz + swing;
    body.set({ ...SLUMP, turn, lz: z, rz: z });
  } else return true;
  return false;
}

/* ---------- 들킴 ---------- */
export const FROZEN = 2; // 처음 뒤집었을 때 얼어붙어 있는 시간(초)
const BUSY = 2.8; // 그 뒤에 일하는 척하는 시간

// 들킨 일꾼. first면 길게 얼어붙는다. order는 몇 번째 일꾼인가, eye는 보는 사람이 있는 쪽. 끝나면 true
export function caught(body, t, dt, { first, order, eye, home, room = 0.45 }) {
  const frozen = first ? FROZEN : 0.6,
    start = frozen + order * 0.07,
    end = start + (first ? BUSY : 1.3);
  body.hold = null;
  if (t < start) {
    // 손발은 하던 그대로 굳고, 헬멧만 이쪽으로 돈다
    if (t <= dt) body.set({ ...body.now, grip: 0, shrug: 0.09 });
    body.vx = body.vz = 0;
    body.set({ look: eye - body.to.turn, nod: -0.1 });
    // 못 참고 한 명이 움찔한다. 그것을 보고 모두 움직인다
    if (first && order === 0 && t > frozen - 0.32) body.set({ shrug: 0.15, lean: body.now.lean * 0.5 - 0.1 });
    return false;
  }
  if (t - dt < start) {
    body.vh = 1.3;
    body.stride = 0.09;
  }
  // 허둥지둥. 가끔 어깨 너머로 이쪽을 살핀다
  const s = t - start,
    peek = s % 1.05 > 0.72,
    a = s * 24;
  if (order % 3 === 0) {
    // 멀쩡한 벽을 닦는다
    body.set({ ...STAND, y: 0.36, lean: 0.25, turn: Math.PI, shrug: 0.05, wide: 0.13, lx: 0.1 + Math.sin(a) * 0.12, ly: 0.12 + Math.cos(a) * 0.12, lz: 0.26, rx: 0.1 - Math.sin(a) * 0.12, ry: 0.12 - Math.cos(a) * 0.12, rz: 0.26 }); // prettier-ignore
    glide(body, 'x', home.x + Math.sin(s * 3) * room * 0.5, dt, 9, 1.6);
    glide(body, 'z', home.z, dt);
  } else if (order % 3 === 1) {
    // 괜히 뛰어다닌다. 팔만 힘차다
    const way = Math.sin(s * 4.2) > 0 ? 1 : -1;
    body.stride = 0.08;
    body.set({ ...STAND, y: 0.37, lean: 0.3, turn: (way * Math.PI) / 2, shrug: 0.06, lx: 0.06, ly: -0.12, lz: Math.sin(a * 0.8) * 0.24, rx: 0.06, ry: -0.12, rz: -Math.sin(a * 0.8) * 0.24 }); // prettier-ignore
    glide(body, 'x', home.x + way * room, dt, 12, 2.4);
    glide(body, 'z', home.z + 0.35, dt);
  } else {
    // 아무것도 없는 데를 두드린다
    const beat = Math.max(0, Math.sin(a * 0.6));
    body.set({ ...STAND, y: 0.33 - beat * 0.04, lean: 0.35 + beat * 0.3, turn: Math.PI - 0.7, shrug: 0.05, nod: 0.4, wide: 0.15, ...hands(0, 0.24 - beat * 0.4, 0.22) }); // prettier-ignore
    glide(body, 'x', home.x, dt);
    glide(body, 'z', home.z + 0.1, dt);
  }
  if (peek) body.set({ look: eye - body.to.turn, nod: 0 });
  return t > end;
}
