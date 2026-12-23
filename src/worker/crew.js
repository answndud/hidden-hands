// 어느 부품에나 붙는 일꾼의 하루: 쉼 → 긴장 → (부품마다 다른 일) → 한숨, 그리고 들켰을 때.
// 부품은 다른 것만 적는다. 화면과 상관없는 계산만 한다.
import { createBody } from './body.js';
import { caught, glide, sigh, STAND, tremble } from './moves.js';

// specs는 일꾼마다 하나:
//   home   { x, z, up } 서는 자리. up은 딛고 선 높이
//   idle   쉬는 자세. 값이거나 (일꾼, 시간, dt) => 자세
//   tense  커서가 가까울 때의 자세. 없으면 움츠린다
//   exhale 한숨 대신 할 몸짓. 물건을 놓을 수 없을 때 쓴다. 끝나면 true
//   slack  들키기 전의 딴짓 (일꾼, 시간, dt), work는 일하는 척. 둘 다 자세를 돌려준다
// play는 부품만의 일 { 이름(일꾼, 시간, dt) }, on은 부품만의 사건, tick은 일꾼보다 먼저 도는 계산.
// 같은 쪽을 가리키는 각도 가운데 to에 가장 가까운 것. 한 바퀴 돌지 않게 한다
const nearest = (a, to) => a + Math.round((to - a) / (Math.PI * 2)) * Math.PI * 2;

export function createCrew(specs, { play = {}, on, tick } = {}) {
  const workers = specs.map((spec, i) => ({ i, spec, home: spec.home, state: 'rest', t: 0, body: createBody({ ...STAND }) }));
  const act = { workers, sounds: [], state: 'rest', near: false, held: false, scene: null, clock: 0 };

  act.go = (worker, state) => {
    worker.stuck = false;
    worker.state = state;
    worker.t = 0;
    worker.body.stride = 0.13;
    if (worker.i) return;
    act.state = state;
    if (state === 'sigh') act.sounds.push('sigh');
    if (state === 'tense') act.sounds.push('oop');
  };
  // 자리로 간다. 남은 거리를 돌려준다
  act.walk = ({ body }, { x, z }, dt, fast = 9, most = 3) => {
    body.walks = true;
    return Math.hypot(glide(body, 'x', x + body.lend.x, dt, fast, most), glide(body, 'z', Math.max(0.3, z + body.lend.z), dt, fast, most));
  };
  act.pose = (worker, p, t = 0, dt = 0) => worker.body.set({ ...STAND, ...(typeof p === 'function' ? p(worker, t, dt) : p) });

  for (const { body, home } of workers) {
    Object.assign(body, { x: home.x, z: home.z, up: home.up ?? 0 });
    body.plant();
  }
  let settled = false; // 처음에는 쉬는 자세로 바로 선다

  const usual = {
    rest(worker, t, dt) {
      const breath = Math.sin(act.clock * 2.1 + worker.i * 1.8);
      act.pose(worker, worker.spec.idle, act.clock, dt);
      const { shrug, nod } = worker.body.to;
      worker.body.set({ shrug: shrug + breath * 0.012, nod: nod + breath * 0.05 });
      act.walk(worker, worker.home, dt, 6, 1.6);
    },
    tense(worker, t, dt) {
      const { body, spec, i } = worker,
        late = 0.08 + i * 0.07;
      worker.stuck = t < late;
      if (t < late) return body.set({ look: Math.PI - body.to.turn, shrug: 0.1 });
      if (t - dt < late) body.vh = 1.05;
      act.pose(worker, spec.tense ?? spec.idle, act.clock, dt);
      if (!spec.tense) body.set({ y: 0.31, shrug: 0.13 });
      body.set({ shrug: body.to.shrug + tremble(act.clock + i, 0.012) });
      act.walk(worker, worker.home, dt);
      if (!act.near && t > 0.45) act.go(worker, 'sigh');
    },
    sigh(worker, t, dt) {
      const { spec, body, i } = worker,
        exhale = spec.exhale ?? ((w, s) => sigh(w.body, s, spec.turn));
      if (act.near) return act.go(worker, 'tense');
      act.walk(worker, worker.home, dt, 6, 1.2);
      body.vx *= Math.exp(-8 * dt);
      body.vz *= Math.exp(-8 * dt);
      if (exhale(worker, t - i * 0.16, dt)) act.go(worker, 'rest');
    },
  };

  act.on = (name, value) => {
    if (name === 'near') {
      act.near = true;
      for (const w of workers) if (!act.scene && ['rest', 'sigh'].includes(w.state)) act.go(w, 'tense');
    } else if (name === 'leave') act.near = false;
    else if (name === 'release') act.held = false;
    else if (name === 'press') {
      act.held = true;
      act.scene = null;
      act.sounds.push('oop');
      for (const { body } of workers) ((body.vh = 1.2), (body.speed.nod -= 5));
    }
    on?.(name, value, act);
  };
  // 부품의 일을 시작한다. 들킨 장면보다 먼저다
  act.busy = (state, who = workers) => {
    act.scene = null;
    for (const w of [who].flat()) act.go(w, state);
  };
  act.done = worker => act.go(worker, act.near ? 'tense' : 'sigh');
  act.caught = scene => {
    act.scene = { t: 0, ...scene };
  };
  act.step = dt => {
    if (!settled) {
      settled = true;
      for (const w of workers) (act.pose(w, w.spec.idle), Object.assign(w.body.now, w.body.to), w.body.plant());
    }
    act.clock += dt;
    if (act.scene) act.scene.t += dt;
    tick?.(act, dt);
    for (const worker of workers) {
      const { body, spec, i } = worker;
      worker.t += dt;
      const { scene } = act;
      if (!scene) {
        const kept = body.hold;
        body.hold = null;
        const own = play[worker.state];
        (own ?? usual[worker.state])(worker, worker.t, dt);
        // 돌아갈 때는 가는 쪽을 보고 걷는다. 게걸음을 치지 않는다
        if (!own && Math.hypot(body.vx, body.vz) > 0.45) body.set({ turn: nearest(Math.atan2(body.vx, body.vz), body.to.turn) });
        // 놀라 굳은 동안과 손을 떼는 동안에는 쥐고 있던 자리를 놓치지 않는다
        if (!body.hold && kept && (worker.stuck || (!body.to.grip && body.now.grip > 0.03))) body.hold = kept;
      } else {
        const over = caught(body, scene, dt, {
          order: scene.order + i,
          slack: t => {
            body.hold = null;
            act.pose(worker, spec.slack ?? spec.idle, t, dt);
            act.walk(worker, worker.home, dt, 6, 1.6);
          },
          work: s => {
            body.hold = null;
            act.pose(worker, spec.work ?? spec.tense ?? spec.idle, s, dt);
            if (!spec.roams) act.walk(worker, worker.home, dt);
          },
        });
        if (over && i === workers.length - 1) {
          act.scene = null;
          for (const w of workers) act.go(w, act.near ? 'tense' : scene.first ? 'sigh' : 'rest');
        }
      }
      if (!body.walks) body.vz *= Math.exp(-8 * dt); // 걷다가 다른 일을 시작하면 벽 쪽으로 계속 미끄러지지 않는다
      body.step(dt);
    }
  };
  return act;
}
