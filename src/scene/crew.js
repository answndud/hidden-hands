// 두 번째 장면의 연기. 세 사람이 가게의 운영 화면을 손으로 굴린다. 화면과 상관없는 계산만 한다.
//   주인공  줄을 당겨 오늘의 막대를 올린다. 한가하면 줄을 묶어 두고 도시락을 먹다가, 절반을 남겨 가방에 넣는다
//   접수    구멍으로 떨어지는 주문서를 주워 도장을 찍고 종을 친다
//   세기    높은 발판에서 숫자 바퀴를 돌린다. 꼭 한 번은 거꾸로 돌린다
import { clamp, ease } from '../util.js';
import { createBody } from '../worker/body.js';
import { glide, hands, tremble } from '../worker/moves.js';
import { BUILD, POSES } from './hero.js';
import { BAG, BARS, BELL, CLEAT, CRANK, LOFT, ROPE, SEAT, SLOT, TABLE, TODAY, WHEELS } from './product.js';

const at = hands,
  FULL = 2.12, // 주문이 쌓일수록 막대가 다가가는 높이. 손으로는 더 올릴 수 있다
  STROKE = 0.27, // 줄을 한 번 당기는 길이
  GRIP = 0.6, // 가만히 쥐고 선 손의 높이
  REACH = 0.69, // 발을 딛고 뻗을 수 있는 손의 높이
  SPOT = { x: ROPE.x + 0.16, z: ROPE.z }, // 줄을 당기는 자리
  SIDE = -Math.PI / 2 + 0.35; // 막대를 보며 옆모습으로 선다
export const START = 1204; // 우리가 오기 전에 이미 센 주문
// 숫자 바퀴 네 개의 눈금. 앞자리는 뒷자리가 9에서 0으로 넘어갈 때만 함께 돈다. 일의 자리부터
export function dials(count) {
  const list = [];
  let turn = count;
  for (let i = 0; i < 4; i++) {
    list.push(((turn % 10) + 10) % 10);
    const low = Math.floor(turn / 10);
    turn = low + Math.max(0, (((turn % 10) + 10) % 10) - 9);
  }
  return list;
}
export const FOUND = { stare: 1.1, hide: 3.3, up: 4.1, over: 8.4 };

const P = {
  hold: { ...POSES.stand, y: 0.3, lean: -0.06, nod: -0.12, wide: 0.09, ahead: 0.02 },
  haul: { ...POSES.stand, y: 0.255, lean: -0.2, nod: -0.3, wide: 0.11, ahead: 0.09 },
  hang: { ...POSES.stand, y: 0.31, lean: 0.05, nod: -0.5, wide: 0.06 },
  eat: { ...POSES.sit, y: 0.245, lean: 0.1, nod: 0.3, look: 0, wide: 0.075, ahead: 0.15, ...at(-0.045, -0.12, 0.15) },
  crank: { ...POSES.stand, y: 0.3, lean: 0.12, nod: 0.02, wide: 0.08, turn: Math.PI / 2 },
  doze: { ...POSES.stand, y: 0.27, lean: 0.16, nod: 0.6, wide: 0.08, turn: Math.PI / 2 },
  table: { ...POSES.stand, y: 0.29, lean: 0.18, nod: 0.4, wide: 0.085, turn: Math.PI / 2 - 0.35, ...at(0.0, -0.15, 0.15) },
}; // prettier-ignore

export function createCrew() {
  const make = (pose, x, z, up = 0) => {
    const body = createBody(pose, BUILD);
    Object.assign(body, { x, z, up, tip: 0 });
    body.plant();
    return { body, state: '', t: 0, hands: [{ k: 0 }, { k: 0 }] };
  };
  const hero = make(P.eat, SEAT.x, SEAT.z, 0),
    clerk = make(P.table, TABLE.x - 0.64, TABLE.z + 0.12),
    counter = make(P.doze, CRANK.x - 0.31, LOFT.z, LOFT.y);
  hero.state = 'lunch';
  clerk.state = 'idle';
  counter.state = 'doze';

  const crew = {
    hero,
    clerk,
    counter,
    bar: TODAY.start, // 오늘 막대의 높이. 앞면의 막대도 이 값을 그대로 쓴다
    count: START, // 숫자 바퀴가 가리키는 수. 도는 동안에는 소수다
    orders: 0, // 넣은 주문
    stamped: 0,
    counted: 0,
    drawn: 0,
    tied: true, // 줄을 말뚝에 묶어 두었다
    slack: 0, // 막대를 억지로 올려 늘어진 줄
    grip: GRIP, // 손이 쥔 줄의 높이
    bell: 0, // 종이 흔들리는 정도
    slips: [], // 주문서: { x, y, z, a, state }
    lunch: { left: 4, bite: 0, held: false, lid: 0, wrap: 0, bag: 0, x: SEAT.x, y: 0.31, z: SEAT.z + 0.16 },
    near: false,
    drag: null, // 앞면에서 막대를 잡아끄는 높이
    calm: 0,
    sounds: [],
  };
  const { lunch, slips } = crew;
  let clock = 0,
    want = crew.bar,
    speed = 0,
    haul = 0, // 줄을 당긴 길이. 손이 번갈아 나가는 박자다
    fall = 0,
    met = false,
    found = -1, // 들킨 뒤 지난 시간
    goals = [], // 세는 이가 차례로 맞출 수
    rung = 0,
    knocks = 0;

  const enter = (who, state) => {
    who.state = state;
    who.t = 0;
    crew.sounds.push(state);
  };
  const breath = (rate, size, shift = 0) => Math.sin(clock * rate + shift) * size;
  // 손을 방의 정해진 자리에 둔다. k는 그 자리에 붙은 정도
  const put = (who, i, x, y, z, dt, open = false) => {
    const h = who.hands[i];
    if (h.k < 0.05) Object.assign(h, { x, y, z });
    const f = h.k > 0.9 ? 1 : Math.min(1, dt * 26);
    h.x += (x - h.x) * f;
    h.y += (y - h.y) * f;
    h.z += (z - h.z) * f;
    h.k = Math.min(1, h.k + dt * 9);
    h.open = open;
    h.used = true;
  };
  const go = (who, x, z, dt, most = 1.6) => {
    const far = Math.hypot(who.body.x - x, who.body.z - z);
    glide(who.body, 'x', x, dt, 7, most);
    glide(who.body, 'z', z, dt, 7, most);
    return far;
  };
  const toward = (who, x, z) => Math.atan2(x - who.body.x, z - who.body.z);

  /* ---------- 주인공 ---------- */
  const pulling = () => crew.drag === null && want - crew.bar > 0.015;
  const rope = (dt, y) => {
    crew.grip = y;
    put(hero, 0, ROPE.x, y + 0.075, ROPE.z + 0.012, dt);
    put(hero, 1, ROPE.x, y - 0.015, ROPE.z - 0.012, dt);
  };
  const actHero = {
    // 상자에 앉아 도시락을 먹는다. 절반이 남으면 싸서 가방에 넣고 가만히 앉아 있다
    lunch(t, dt) {
      const { body } = hero,
        seat = go(hero, SEAT.x, SEAT.z, dt, 1.1);
      if (seat > 0.12) {
        body.set({ ...POSES.stand, turn: toward(hero, SEAT.x, SEAT.z), nod: 0.1 });
        hero.t = 0;
        return;
      }
      body.set({ ...P.eat, shrug: breath(1.7, 0.006) });
      if (lunch.bag >= 1) {
        // 다 싸 둔 가방을 한 번 보고, 볕이 드는 천창을 올려다본다
        const round = t % 11;
        body.set({ ...at(-0.01, -0.13, 0.17), nod: round < 4 ? -0.42 : 0.12, look: round < 4 ? -0.35 : round < 7 ? -0.95 : 0.25 });
        if (seat < 0.03 && crew.calm > 2 && round > 4 && round < 7) body.set({ rx: 0.12, ry: -0.17, rz: 0.06 });
        return;
      }
      const beat = 2.6;
      if (lunch.left > 2) {
        const k = (t % beat) / beat;
        lunch.held = k > 0.16;
        if (k < 0.2) body.set({ nod: 0.45, ...at(-0.05, -0.12, 0.15) });
        else if (k < 0.52) body.set({ nod: 0.16, rx: -0.1, ry: 0.14, rz: 0.17 });
        else {
          body.set({ nod: 0.2 + Math.sin(t * 13) * 0.05, look: 0.12, rx: -0.07, ry: -0.02, rz: 0.17 });
          if (lunch.bite < Math.floor(t / beat) + 1) {
            lunch.bite = Math.floor(t / beat) + 1;
            crew.sounds.push('bite');
            if (lunch.bite % 2 === 0) lunch.left--;
          }
        }
        if (lunch.left === 2) enter(hero, 'pack');
      }
    },
    // 두 개가 남았다. 가만히 보다가 뚜껑을 덮고, 보자기로 싸서 가방에 넣는다
    pack(t, dt) {
      const { body } = hero;
      go(hero, SEAT.x, SEAT.z, dt, 1);
      lunch.held = false;
      body.set({ ...P.eat, nod: 0.5, shrug: breath(1.7, 0.006) });
      if (t < 2.4) return; // 하나 더 먹을까, 한참 본다
      lunch.lid = clamp((t - 2.4) / 0.6, 0, 1);
      if (t < 3.2) return body.set({ rx: -0.06, ry: -0.09, rz: 0.17 });
      lunch.wrap = clamp((t - 3.4) / 0.7, 0, 1);
      if (t < 4.6) return body.set({ ...at(-0.055 + Math.sin(t * 9) * 0.02, -0.09, 0.16) });
      const k = ease(clamp((t - 4.6) / 0.9, 0, 1));
      lunch.bag = k;
      body.set({
        nod: 0.45,
        look: -0.7 * k,
        roll: 0.16 * k,
        lean: 0.24,
        rx: -0.03 + 0.22 * k,
        ry: -0.12 - 0.08 * k,
        rz: 0.17,
        lx: -0.05 - 0.05 * k,
      });
      if (t > 6) body.set({ ry: -0.17 + Math.max(0, Math.sin(t * 12)) * 0.04 }); // 가방을 토닥인다
      if (t > 7) ((lunch.bag = 1), enter(hero, 'lunch'));
    },
    // 줄로 달려간다
    dash(t, dt) {
      lunch.held = false;
      const far = go(hero, SPOT.x, SPOT.z, dt, 2.4);
      hero.body.stride = 0.11;
      hero.body.set({ ...POSES.run, turn: far > 0.25 ? toward(hero, SPOT.x, SPOT.z) : SIDE });
      if (far < 0.13) {
        crew.tied = false;
        if (crew.bar < want - 0.3) hero.body.vh = 1.2;
        enter(hero, 'hold');
      }
    },
    hold(t, dt) {
      const { body } = hero,
        lift = crew.drag === null ? 0 : crew.lift;
      go(hero, SPOT.x, SPOT.z, dt, 1.2);
      if (lift > 0.06) return enter(hero, 'hang');
      if (crew.slack > 0.12) {
        body.vx += 1.5;
        body.vz += 0.5;
        body.vh = 0.5;
        return enter(hero, 'spill');
      }
      const y = GRIP + Math.max(0, lift);
      if (pulling()) return enter(hero, 'haul');
      const strain = crew.near ? 1 : 0.35;
      rope(dt, y + tremble(clock, 0.002 + strain * 0.003, 0.7));
      body.set({
        ...P.hold,
        turn: SIDE,
        shrug: 0.01 + tremble(clock, 0.003 * strain),
        nod: crew.near ? -0.45 : -0.12 + breath(1.8, 0.03),
        look: crew.near ? 0.3 : Math.sin(clock * 0.6) * 0.5,
      });
      if (crew.near) body.set({ y: 0.275, lean: -0.14 });
      if (t > 3.2 && !crew.near && crew.calm > 3 && !goals.length && !slips.some(s => s.state !== 'gone')) enter(hero, 'tie');
    },
    // 두 손을 번갈아 줄을 끌어내린다. 손이 줄과 함께 내려가고, 놓은 손은 위로 올라간다
    haul(t, dt) {
      const { body } = hero;
      go(hero, SPOT.x + 0.03, SPOT.z, dt, 1);
      if (crew.drag !== null) return enter(hero, 'hold');
      const beat = haul / STROKE;
      for (const i of [0, 1]) {
        const k = (((beat + i) % 2) + 2) % 2,
          down = k < 1 ? k : 1 - ease(k - 1);
        put(hero, i, ROPE.x + (k < 1 ? 0 : 0.035), 0.72 - down * STROKE, ROPE.z + (i ? -0.014 : 0.014), dt);
      }
      crew.grip = 0.56;
      const heave = Math.sin((beat % 1) * Math.PI);
      body.set({
        ...P.haul,
        turn: SIDE,
        y: 0.3 - heave * 0.055,
        lean: -0.08 - heave * 0.2,
        roll: (Math.floor(beat) % 2 ? 1 : -1) * heave * 0.07,
        nod: -0.4 + heave * 0.25,
        shrug: heave * 0.02,
      });
      if (!pulling()) {
        crew.drawn = crew.orders;
        enter(hero, 'hold');
      }
    },
    // 앞면에서 막대를 끌어내렸다. 줄을 쥔 채 떠오른다
    hang(t, dt) {
      const { body } = hero,
        lift = Math.max(0, crew.lift);
      rope(dt, GRIP + lift);
      const up = Math.max(0, GRIP + 0.075 + lift - REACH - 0.02);
      body.x += (SPOT.x - 0.03 + Math.sin(clock * 2.6) * 0.03 * Math.min(1, up * 3) - body.x) * Math.min(1, dt * 8);
      body.z += (SPOT.z - body.z) * Math.min(1, dt * 8);
      body.vx = body.vz = 0;
      fall = Math.max(fall, up);
      if (up > 0.02) {
        body.hop = up;
        body.vh = 0;
        // 발이 허공을 젓는다. 처음에는 허둥대다가 이내 축 늘어진다
        const panic = Math.exp(-t * 0.55) * 0.8 + 0.2;
        body.set({
          ...P.hang,
          turn: SIDE + Math.sin(clock * 1.7) * 0.35 * Math.min(1, up * 2),
          roll: Math.sin(clock * 2.6) * 0.1,
          nod: t > 1.6 ? 0.55 : -0.5,
          look: t > 1.6 ? Math.sin(clock * 1.3) * 0.5 : 0,
          ahead: 0,
        });
        body.now.ahead = Math.sin(clock * 11) * 0.09 * panic;
        body.plant();
        body.feet.forEach((f, i) => {
          const s = Math.sin(clock * 11 + i * Math.PI) * panic;
          f.x += Math.sin(body.now.turn) * s * 0.07;
          f.z += Math.cos(body.now.turn) * s * 0.07;
          f.y = 0.015 + Math.max(0, s) * 0.05;
        });
        body.dangle = 0.5;
        return;
      }
      if (crew.drag === null || lift < 0.03) {
        body.dangle = 0;
        body.now.y = 0.31 - clamp(fall, 0, 0.8) * 0.16;
        crew.sounds.push('land');
        const hard = fall > 0.5;
        fall = 0;
        enter(hero, hard ? 'dizzy' : 'hold');
      } else body.set({ ...P.hang, y: 0.325, turn: SIDE });
    },
    // 쿵 떨어졌다. 무릎이 접히고, 이쪽을 돌아본다
    dizzy(t, dt) {
      rope(dt, GRIP);
      go(hero, SPOT.x, SPOT.z, dt, 1);
      if (crew.drag !== null && crew.lift > 0.06) return enter(hero, 'hang');
      hero.body.set({
        ...P.hold,
        turn: SIDE,
        y: t < 0.35 ? 0.19 : 0.29,
        lean: 0.05,
        nod: 0.3,
        roll: Math.sin(t * 9) * 0.12 * Math.exp(-t * 1.6),
        look: t > 0.9 && t < 2.1 ? 1.25 : Math.sin(t * 8) * 0.3 * Math.exp(-t),
      });
      if (t > 2.3) enter(hero, 'hold');
    },
    // 막대를 억지로 올리자 줄이 늘어져 엉덩방아를 찧는다
    spill(t, dt) {
      const { body } = hero;
      body.slip = t < 0.5 ? 0.8 : 0;
      body.vz *= Math.exp(-dt * 5);
      body.vx *= Math.exp(-dt * 5);
      if (t < 0.22) body.set({ ...POSES.arch, turn: SIDE });
      else
        body.set({
          ...(t < 0.7 ? POSES.seat : POSES.dazed),
          turn: SIDE,
          look: Math.sin(t * 9) * 0.2 * Math.exp(-t),
          nod: t > 1 ? -0.45 : 0.3,
        });
      crew.grip = 0.3;
      if (t < 1.1) return;
      if (crew.slack < 0.05) {
        // 막대가 떨어지면서 줄이 다시 팽팽해진다. 끌려 일어난다
        body.vh = 1.3;
        body.slip = 0;
        enter(hero, 'dash');
      }
    },
    // 줄을 말뚝에 감는다
    tie(t, dt) {
      const { body } = hero,
        far = go(hero, CLEAT.x + 0.2, CLEAT.z + 0.12, dt, 0.9);
      if (crew.near || crew.drag !== null || pulling()) return enter(hero, 'dash');
      if (far > 0.08 && t < 2.5) {
        // 줄을 쥔 채 말뚝까지 걸어간다
        put(hero, 0, body.x - 0.13, 0.55, body.z + 0.08, dt);
        put(hero, 1, body.x - 0.15, 0.47, body.z + 0.06, dt);
        hero.t = Math.min(t, 1);
        return body.set({ ...POSES.stand, turn: -0.6, nod: 0.3 });
      }
      const a = t * 9;
      if (!crew.tied && want > 1.95) want -= 0.2; // 묶는 동안 조금 풀린다
      crew.tied = true;
      put(hero, 0, CLEAT.x + 0.04, CLEAT.y + 0.03, CLEAT.z + 0.1, dt);
      put(hero, 1, CLEAT.x - 0.02 + Math.cos(a) * 0.09, CLEAT.y + 0.04 + Math.sin(a) * 0.07, CLEAT.z + 0.12, dt);
      body.set({ ...POSES.stand, turn: SIDE, y: 0.2, lean: 0.5, nod: 0.6 });
      if (t > 3.3) enter(hero, 'lunch');
    },
  };

  /* ---------- 접수 ---------- */
  const mine = () => slips.find(s => s.state === 'table' || s.state === 'hat');
  const actClerk = {
    idle(t, dt) {
      const { body } = clerk;
      go(clerk, TABLE.x - 0.64, TABLE.z + 0.12, dt, 1);
      // 턱을 괴고 존다. 고개가 떨어졌다가 화들짝 든다
      const k = (t % 5.2) / 5.2;
      body.set({
        ...P.table,
        nod: k < 0.82 ? 0.25 + ease(k / 0.82) * 0.5 : 0.05,
        look: 0.35,
        shrug: breath(1.5, 0.008, 1),
        ...at(0.0, -0.13, 0.15),
      });
      const falling = slips.find(s => s.state === 'fall');
      if (falling && falling.t > 0.35) enter(clerk, 'catch');
      else if (mine()) enter(clerk, 'stamp');
    },
    // 떨어지는 종이를 두 손으로 쫓는다. 늘 반 박자 늦는다
    catch(t, dt) {
      const s = slips.find(p => p.state === 'fall');
      if (!s) return enter(clerk, mine() ? 'stamp' : 'idle');
      const clap = Math.sin(t * 16) > 0 ? 0.03 : 0.11;
      clerk.body.set({ ...P.table, y: 0.315, lean: 0.3, nod: -0.15, look: 0.2 });
      put(clerk, 0, s.x - 0.05, Math.min(0.95, s.y + 0.1), s.z + clap, dt, true);
      put(clerk, 1, s.x - 0.05, Math.min(0.95, s.y + 0.06), s.z + 0.02 - clap, dt, true);
    },
    stamp(t, dt) {
      const s = mine();
      if (!s) return enter(clerk, 'idle');
      const quick = slips.length > 3 ? 0.62 : 1,
        k = t / quick;
      if (go(clerk, TABLE.x - 0.64, TABLE.z + 0.14, dt, 1.6) > 0.07) {
        clerk.t = 0;
        return clerk.body.set({ ...P.table, lean: 0.2 });
      }
      clerk.body.set({ ...P.table, lean: 0.34, y: 0.27, nod: 0.5 });
      if (s.state === 'hat') {
        // 헬멧에 내려앉았다. 두리번거리다가 머리 위에서 집는다
        clerk.body.set({ nod: -0.1, look: Math.sin(t * 6) * 0.9 });
        if (k > 0.9) put(clerk, 1, clerk.body.x + 0.12, 0.72, clerk.body.z + 0.1, dt);
        if (k > 1.25)
          (Object.assign(s, { state: 'table', x: TABLE.x - 0.12, y: TABLE.y + 0.012, z: TABLE.z, tilt: 0 }), enter(clerk, 'stamp'));
        return;
      }
      s.x += (TABLE.x - 0.42 - s.x) * Math.min(1, dt * 12);
      s.z += (TABLE.z + 0.02 - s.z) * Math.min(1, dt * 12);
      put(clerk, 0, TABLE.x - 0.46, TABLE.y + 0.05, TABLE.z + 0.12, dt, true);
      const high = k < 0.55 ? ease(clamp((k - 0.1) / 0.4, 0, 1)) * 0.1 : k < 0.64 ? (0.64 - k) * 1.1 : 0;
      put(clerk, 1, TABLE.x - 0.42, TABLE.y + 0.09 + high, TABLE.z + 0.02, dt);
      if (k > 0.64 && !s.done) {
        s.done = true;
        crew.stamped++;
        crew.thump = 1;
        crew.sounds.push('stamp');
      }
      if (k > 0.95) {
        Object.assign(s, { state: 'toss', t: 0, from: [s.x, s.y, s.z] });
        // 밀려 있으면 서너 장을 찍고 한꺼번에 알린다
        enter(clerk, slips.some(p => p.state === 'table') && crew.stamped - crew.called < 3 ? 'stamp' : 'ring');
      }
    },
    // 줄을 홱홱 당겨 종을 친다
    ring(t, dt) {
      clerk.body.set({ ...P.table, turn: -0.9, lean: 0.02, y: 0.31, nod: -0.25, look: t > 0.35 ? 1.2 : 0 });
      if (go(clerk, BELL.x + 0.2, BELL.z + 0.08, dt, 1.6) > 0.08) return void (clerk.t = 0);
      const pull = Math.max(0, Math.sin(t * 15));
      put(clerk, 1, BELL.x + 0.02, 0.66 - pull * 0.13, BELL.z + 0.03, dt);
      if (Math.floor((t * 15) / Math.PI / 2) > rung - 1 && t < 0.8) {
        rung++;
        crew.bell = 1;
        crew.sounds.push('bell');
      }
      if (t > 0.42 && crew.called < crew.stamped) {
        crew.called = crew.stamped;
        const more = (FULL - want) * (1 - 0.78 ** (crew.stamped - crew.lifted));
        if (more < 0.05) crew.skid = 0.18; // 얼마 남지 않으면 손이 미끄러져 내려왔다가 다시 당긴다
        want += more;
        crew.lifted = crew.stamped;
        plan();
      }
      if (t > 0.95) ((rung = 0), enter(clerk, mine() ? 'stamp' : 'idle'));
    },
  };
  crew.called = crew.lifted = 0;

  /* ---------- 세기 ---------- */
  // 첫 손은 거꾸로 돌리고, 밀리면 지나쳤다가 되돌아온다
  const plan = (extra = 0) => {
    const to = START + crew.stamped,
      from = goals.at(-1) ?? Math.round(crew.count);
    if (extra) goals = [to + 1, to];
    else if (to - from > 2) goals = [to + 2, to];
    else if (knocks++ % 2 === 0) goals = [from - 1, to];
    else goals = [to];
  };
  const turnTo = (dt, fast = 1) => {
    const far = goals[0] - crew.count,
      go = clamp(far * 7, -2.6 * fast, 2.6 * fast);
    crew.spin = (crew.spin ?? 0) + (go - (crew.spin ?? 0)) * Math.min(1, dt * 12);
    crew.count += crew.spin * dt;
    return Math.abs(far) < 0.012;
  };
  const handle = dt => {
    const a = crew.count * Math.PI * 2,
      y = WHEELS.y + Math.cos(a) * CRANK.r,
      z = WHEELS.z - Math.sin(a) * CRANK.r;
    put(counter, 0, CRANK.x - 0.08, y, z, dt);
    put(counter, 1, CRANK.x - 0.13, y, z, dt);
    return a;
  };
  const actCounter = {
    doze(t, dt) {
      handle(dt);
      const snore = Math.sin(t * 1.5);
      counter.body.set({ ...P.doze, nod: 0.62 + snore * 0.06, shrug: snore * 0.014, roll: 0.05 });
      if (crew.bell > 0.5) enter(counter, 'start');
    },
    // 종소리에 화들짝 놀란다
    start(t, dt) {
      handle(dt);
      if (t < dt * 1.5) counter.body.vh = 0.75;
      counter.body.set({ ...P.crank, nod: -0.3, look: -0.9, shrug: 0.03 });
      if (t > 0.45) enter(counter, 'crank');
    },
    crank(t, dt) {
      if (goals.length && turnTo(dt, goals.length > 1 ? 1.5 : 1)) {
        goals.shift();
        counter.t = 0;
        if (!goals.length) {
          crew.count = Math.round(crew.count);
          crew.counted = crew.stamped;
          crew.spin = 0;
        } else crew.hush = 0.45; // 어, 거꾸로다
      }
      if (crew.hush > 0) {
        crew.hush -= dt;
        crew.spin = 0;
        crew.count = Math.round(crew.count);
        handle(dt);
        return counter.body.set({ ...P.crank, nod: -0.05, look: 0.55, lean: 0.02, shrug: 0.03 });
      }
      const a = handle(dt);
      counter.body.set({ ...P.crank, lean: 0.14 + Math.sin(a) * 0.1, y: 0.29 + Math.cos(a) * 0.02, nod: 0.05, look: -0.25 });
      if (!goals.length) {
        counter.body.set({ look: -1.1 + breath(0.7, 0.3), lean: 0.05, nod: 0.12 });
        if (counter.t > 6) enter(counter, 'doze');
      }
    },
  };

  /* ---------- 처음 들켰을 때 ---------- */
  // 정적 → 한 명씩 고개를 돌린다 → 모두 일하는 척. 시킨 사람이 없는데도 숫자가 하나 올라갔다 내려온다
  function caught(t, dt) {
    const F = FOUND;
    if (t < F.up) {
      const look = (who, from, base) => {
        const face = -who.body.to.turn;
        who.body.set({
          ...base,
          look: t > from ? clamp(face, -1.6, 1.6) : (base.look ?? 0),
          nod: t > from ? -0.12 : base.nod,
          shrug: t > from ? 0.025 : 0,
        });
      };
      look(hero, F.stare, { ...P.eat, ...(t < F.hide ? { rx: -0.1, ry: 0.14, rz: 0.17 } : at(-0.045, -0.14, 0.13)) });
      look(clerk, F.stare + 0.5, { ...P.table, nod: 0.65, look: 0.35 });
      handle(dt);
      look(counter, F.stare + 1.05, P.doze);
      lunch.held = lunch.left > 2 && t < F.hide + 0.3;
      if (t > F.hide) hero.body.set({ look: 0.9, nod: -0.2 }); // 못 본 척 딴 데를 본다
      return true;
    }
    if (t - dt < F.up) {
      hero.body.vh = clerk.body.vh = 1;
      enter(hero, 'dash');
      enter(counter, 'crank');
      plan(1);
    }
    // 빈 책상에 도장을 찍는다
    if (t < F.over - 1.4) {
      const k = (t * 1.9) % 1;
      clerk.body.set({ ...P.table, lean: 0.34, y: 0.275, nod: 0.45, look: 0 });
      put(clerk, 1, TABLE.x - 0.42, TABLE.y + 0.06 + Math.sin(k * Math.PI) * 0.11, TABLE.z, dt);
      if (hero.state === 'hold') crew.near = true;
    } else {
      crew.near = false;
      clerk.body.set({ ...P.table, look: -0.9, nod: -0.05 });
    }
    return false;
  }

  /* ---------- 앞면의 사건 ---------- */
  crew.on = (name, value) => {
    crew.calm = 0;
    if (name === 'order') {
      crew.orders++;
      const hat = crew.orders % 4 === 3;
      if (slips.length > 9)
        slips.splice(
          slips.findIndex(s => s.state === 'gone'),
          1,
        );
      slips.push({ state: 'fall', t: 0, x: SLOT.x, y: SLOT.y - 0.06, z: 0.12, a: 0, tilt: 0.4, hat, wave: crew.orders * 1.7 });
      crew.sounds.push('slip');
      if (['lunch', 'pack', 'tie'].includes(hero.state) && found < 0) crew.alarm = 0.5;
    } else if (name === 'near') {
      crew.near = true;
      if (['lunch', 'pack', 'tie'].includes(hero.state) && found < 0) leaveLunch();
    } else if (name === 'leave') crew.near = false;
    else if (name === 'grab') {
      crew.drag = crew.bar;
      if (['lunch', 'pack', 'tie'].includes(hero.state) && found < 0) leaveLunch();
    } else if (name === 'drag') crew.drag = clamp(value, 0.12, BARS.most + 0.1);
    else if (name === 'drop') crew.drag = null;
  };
  const leaveLunch = () => {
    // 싸던 도시락은 상자에 내려놓는다. 다 싸지 못했으면 다음에 마저 싼다
    if (hero.state === 'pack') lunch.lid = lunch.wrap = lunch.bag = 0;
    hero.body.vh = 0.9;
    enter(hero, 'dash');
  };
  crew.flipped = () => {
    if (met) return;
    met = true;
    if (['lunch'].includes(hero.state) && !crew.orders) ((found = 0), crew.sounds.push('found'));
  };
  crew.focus = () => hero.body.x;

  crew.step = dt => {
    clock += dt;
    crew.calm += dt;
    crew.bell *= Math.exp(-dt * 3.2);
    crew.thump = (crew.thump ?? 0) * Math.exp(-dt * 14);
    for (const who of [hero, clerk, counter]) {
      who.t += dt;
      for (const h of who.hands) h.used = false;
    }
    let frozen = false;
    if (found >= 0) {
      found += dt;
      frozen = caught(found, dt);
      if (found > FOUND.over) found = -1;
    }
    if (crew.alarm > 0 && (crew.alarm -= dt) <= 0) leaveLunch();
    if (!frozen) {
      actHero[hero.state](hero.t, dt);
      if (found < 0) actClerk[clerk.state](clerk.t, dt);
      actCounter[counter.state](counter.t, dt);
    }

    /* 막대와 줄 */
    const at = crew.bar;
    if (crew.skid > 0 && crew.drag === null) {
      crew.skid -= dt;
      speed = -1.5;
    } else if (crew.drag !== null) {
      speed = clamp((crew.drag - crew.bar) * 16, -5.5, 5.5);
    } else {
      const lag = want - crew.bar,
        ready = ['hold', 'haul', 'dizzy'].includes(hero.state);
      if (lag < -0.004)
        speed = Math.max(speed - 9 * dt, -3.4, lag / dt); // 붙드는 사람이 없으니 떨어진다
      else if (hero.state === 'hang' || (crew.swing ?? 0) > 0)
        speed = Math.min(speed + 7 * dt, 2.6, lag / dt); // 매달린 몸무게가 막대를 되돌린다
      else if (ready && lag > 0.015) {
        const k = (haul / STROKE) % 1;
        speed = 0.12 + Math.sin(k * Math.PI) * (0.5 + Math.min(0.9, lag)); // 당길 때마다 쑥쑥 올라간다
      } else speed = lag > 0.015 ? 0 : lag * 4;
    }
    crew.bar = Math.max(0.05, crew.bar + speed * dt);
    if (hero.state === 'haul') haul += Math.max(0, crew.bar - at);
    crew.lift = want - crew.bar; // 막대가 있어야 할 자리보다 내려온 만큼 손의 줄이 올라간다
    crew.slack = Math.max(0, -crew.lift);
    if (crew.drag === null && crew.slack < 0.01) crew.slack = 0;

    /* 주문서 */
    for (const s of slips) {
      s.t += dt;
      if (s.state === 'fall') {
        s.y -= dt * (0.3 + 0.25 * Math.abs(Math.cos(s.t * 5 + s.wave)));
        s.a = Math.sin(s.t * 5 + s.wave) * 0.55;
        s.x = SLOT.x + Math.sin(s.t * 5 + s.wave) * 0.1 - (s.hat ? Math.min(0.45, s.t * 0.5) : 0);
        s.z = 0.2 + Math.min(0.32, s.t * 0.3) + (s.hat ? Math.min(0.12, s.t * 0.1) : 0);
        if (s.hat && s.y < 1.0) Object.assign(s, { state: 'hat', a: 0.1 });
        else if (s.y < TABLE.y + 0.02) Object.assign(s, { state: 'table', y: TABLE.y + 0.012, a: 0 });
      } else if (s.state === 'hat') {
        s.x = clerk.body.x + 0.02;
        s.y = clerk.body.hip() + 0.675 + clerk.body.hop;
        s.z = clerk.body.z + 0.04;
      } else if (s.state === 'toss') {
        const k = Math.min(1, s.t / 0.55);
        s.x = s.from[0] + (-4.55 + (s.wave % 0.1) - s.from[0]) * k;
        s.z = s.from[2] + (1.25 - s.from[2]) * Math.sqrt(k); // 몸 앞으로 돌아 날아간다
        s.y = s.from[1] + (0.2 - s.from[1]) * k + Math.sin(k * Math.PI) * 0.22;
        s.a = k * 7;
        if (k === 1) s.state = 'gone';
      }
    }

    for (const who of [hero, clerk, counter]) {
      const { body } = who;
      for (const h of who.hands) if (!h.used) h.k = Math.max(0, h.k - dt * 8);
      body.hands = who.hands.map(h => (h.k > 0.02 ? h : null));
      const spin = body.to.turn - body.now.turn;
      if (Math.abs(spin) > Math.PI) body.now.turn += Math.sign(spin) * Math.PI * 2;
      if (who === hero && hero.state === 'hang' && body.hop > 0) {
        const { hop } = body;
        body.step(dt);
        body.hop = hop;
        body.vh = 0;
      } else body.step(dt);
      if (who.state !== 'hang') body.dangle = 0;
    }
  };
  return crew;
}
