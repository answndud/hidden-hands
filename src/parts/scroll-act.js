// 스크롤 뒤의 두 일꾼. 큰 바퀴를 돌려 종이를 감는다. 화면과 상관없는 계산만 한다. 1은 일꾼의 키.
// 너무 빨리 내리면 둘째(1)가 손잡이를 놓치지 못하고 바퀴에 매달려 돈다.
import { createBody } from '../worker/body.js';
import { caught, glide, hands, sigh, STAND, tremble } from '../worker/moves.js';
import { clamp } from '../util.js';

export const HUB = 0.62, // 바퀴의 가운데 높이
  RIM = 0.48, // 손잡이까지의 거리
  FACE = 0.34; // 벽에서 바퀴까지
const FAST = 15, // 바퀴가 이보다 빨리 돌면(라디안/초) 매달린다
  SPOKE = Math.PI / 4; // 손잡이 사이의 각도
const HOME = [
  { x: -0.8, z: FACE + 0.12 },
  { x: 0.8, z: FACE + 0.12 },
];
const facing = i => (i ? -Math.PI / 2 : Math.PI / 2);
const IDLE = { ...STAND, y: 0.38, lean: 0.22, nod: 0.4, shrug: -0.02, grip: 1 },
  BRACE = { ...STAND, y: 0.32, lean: -0.12, shrug: 0.1, wide: 0.12, ahead: 0.1, grip: 1 },
  HAUL = { ...STAND, y: 0.33, lean: 0.1, shrug: 0.04, wide: 0.12, grip: 1 },
  CLING = { ...STAND, y: 0.42, lean: 0.35, shrug: 0.12, nod: -0.5, wide: 0.05, ahead: -0.2, grip: 1 },
  DIZZY = { ...STAND, y: 0.35, wide: 0.16, ...hands(0.22, -0.1, 0.05) };

export function createAct() {
  const workers = HOME.map((home, i) => {
    const body = createBody({ ...IDLE, turn: facing(i) });
    Object.assign(body, home);
    body.plant();
    return { body, home, t: 0, state: 'rest' };
  });
  // angle은 바퀴의 각도, ride는 둘째가 바퀴에 매달려 돈 각도, jolt는 앞면이 덜컥하는 거리(px)
  const act = { workers, angle: 0, speed: 0, ride: 0, tug: 0, jolt: 0, sounds: [], state: 'rest', scene: null };
  let want = 0, // 앞면의 스크롤이 가리키는 각도
    quiet = 9, // 스크롤이 멈춘 뒤 지난 시간
    peak = 0, // 이번에 가장 빨랐던 빠르기
    shake = 0,
    clock = 0,
    creak = 0;

  const enter = (worker, state) => {
    worker.state = state;
    worker.t = 0;
    worker.body.stride = 0.12;
    if (worker === workers[1] || state !== 'ride') act.state = workers.some(w => w.state === 'ride') ? 'ride' : state;
  };
  // 손이 잡을 손잡이. 지나가면 다음 것으로 옮겨 잡는다
  const grab = (i, lag) => {
    const side = i ? 1 : -1,
      a = (act.angle + act.tug) * side - lag + SPOKE / 2,
      up = a - Math.floor(a / SPOKE) * SPOKE - SPOKE / 2 + lag; // 바퀴 옆에서 위로 올라간 각도
    return [side * Math.cos(up) * RIM, HUB + Math.sin(up) * RIM, FACE + 0.1];
  };

  const play = {
    rest(worker, i, dt) {
      const breath = Math.sin(clock * 2.2 + i * 1.7);
      worker.body.set({ ...IDLE, turn: facing(i), shrug: IDLE.shrug + breath * 0.012, nod: IDLE.nod + breath * 0.06 });
    },
    brace(worker, i) {
      worker.body.set({ ...BRACE, turn: facing(i), shrug: BRACE.shrug + tremble(clock + i, 0.012) });
      if (quiet > 0.35 && worker.t > 0.3) enter(worker, 'sigh');
    },
    haul(worker, i) {
      const { body } = worker,
        hard = clamp(Math.abs(act.speed) / FAST, 0, 1),
        beat = Math.sin(act.angle * 8 + i * Math.PI);
      body.set({ ...HAUL, turn: facing(i), y: 0.34 + beat * 0.05, lean: 0.12 - Math.sign(act.speed) * beat * (0.2 + hard * 0.3), nod: beat * 0.3, shrug: 0.03 + hard * 0.07 }); // prettier-ignore
      if (i && Math.abs(act.speed) > FAST) {
        act.sounds.push('oop');
        act.ride = 0;
        return enter(worker, 'ride');
      }
      if (quiet > 0.18) enter(worker, 'brace');
    },
    ride(worker, i, dt) {
      const { body } = worker;
      body.set({ ...CLING, turn: facing(1), ahead: -0.2 + Math.sin(clock * 30) * 0.08 });
      act.ride += act.speed * dt;
      // 바퀴가 느려지면 똑바로 설 수 있는 자리까지 마저 돌고 내린다
      if (Math.abs(act.speed) < 7) {
        const turns = Math.round(act.ride / (Math.PI * 2)) * Math.PI * 2;
        act.ride += (turns - act.ride) * Math.min(1, dt * 11);
        if (Math.abs(turns - act.ride) < 0.06) {
          act.ride = 0;
          body.plant();
          act.sounds.push('thud');
          enter(worker, 'dizzy');
        }
      }
    },
    dizzy(worker, i, dt) {
      // 어질어질. 헬멧이 빙빙 돌고 옆으로 비틀거린다
      const { body, t } = worker,
        fade = clamp(2.3 - t, 0, 1),
        a = t * 7;
      body.set({ ...DIZZY, turn: -0.4, look: Math.sin(a) * 0.7 * fade, nod: 0.15 + Math.cos(a) * 0.35 * fade, roll: Math.sin(a * 0.7) * 0.32 * fade, lean: Math.cos(a * 0.7) * 0.2 * fade }); // prettier-ignore
      glide(body, 'x', worker.home.x + 0.18 + Math.sin(t * 4) * 0.16 * fade, dt, 8, 1.6);
      if (t > 2.4) enter(worker, quiet > 0.3 ? 'rest' : 'haul');
    },
    sigh(worker, i) {
      if (sigh(worker.body, worker.t - i * 0.2, i ? -0.9 : 0.5)) enter(worker, 'rest');
    },
  };

  act.on = (name, value) => {
    if (name !== 'scroll') return;
    // value는 종이가 움직인 거리를 바퀴의 각도로 바꾼 것
    want = value;
    if (quiet > 0.3) peak = 0;
    quiet = 0;
    act.scene = null;
    for (const worker of workers) if (!['haul', 'ride', 'dizzy'].includes(worker.state)) enter(worker, 'haul');
  };
  act.jump = value => {
    want = act.angle = value;
  };
  act.caught = scene => {
    act.scene = { t: 0, ...scene };
    act.ride = 0;
  };
  act.step = dt => {
    clock += dt;
    quiet += dt;
    const before = act.angle;
    act.angle += (want - act.angle) * Math.min(1, dt * 16);
    act.speed += ((act.angle - before) / dt - act.speed) * Math.min(1, dt * 30);
    peak = Math.max(peak, Math.abs(act.speed));
    creak -= dt;
    if (Math.abs(act.speed) > 1.5 && creak < 0) {
      act.sounds.push('creak');
      creak = 0.32;
    }
    // 세게 감다가 멈추면 앞면이 덜컥한다
    if (peak > 8 && quiet > 0.12 && Math.abs(act.speed) < 1.5) {
      shake = 0.5;
      peak = 0;
      act.sounds.push('thud');
    }
    shake = Math.max(0, shake - dt);
    act.jolt = shake ? Math.sin((0.5 - shake) * 38) * 9 * (shake / 0.5) ** 2 : 0;
    act.tug *= Math.exp(-dt * 9);
    if (act.scene) act.scene.t += dt;
    workers.forEach((worker, i) => {
      const { body } = worker;
      worker.t += dt;
      body.hold = null;
      if (act.scene) {
        const { scene } = act,
          over = caught(body, scene, dt, {
            order: scene.order + i,
            // 둘이 박자를 맞춰 춤춘다. 팔을 번갈아 들고 엉덩이를 흔든다
            slack: t => {
              const a = t * 7.5,
                s = Math.sin(a);
              body.set({ ...STAND, y: 0.37 + Math.abs(Math.cos(a)) * 0.04, turn: 0.35, roll: s * 0.24, look: s * 0.3, wide: 0.14, lx: 0.14, ly: 0.06 + s * 0.26, lz: 0.05, rx: 0.14, ry: 0.06 - s * 0.26, rz: 0.05 }); // prettier-ignore
              body.walks = true;
              glide(body, 'x', worker.home.x * 1.15 + s * 0.06 + body.lend.x, dt);
              glide(body, 'z', FACE + 0.4 + body.lend.z, dt);
            },
            // 서로 반대로 돌린다. 바퀴는 제자리에서 덜컹거리기만 한다
            work: s => {
              const pull = Math.sin(s * 15);
              body.set({ ...HAUL, turn: facing(i), y: 0.32 + pull * 0.04 * (i ? -1 : 1), lean: -0.18 + pull * 0.3, shrug: 0.09 });
              body.hold = [grab(i, 0.12), grab(i, -0.4)];
              body.walks = true;
              glide(body, 'x', worker.home.x + body.lend.x, dt);
              glide(body, 'z', worker.home.z + body.lend.z, dt);
              if (i) return;
              act.tug = pull * 0.16;
              if (Math.sin((s - dt) * 15) < 0 && pull >= 0) act.sounds.push('creak');
            },
          });
        if (over && i === 1) {
          act.scene = null;
          workers.forEach(w => enter(w, scene.first ? 'sigh' : 'rest'));
        }
      } else {
        play[worker.state](worker, i, dt);
        if (worker.state !== 'dizzy') {
          body.walks = true;
          glide(body, 'x', worker.home.x + body.lend.x, dt);
          glide(body, 'z', worker.home.z + body.lend.z, dt);
        }
        if (body.to.grip) body.hold = worker.state === 'ride' ? [[RIM, HUB + 0.12, FACE + 0.1], [RIM, HUB - 0.08, FACE + 0.1]] : [grab(i, 0.12), grab(i, -0.4)]; // prettier-ignore
      }
      body.step(dt);
    });
  };
  return act;
}
