// 어느 부품의 일꾼이든 함께 쓰는 몸짓: 떨기, 걷기, 한숨, 들킨 척. 화면과 상관없는 계산만 한다.
import { clamp } from '../util.js';
import { BYE, leave, LEISURE, pant, strike } from './leisure.js';
import { hands, STAND } from './stand.js';
export { hands, STAND };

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
// 처음 뒤집혔을 때의 차례(초). 0은 종이가 옆으로 선 순간이고, 0.5초쯤 뒤에 다 돌아온다.
//   딴짓 → 한 명이 알아채고 줄줄이 굳는다 → 정적 → 한 명이 움찔하자 모두 일하는 척 → 갔나 살핀다 → 한숨
const NOTICE = [0.62, 0.34, 0, 0.42, 0.5]; // 알아채는 차례. 활자로 저글링하던 이가 먼저, 졸던 이가 마지막
export const SEEN = 1.25, // 첫 일꾼이 알아챈다
  STILL = SEEN + 0.7, // 다섯 명이 모두 굳었다
  RUSH = STILL + 2, // 허둥지둥 일하는 척한다
  PEEK = RUSH + 2.7, // 멈추고 슬쩍 돌아본다
  OVER = PEEK + 0.75;

// order는 몇 번째 일꾼인가, eye는 보는 사람이 있는 쪽. slack(t)은 딴짓, work(s)는 일하는 척. 끝나면 true
// scene.lazy는 아무도 안 볼 때의 딴짓. seen이 적힐 때까지 계속된다. toys[i]는 함께 쓰는 딴짓의 이름(없으면 slack)
// scene.strike는 파업, scene.pant는 헉헉대기, scene.home은 퇴근(walk는 걸어갈 쪽)
export const STRIKE = 4.2;
export function caught(body, scene, dt, { order, slack, work }) {
  const { t, first, eye, lazy, seen = Infinity, toys } = scene,
    late = lazy ? seen + (order % 5) * 0.12 : 0,
    notice = first ? SEEN + NOTICE[order % 5] : late,
    rush = first ? RUSH + (order % 12) * 0.06 : lazy ? late + 0.95 : 0.6 + (order % 12) * 0.06,
    peek = first ? PEEK : rush + 1.2,
    over = first ? OVER : peek;
  // 물건을 놓고 딴 일을 한다. 있던 자리에서 멈춘다
  const act = (pose, toy) => {
    body.hold = null;
    body.set(pose);
    body.wants = toy ?? null;
    body.time = t + order * 0.7;
    body.vx *= Math.exp(-8 * dt);
    body.vz *= Math.exp(-8 * dt);
  };
  if (scene.strike) {
    if (t < STRIKE) act(strike(t + order, body), 'fist');
    return t > STRIKE;
  }
  if (scene.pant) {
    if (t < 2.6) act(pant(t));
    return t > 2.6;
  }
  if (scene.home) {
    const going = t > BYE + (order % 7) * 0.22;
    act(leave(going ? BYE + 1 : Math.min(t, BYE - 0.01), body, scene.walk), going && scene.walk ? 'bag' : null);
    if (going && scene.walk) {
      body.stride = 0.15;
      body.vx = scene.walk * (0.85 + (order % 3) * 0.1);
      body.vz = (1.25 - body.z) * 2;
    }
    return false;
  }
  const toy = toys?.[order - scene.order];
  const stare = () => body.set({ look: eye - body.to.turn, nod: -0.1 });
  if (t < notice) {
    if (toy) act({ ...LEISURE[toy](t + order * 0.7, body), turn: eye * 0.6 + ((order % 3) - 1) * 0.3 }, toy);
    else slack(t);
    return false;
  }
  if (t < rush) {
    // 들켰는데 냄비는 아직 손에 있다
    if (toy) body.wants = toy;
    if (t - dt < notice) {
      // 손발은 하던 그대로 굳고, 헬멧만 홱 돈다
      body.set({ ...body.now });
      for (const name in body.speed) body.speed[name] = 0;
      body.vx = body.vz = 0;
      stare();
      body.set({ shrug: Math.max(0.1, body.now.shrug) });
    }
    // 못 참고 한 명이 움찔한다. 그것을 보고 모두 움직인다
    if (first && order === 0 && t > RUSH - 0.3) body.set({ shrug: 0.17, y: 0.33 });
    return false;
  }
  if (t < peek) {
    if (t - dt < rush) {
      body.vh = 1.3;
      body.stride = 0.09;
    }
    const s = t - rush;
    work(s);
    if ((s + order * 0.23) % 1.1 > 0.82) stare(); // 가끔 어깨 너머로 이쪽을 살핀다
    return false;
  }
  // 갔나?
  if (t - dt < peek) {
    body.set({ ...body.now, shrug: 0.08 });
    body.vx = body.vz = 0;
    stare();
  }
  return t > over;
}
