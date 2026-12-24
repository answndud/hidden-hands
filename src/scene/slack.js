// 다른 탭에 갔다 오면: 아무도 안 보는 줄 알고 퍼져 쉬다가 들킨다. 화면과 상관없는 계산만 한다.
// 하던 연기는 그대로 멈춰 두고 몸에만 덮는다. 끝나면 하던 자세로 돌려놓으므로 장면의 일은 하나도 바뀌지 않는다.
import { POSES } from './hero.js';

const SEEN = 1.15, // 한 명이 알아챈다
  RUSH = 2.25; // 못 견디고 모두 벌떡 일어난다
export const OVER = 2.8;
const at = (x, y, z) => ({ lx: x, ly: y, lz: z, rx: x, ry: y, rz: z }),
  sit = { ...POSES.sit, turn: 0, look: 0 },
  // 저마다 쉬는 모습. t는 흐른 시간
  WAYS = {
    doze: t => ({ ...sit, lean: 0.12, nod: 0.62 + Math.sin(t * 2) * 0.1, roll: 0.12, shrug: -0.02, ...at(0, -0.15, 0.13) }),
    // 큰대자로 누워 팔베개를 했다
    lie: t => ({
      ...sit,
      y: 0.115,
      lean: -1.32,
      nod: -1.05,
      ahead: 0.21,
      wide: 0.12,
      shrug: Math.sin(t * 2.4) * 0.008,
      ...at(0.05, 0.05, -0.15),
    }),
    // 다리를 뻗고 기지개를 켠다
    stretch: t => ({
      ...sit,
      lean: -0.24,
      nod: -0.5,
      wide: 0.12,
      ahead: 0.2,
      shrug: 0.03,
      roll: Math.sin(t * 2.2) * 0.07,
      ...at(0.09, 0.2, 0.0),
    }),
    // 턱을 괴고 멍하니 있다
    chin: t => ({ ...sit, lean: 0.34, nod: 0.05, roll: -0.08 + Math.sin(t) * 0.02, ...at(-0.05, 0.02, 0.15) }),
  };

export function createSlack() {
  const slack = { busy: false, t: 0, sounds: [] };
  let list = [];
  // cast는 지금 방의 사람들. 무언가를 붙들고 있거나 떠 있는 사람은 놓을 수 없으므로 그대로 일한다
  slack.start = cast => {
    slack.cancel();
    list = cast
      .filter(
        ({ body, state, hands }) =>
          !['gone', 'come', 'rope', 'under'].includes(state) && !body.hop && body.to.grip < 0.5 && !hands?.some(h => h.k > 0.1),
      )
      .map((who, i) => {
        const { body } = who,
          nap = Math.abs(body.x) < 0.3 && body.z < 0.7 && who.nap, // 제자리에서 조는 모습이 따로 있는 사람
          way = body.z > 1.05 && !body.up ? ['lie', 'stretch'][i % 2] : ['doze', 'chin', 'stretch'][i % 3],
          turn = body.up || body.z < 0.6 ? 0 : (i % 2 ? -1 : 1) * (way === 'lie' ? 1.15 : 0.35); // 누운 사람은 옆모습이 보인다
        return {
          body,
          way: nap?.pose ?? WAYS[way],
          turn,
          i,
          seat: nap?.z ?? body.z,
          was: { z: body.z, now: { ...body.now }, to: { ...body.to }, hands: body.hands },
        };
      });
    if (!list.length) return false;
    Object.assign(slack, { busy: true, t: 0 });
    for (const p of list) {
      Object.assign(p.body.now, p.way(p.i), { turn: p.turn });
      for (const k in p.body.speed) p.body.speed[k] = 0;
      p.body.vx = p.body.vz = 0;
      p.body.hands = null;
      p.body.z = p.seat;
      p.body.plant();
    }
    return true;
  };
  // 금방 돌아왔다. 없던 일로 한다
  slack.cancel = () => {
    if (!slack.busy) return;
    slack.busy = false;
    for (const { body, was } of list) {
      Object.assign(body.now, was.now);
      Object.assign(body.to, was.to);
      body.hands = was.hands;
      body.z = was.z;
      body.plant();
    }
    list = [];
  };
  // 만지면 곧바로 일어난다
  slack.hurry = () => {
    if (slack.busy) slack.t = Math.max(slack.t, RUSH - 0.05);
  };
  slack.step = dt => {
    if (!slack.busy) return;
    const old = slack.t,
      t = (slack.t += dt);
    for (const { body, way, turn, i, was } of list) {
      const seen = SEEN + i * 0.2,
        rush = RUSH + i * 0.07;
      if (t < seen) body.set({ ...way(t + i), turn });
      else if (t < rush) {
        // 몸은 쉬던 그대로 굳고 헬멧만 홱 돈다
        if (old < seen) (body.set({ ...body.now }), i || slack.sounds.push({ kind: 'gasp', x: body.x }));
        body.set({ look: -turn, nod: way === WAYS.lie ? -0.75 : -0.1, shrug: 0.04 });
      } else {
        if (old < rush) {
          body.vh = 1.0;
          body.stride = 0.09;
          slack.sounds.push({ kind: 'cloth', x: body.x });
        }
        body.set({ ...was.to, look: 0, nod: -0.05, shrug: 0.03 });
      }
      if (t >= rush) body.z += (was.z - body.z) * Math.min(1, dt * 14);
      body.vx = body.vz = 0;
      const spin = body.to.turn - body.now.turn;
      if (Math.abs(spin) > Math.PI) body.now.turn += Math.sign(spin) * Math.PI * 2;
      body.step(dt);
    }
    if (t < OVER) return;
    for (const { body, was } of list) (body.set(was.to), (body.hands = was.hands), (body.z = was.z));
    list = [];
    slack.busy = false;
  };
  return slack;
}
