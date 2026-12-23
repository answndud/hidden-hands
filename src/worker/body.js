// 일꾼의 몸. 화면과 상관없는 계산만 한다. 1은 일꾼의 키, 각도는 라디안.
// 연기가 바라는 자세를 to에 적으면, 마디마다 다른 빠르기의 용수철로 따라간다.
// 헬멧이 먼저 돌고, 몸이 따라오고, 팔이 마지막에 출렁인다.
import { clamp, ease } from '../util.js';

// 자세의 값: [따라가는 빠르기, 덜 출렁이는 정도]
export const CHANNELS = {
  y: [19, 0.6], // 엉덩이의 높이
  lean: [15, 0.55], // 윗몸의 기울기. +는 앞으로
  roll: [15, 0.55], // 옆으로 기울기
  shrug: [24, 0.5], // 어깨의 높이
  look: [32, 0.75], // 헬멧이 도는 각도. 몸이 보는 쪽이 0
  nod: [17, 0.5], // 헬멧을 숙인 각도. +는 아래
  turn: [13, 0.85], // 몸이 보는 쪽. 0은 벽을 등진 것
  grip: [24, 1], // 손이 물건에 붙은 정도
  gx: [18, 0.9], // 붙은 손의 자리: 가운데에서 옆으로
  gy: [18, 0.9], // 붙은 손의 자리: 바닥에서 위로
  // 붙지 않은 손의 자리. 어깨에서 잰다: 바깥쪽, 위, 앞
  lx: [14, 0.42],
  ly: [14, 0.42],
  lz: [14, 0.42],
  rx: [14, 0.42],
  ry: [14, 0.42],
  rz: [14, 0.42],
  wide: [20, 1], // 두 발을 벌린 너비의 절반
  ahead: [20, 1], // 발이 엉덩이보다 앞으로 나간 거리
  cross: [16, 1], // 발목을 꼰 정도
};

export function createBody(pose) {
  const to = { ...pose },
    now = { ...pose },
    speed = Object.fromEntries(Object.keys(CHANNELS).map(k => [k, 0]));
  // x는 옆으로, z는 벽에서 떨어진 거리, hold는 두 손이 붙은 자리(없으면 gx, gy를 쓴다), up은 딛고 선 높이, hop은 뛰어오른 높이, slip은 디딘 발이 몸과 함께 미끄러지는 정도, stride는 한 걸음의 시간
  const body = { now, to, speed, x: 0, vx: 0, z: 0, vz: 0, hold: null, up: 0, hop: 0, vh: 0, slip: 0, stride: 0.17, feet: [] };

  // 발이 있어야 할 자리. side 1은 왼발(+x)
  const home = side => {
    const crossed = side < 0 ? now.cross : 0,
      x = side * now.wide * (1 - crossed * 1.9),
      z = now.ahead + crossed * 0.05,
      c = Math.cos(now.turn),
      s = Math.sin(now.turn);
    return [body.x + x * c + z * s, body.z - x * s + z * c];
  };

  function walk(dt) {
    for (const foot of body.feet) {
      const [x, z] = home(foot.side),
        other = body.feet.find(f => f !== foot);
      if (foot.t < 1) {
        // 디딜 자리는 몸이 가는 쪽으로 조금 앞선다
        foot.t = Math.min(1, foot.t + dt / body.stride);
        const k = ease(foot.t);
        foot.x = foot.from[0] + (x + body.vx * body.stride * 0.35 - foot.from[0]) * k;
        foot.z = foot.from[1] + (z + body.vz * body.stride * 0.35 - foot.from[1]) * k;
        foot.y = Math.sin(foot.t * Math.PI) * 0.09;
        continue;
      }
      foot.y = 0;
      foot.x += body.vx * dt * body.slip;
      foot.z += body.vz * dt * body.slip;
      // 디딘 발은 미끄러지지 않는다. 한 발씩 떼되, 너무 멀어지면 다른 발이 떠 있어도 뗀다
      if (Math.hypot(x - foot.x, z - foot.z) > (other.t < 1 ? 0.3 : 0.06)) {
        foot.t = 0;
        foot.from = [foot.x, foot.z];
      }
    }
  }

  body.set = pose => Object.assign(to, pose);
  body.plant = () => {
    body.feet = [1, -1].map(side => {
      const [x, z] = home(side);
      return { side, x, z, y: 0, t: 1, from: [x, z] };
    });
  };
  body.step = dt => {
    for (const name in CHANNELS) {
      const [w, d] = CHANNELS[name];
      speed[name] += (w * w * (to[name] - now[name]) - 2 * d * w * speed[name]) * dt;
      now[name] += speed[name] * dt;
    }
    now.y = clamp(now.y, 0.12, 0.46);
    body.x += body.vx * dt;
    body.z += body.vz * dt;
    body.vh -= 9 * dt;
    body.hop = Math.max(0, body.hop + body.vh * dt);
    if (!body.hop) body.vh = 0;
    walk(dt);
  };
  body.plant();
  return body;
}
