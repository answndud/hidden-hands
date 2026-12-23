// 한 장의 종이. 앞면(HTML)과 뒷면(WebGL)이 같은 값으로 돈다. 화면과 상관없는 계산만 한다.
// 길이는 px, 각도는 도. 도는 축은 언제나 화면의 가운데를 지난다.
import { clamp, ease } from './util.js';

export const EYE = 2200; // 눈에서 종이까지의 거리

// k는 뒤집힌 정도(0은 앞, 1은 뒤). yaw와 pitch는 뒷면을 비스듬히 보는 각도, scale은 뒷면을 볼 때의 크기
export function lay(k, { yaw = 28, pitch = 11, scale = 0.85, width = 1440 } = {}) {
  const e = ease(k),
    // 묵직한 판처럼 조금 지나쳤다가 제자리로 돌아온다
    past = Math.sin(Math.PI * clamp((k - 0.72) / 0.28, 0, 1)) ** 2 * 3.5;
  return {
    turn: e * (180 - yaw) + past,
    tilt: e * pitch,
    // 도는 동안에는 앞으로 나오는 모서리가 화면을 넘지 않게 더 물러난다
    pull: e * EYE * (1 / scale - 1) + Math.sin(Math.PI * k) * width * 0.35,
  };
}
export const isBack = pose => pose.turn >= 90;

// CSS의 y는 아래로 자란다. 3D에서는 tilt의 부호를 뒤집는다(back.js)
export const css = ({ turn, tilt, pull }) => `perspective(${EYE}px) translateZ(${-pull}px) rotateX(${-tilt}deg) rotateY(${turn}deg)`;
