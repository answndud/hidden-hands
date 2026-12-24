// 여러 사람이 나오는 장면이 함께 쓰는 것: 사람 만들기, 손을 방의 자리에 두기, 걷기. 화면과 상관없는 계산만 한다.
import { createBody } from '../worker/body.js';
import { glide } from '../worker/moves.js';
import { BUILD } from './hero.js';

export function make(pose, x, z, up = 0) {
  const body = createBody(pose, BUILD);
  Object.assign(body, { x, z, up, tip: 0 });
  body.plant();
  return { body, state: '', t: 0, hands: [{ k: 0 }, { k: 0 }] };
}
// 손을 방의 정해진 자리에 둔다. k는 그 자리에 붙은 정도
export function put(who, i, x, y, z, dt, open = false) {
  const h = who.hands[i];
  if (h.k < 0.05) Object.assign(h, { x, y, z });
  const f = h.k > 0.9 ? 1 : Math.min(1, dt * 26);
  h.x += (x - h.x) * f;
  h.y += (y - h.y) * f;
  h.z += (z - h.z) * f;
  h.k = Math.min(1, h.k + dt * 9);
  h.open = open;
  h.palm = 0; // 손바닥으로 받치려면 부른 쪽에서 적는다
  h.used = true;
}
export function go(who, x, z, dt, most = 1.6) {
  const far = Math.hypot(who.body.x - x, who.body.z - z);
  glide(who.body, 'x', x, dt, 7, most);
  glide(who.body, 'z', z, dt, 7, most);
  return far;
}
// 제자리에 선다. 놀라 얼어붙을 때 걷던 빠르기가 남으면 미끄러진다
export const freeze = ({ body }) => (body.vx = body.vz = 0);
export const toward = (who, x, z) => Math.atan2(x - who.body.x, z - who.body.z);
// 한 걸음의 앞뒤. 손을 새로 적지 않으면 놓은 것으로 친다
export function begin(who, dt) {
  who.t += dt;
  for (const h of who.hands) h.used = false;
}
export function settle(who, dt) {
  const { body } = who;
  for (const h of who.hands) if (!h.used) h.k = Math.max(0, h.k - dt * 8);
  body.hands = who.hands.map(h => (h.k > 0.02 ? h : null));
  const spin = body.to.turn - body.now.turn;
  if (Math.abs(spin) > Math.PI) body.now.turn += Math.sign(spin) * Math.PI * 2;
}
