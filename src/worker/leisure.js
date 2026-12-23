// 딴짓, 파업, 퇴근의 몸짓. 어느 부품의 일꾼이든 함께 쓴다. 화면과 상관없는 계산만 한다.
// 소품은 toys.js가 이름을 보고 손에 쥐여 준다.
import { hands, STAND } from './stand.js';

const SIT = { ...STAND, y: 0.15, wide: 0.1, ahead: 0.22, lean: 0.12 };
// 끄덕끄덕 졸다가 홱 고개를 든다
const doze = t => (t % 2.6 < 2.2 ? 0.45 + (t % 2.6) * 0.24 : -0.1);

// 이름 → (흐른 시간, 몸) => 자세. body.kick은 들어 올린 발의 높이 [왼발, 오른발]
export const LEISURE = {
  // 바닥에 앉아 양은냄비 라면을 먹는다
  ramen(t) {
    const up = Math.max(0, Math.sin(t * 3.2));
    return { ...SIT, nod: 0.5 - up * 0.45, lx: -0.05, ly: -0.09, lz: 0.2, rx: -0.07, ry: -0.06 + up * 0.13, rz: 0.2 };
  },
  nap: t => ({ ...SIT, lean: 0.3, nod: doze(t), roll: Math.sin(t * 0.9) * 0.1, shrug: -0.03, ...hands(-0.04, -0.2, 0.16) }),
  // 화투. 한 장 높이 들었다가 바닥에 내리친다
  cards(t) {
    const p = t % 1.9,
      slap = p > 1.25;
    return {
      ...SIT,
      wide: 0.14,
      ahead: 0.15,
      lean: slap ? 0.5 : 0.1,
      nod: slap ? 0.5 : 0.3,
      lx: -0.02,
      ly: -0.06,
      lz: 0.19,
      ...(slap ? { rx: 0.02, ry: -0.17, rz: 0.25 } : { rx: 0.1, ry: p > 0.7 ? 0.27 : -0.04, rz: p > 0.7 ? 0.04 : 0.18 }),
    };
  },
  // 야간 근무자. 라디오 옆에 앉아 고개로 박자를 맞춘다
  radio: t => ({ ...SIT, lean: -0.12, ahead: 0.26, nod: Math.abs(Math.sin(t * 3.7)) * 0.32 - 0.1, roll: Math.sin(t * 1.85) * 0.08, look: 0.35, lx: 0.02, ly: -0.17, lz: 0.16, rx: 0.02, ry: -0.17 + Math.abs(Math.sin(t * 3.7)) * 0.03, rz: 0.17 }), // prettier-ignore
  // 제기차기
  jegi(t, body) {
    const p = (t * 1.35) % 1,
      kick = Math.max(0, Math.cos(p * Math.PI * 2)) ** 2;
    body.kick = [0, kick * 0.17];
    return {
      ...STAND,
      y: 0.39,
      wide: 0.1,
      roll: kick * 0.16,
      nod: 0.45 - Math.sin(p * Math.PI) * 0.95,
      ...hands(0.2, -0.14 + kick * 0.12, 0.04),
    };
  },
};
// 파업. 주먹을 그린 팻말을 흔들며 발을 구른다
export function strike(t, body) {
  const beat = Math.abs(Math.sin(t * 7));
  body.kick = Math.sin(t * 7) > 0 ? [beat * 0.09, 0] : [0, beat * 0.09];
  return {
    ...STAND,
    y: 0.38,
    wide: 0.12,
    shrug: 0.05,
    nod: -0.15,
    lx: 0.16,
    ly: -0.14,
    lz: -0.02,
    rx: 0.08,
    ry: 0.2 + beat * 0.08,
    rz: 0.1,
  };
}
// 무릎을 짚고 헉헉댄다
export function pant(t) {
  const breath = Math.sin(t * 11);
  return {
    ...STAND,
    y: 0.35 + breath * 0.008,
    lean: 0.8 + breath * 0.05,
    nod: 0.35 - breath * 0.14,
    wide: 0.13,
    shrug: 0.03 + breath * 0.045,
    ...hands(0.03, -0.2, 0.12),
  };
}
// 퇴근. 손을 흔들고, 가방을 들고 돌아선다. walk는 걸어갈 쪽(1, -1). 0이면 자리에서 손만 흔든다
export const BYE = 2.4;
export function leave(t, body, walk) {
  if (t < BYE || !walk) {
    const wave = Math.sin(t * 9) * 0.1;
    return { ...STAND, y: 0.4, nod: -0.05, roll: wave * 0.4, rx: 0.14 + wave, ry: 0.27, rz: 0.03 };
  }
  return { ...STAND, y: 0.385, turn: (walk * Math.PI) / 2, lean: 0.1, nod: 0.1 };
}

/* ---------- 누가 무엇을 하나 ---------- */
// null은 그 부품만의 딴짓. 같은 것을 여럿이 하지 않게 고루 섞는다
const DAY = ['ramen', null, 'jegi', 'nap', null, 'cards'],
  LUNCH = ['ramen', 'ramen', 'ramen', 'nap', 'ramen', 'cards'],
  NIGHT = ['nap', 'nap', 'nap', 'cards', 'nap', null];
export const pick = (hours, n) => ({ day: DAY, lunch: LUNCH, night: NIGHT })[hours][n % 6];
