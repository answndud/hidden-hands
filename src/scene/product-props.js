// 두 번째 장면에서 움직이는 것들: 오늘 막대와 줄, 숫자 바퀴, 종, 주문서, 도시락, 세 사람.
import * as THREE from 'three';
import { clamp, ease } from '../util.js';
import { fuse } from '../worker/material.js';
import { dials } from './crew.js';
import { createFigure } from './figure.js';
import { BAG, BARS, BELL, CLEAT, CRANK, ROPE, SEAT, TABLE, TODAY, WHEELS } from './product.js';
import { drawn } from './surfaces.js';

const SEGMENTS = 30,
  AROUND = 6;

export async function furnishProduct({ T, M, live, own, join, pause, std }) {
  M.blue = std({ color: '#1f5eff', map: T.chips });
  const blue = own({ color: '#1f5eff', map: T.chips, roughness: 0.42 }),
    wood = own({ color: '#a98058', map: T.g1, bumpMap: T.g1, bumpScale: 1.2, roughness: 0.65 }),
    dark = own({ color: '#5f4433', map: T.g1, bumpMap: T.g1, bumpScale: 1.4, roughness: 0.65 }),
    iron = own({ color: '#5a5c62', map: T.chips, metalness: 0.7, roughness: 0.5 }),
    brass = own({ color: '#d2a24a', metalness: 1, roughness: 0.28 }),
    tin = own({ color: '#c9ccd2', metalness: 0.85, roughness: 0.38 }),
    yarn = T.yarn.clone(),
    rope = own({ color: '#d0ae78', map: yarn, roughness: 0.95 }),
    rice = own({ color: '#fbf7ec', roughness: 0.8 }),
    weed = own({ color: '#1f2a22', roughness: 0.7 }),
    cloth = own({ color: '#c2473a', map: T.cloth, roughness: 0.95 }),
    canvas = own({ color: '#8a7a55', map: T.weave, roughness: 1 }),
    red = own({ color: '#b0402e', roughness: 0.5 });
  yarn.repeat.set(2, 26);
  const add = (geometry, material, x = 0, y = 0, z = 0, to = live) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    to.add(m);
    return m;
  };
  const group = (to = live) => {
    const g = new THREE.Group();
    to.add(g);
    return g;
  };
  // 나뭇결이 긴 쪽으로 흐르는 토막
  const block = (w, h, d, material, x, y, z, to) => {
    const g = new THREE.BoxGeometry(w, h, d),
      { uv, position: p } = g.attributes,
      tall = h > w;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (tall ? p.getX(i) : p.getY(i)) + p.getZ(i) + x, (tall ? p.getY(i) : p.getX(i)) * 0.4 + y);
    return add(g, material, x, y, z, to);
  };
  const lathe = (points, around = 24) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), around); // prettier-ignore

  /* 오늘 막대: 긴 널. 앞면에는 바닥선 위로 올라온 만큼만 보인다 */
  const bar = group(),
    LONG = 2.7;
  block(TODAY.wide, LONG, 0.05, blue, 0, -LONG / 2, 0, bar);
  for (const y of [0.1, 0.75, 1.4, 2.05]) block(TODAY.wide - 0.05, 0.08, 0.035, wood, 0, -y, 0.04, bar);
  block(0.09, LONG - 0.1, 0.03, wood, 0, -LONG / 2, 0.035, bar);
  const eye = add(new THREE.TorusGeometry(0.035, 0.011, 8, 18), iron, 0, 0.02, 0.05, bar);
  eye.rotation.y = 0.4;
  fuse(bar);
  bar.position.set(TODAY.x, 0, 0.06);

  /* 도르래 */
  const pulley = (x, z, turn) => {
    const holder = group(),
      wheel = group(holder);
    holder.position.set(x, ROPE.top, z);
    holder.rotation.y = turn;
    const g = lathe([[0.02, -0.028], [0.115, -0.028], [0.122, -0.02], [0.098, 0], [0.122, 0.02], [0.115, 0.028], [0.02, 0.028]], 30); // prettier-ignore
    g.rotateZ(Math.PI / 2);
    add(g, dark, 0, 0, 0, wheel);
    const pin = new THREE.CylinderGeometry(0.018, 0.018, 0.13, 10);
    pin.rotateZ(Math.PI / 2);
    add(pin, brass, 0, 0, 0, wheel);
    for (const a of [0, 1, 2])
      add(new THREE.SphereGeometry(0.012, 8, 6), brass, 0.028, Math.cos(a * 2.1) * 0.065, Math.sin(a * 2.1) * 0.065, wheel);
    return fuse(wheel);
  };
  const wheels = [pulley(TODAY.x, 0.2, 0), pulley(ROPE.x, ROPE.z - 0.115, 0)];

  /* 줄. 점을 이어 해마다 다시 그리는 가는 대롱 */
  const createRope = (points, thick = 0.017) => {
    const g = new THREE.BufferGeometry(),
      count = points * (AROUND + 1),
      position = new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      uv = new Float32Array(count * 2),
      index = [];
    for (let i = 0; i < points; i++)
      for (let k = 0; k <= AROUND; k++) {
        uv.set([k / AROUND, i / (points - 1)], (i * (AROUND + 1) + k) * 2);
        if (i < points - 1 && k < AROUND) {
          const a = i * (AROUND + 1) + k;
          index.push(a, a + 1, a + AROUND + 2, a, a + AROUND + 2, a + AROUND + 1);
        }
      }
    g.setAttribute('position', position);
    g.setAttribute('normal', normal);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    const m = add(g, rope);
    m.frustumCulled = false;
    const way = new THREE.Vector3(),
      side = new THREE.Vector3(1, 0, 0),
      up = new THREE.Vector3(),
      n = new THREE.Vector3();
    return list => {
      side.set(1, 0, 0);
      for (let i = 0; i < points; i++) {
        const p = list[i],
          a = list[Math.max(0, i - 1)],
          b = list[Math.min(points - 1, i + 1)];
        way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        side.addScaledVector(way, -side.dot(way));
        if (side.lengthSq() < 1e-4) side.set(way.y, -way.x, 0.01);
        side.normalize();
        up.crossVectors(way, side);
        for (let k = 0; k <= AROUND; k++) {
          const t = (k / AROUND) * Math.PI * 2,
            j = i * (AROUND + 1) + k;
          n.copy(side).multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t));
          position.setXYZ(j, p[0] + n.x * thick, p[1] + n.y * thick, p[2] + n.z * thick);
          normal.setXYZ(j, n.x, n.y, n.z);
        }
      }
      position.needsUpdate = normal.needsUpdate = true;
    };
  };
  const high = createRope(12),
    low = createRope(SEGMENTS);
  // 바닥에 사려 둔 줄과 말뚝에 감긴 줄
  {
    const coil = [];
    for (let i = 0; i <= 90; i++) {
      const a = i * 0.36,
        r = 0.17 - (i % 45) * 0.0012 + Math.sin(i * 1.7) * 0.004;
      coil.push(new THREE.Vector3(ROPE.x - 0.16 + Math.cos(a) * r, 0.018 + i * 0.00085, ROPE.z - 0.32 + Math.sin(a) * r * 0.9));
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 200, 0.017, 6), rope);
  }
  const knot = (() => {
    const list = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 6;
      list.push(new THREE.Vector3(Math.sin(a) * 0.075, Math.sin(a * 2) * 0.042 + i * 0.0006, 0.075 + Math.cos(a * 2) * 0.012 + i * 0.0007));
    }
    return add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(list), 120, 0.015, 6), rope, CLEAT.x, CLEAT.y, CLEAT.z);
  })();

  /* 숫자 바퀴. 뒤에서는 앞면과 반대쪽 숫자가 보인다 */
  await pause();
  const band = drawn(256, 2048, (c, w, h) => {
    c.fillStyle = '#efe3cc';
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.5;
    c.drawImage(T.g1.image, 0, 0, w, h);
    c.globalAlpha = 1;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 158px Pretendard, 'Apple SD Gothic Neo', sans-serif`;
    for (let i = 0; i < 10; i++) {
      const y = (i + 0.5) * (h / 10);
      c.fillStyle = 'rgb(60 38 20 / 0.35)';
      c.fillRect(0, i * (h / 10) - 2, w, 4);
      c.fillStyle = '#1c1f29';
      c.fillText(i, w / 2, y + 8);
    }
  }); // prettier-ignore
  const face = own({ map: band, roughness: 0.7 }),
    drums = [];
  {
    const W = WHEELS;
    for (let i = 0; i < 4; i++) {
      const drum = group(),
        g = new THREE.CylinderGeometry(W.r, W.r, W.wide, 60, 1, true);
      // 숫자가 바로 서도록 둘레를 세로로 편다
      const { uv } = g.attributes;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, 1 - uv.getY(k), 1 - uv.getX(k));
      g.rotateZ(-Math.PI / 2);
      add(g, face, 0, 0, 0, drum);
      for (const k of [-1, 1]) {
        const ring = lathe([[W.r - 0.09, -0.02], [W.r + 0.02, -0.02], [W.r + 0.025, 0], [W.r + 0.02, 0.02], [W.r - 0.09, 0.02], [W.r - 0.09, -0.02]], 60); // prettier-ignore
        ring.rotateZ(Math.PI / 2);
        add(ring, dark, (k * W.wide) / 2, 0, 0, drum);
      }
      for (let k = 0; k < 6; k++) {
        const spoke = block(0.05, W.r * 2 - 0.12, 0.09, wood, W.wide / 2 - 0.02, 0, 0, drum);
        spoke.rotation.x = (k * Math.PI) / 6;
        if (k > 2) (spoke.removeFromParent(), k);
      }
      fuse(drum);
      // 일의 자리가 앞면의 오른쪽, 뒤에서는 왼쪽(-x)이다
      drum.position.set(W.x + (i - 1.5) * W.gap, W.y, W.z);
      drums.push(drum);
    }
  }
  const crank = group();
  {
    const long = WHEELS.x + WHEELS.gap * 2 + 0.16 - CRANK.x,
      axle = new THREE.CylinderGeometry(0.035, 0.035, long, 14);
    axle.rotateZ(Math.PI / 2);
    add(axle, iron, long / 2, 0, 0, crank);
    block(0.035, CRANK.r + 0.07, 0.05, iron, 0, CRANK.r / 2, 0, crank);
    const grip = new THREE.CylinderGeometry(0.02, 0.02, 0.17, 12);
    grip.rotateZ(Math.PI / 2);
    add(grip, wood, -0.09, CRANK.r, 0, crank);
    fuse(crank);
    crank.position.set(CRANK.x, WHEELS.y, WHEELS.z);
  }

  /* 종 */
  const bell = group();
  add(lathe([[0.155, -0.17], [0.16, -0.155], [0.118, -0.12], [0.098, -0.05], [0.09, 0.01], [0.06, 0.05], [0, 0.06]], 32), brass, 0, 0, 0, bell); // prettier-ignore
  add(lathe([[0.15, -0.168], [0.112, -0.12], [0.09, -0.05], [0.08, 0.01], [0, 0.045]].reverse(), 32), brass, 0, 0, 0, bell); // prettier-ignore
  add(new THREE.SphereGeometry(0.03, 14, 10), iron, 0, -0.17, 0, bell);
  add(new THREE.TorusGeometry(0.03, 0.01, 8, 16), iron, 0, 0.08, 0, bell);
  bell.position.set(BELL.x, BELL.y + 0.1, BELL.z);
  fuse(bell);
  const cord = createRope(8, 0.011);

  /* 주문서와 도장 */
  const sheet = done =>
    own({
      side: THREE.DoubleSide,
      roughness: 0.9,
      map: drawn(128, 176, (c, w, h) => {
        c.fillStyle = '#fdfbf4';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#1f5eff';
        c.fillRect(12, 12, 46, 12);
        c.fillStyle = 'rgb(40 44 58 / 0.55)';
        for (let i = 0; i < 6; i++) c.fillRect(12, 42 + i * 17, [96, 74, 88, 52, 80, 40][i], 6);
        if (!done) return;
        c.strokeStyle = c.fillStyle = 'rgb(206 40 36 / 0.85)';
        c.lineWidth = 7;
        c.beginPath();
        c.arc(80, 122, 30, 0, 7);
        c.stroke();
        c.beginPath();
        c.arc(80, 122, 15, 0, 7);
        c.fill();
      }, { repeat: false }),
    }); // prettier-ignore
  const plain = sheet(false),
    marked = sheet(true),
    leaf = new THREE.PlaneGeometry(0.2, 0.275, 4, 1);
  for (let i = 0, p = leaf.attributes.position; i < p.count; i++) p.setZ(i, (p.getX(i) * 5) ** 2 * 0.022);
  leaf.rotateX(-Math.PI / 2);
  leaf.computeVertexNormals();
  const slips = Array.from({ length: 10 }, () => add(leaf, plain));
  const pile = group();
  for (let i = 0; i < 5; i++) {
    const old = add(leaf.clone(), marked, -4.55 + Math.sin(i * 2) * 0.07, 0.12 + i * 0.03, 1.25 + Math.cos(i * 3) * 0.06, pile);
    old.rotation.set(0.5 * Math.sin(i * 1.9), i * 1.3, 0.6 * Math.cos(i * 2.3));
  }
  fuse(pile);
  const stamp = group();
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.035, 18), red, 0, -0.045, 0, stamp);
  add(lathe([[0.02, -0.03], [0.014, 0], [0.026, 0.03], [0.02, 0.055], [0, 0.06]], 14), wood, 0, 0, 0, stamp); // prettier-ignore

  /* 도시락: 양은 통에 주먹밥 네 개. 두 개를 남긴다 */
  const box = group(),
    lid = group(),
    tray = (w, h, d) => {
      const g = new THREE.Shape(),
        r = 0.028,
        [x, y] = [w / 2, d / 2];
      g.moveTo(-x + r, -y);
      g.lineTo(x - r, -y);
      g.quadraticCurveTo(x, -y, x, -y + r);
      g.lineTo(x, y - r);
      g.quadraticCurveTo(x, y, x - r, y);
      g.lineTo(-x + r, y);
      g.quadraticCurveTo(-x, y, -x, y - r);
      g.lineTo(-x, -y + r);
      g.quadraticCurveTo(-x, -y, -x + r, -y);
      const e = new THREE.ExtrudeGeometry(g, { depth: h, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 6 }); // prettier-ignore
      e.rotateX(-Math.PI / 2);
      return e;
    };
  add(tray(0.25, 0.045, 0.16), tin, 0, 0, 0, box);
  add(tray(0.225, 0.004, 0.135), dark, 0, 0.0475, 0, box);
  add(tray(0.258, 0.022, 0.168), tin, 0, 0, 0, lid);
  const ball = to => {
    const g = group(to);
    const m = add(new THREE.SphereGeometry(0.04, 18, 14), rice, 0, 0, 0, g);
    m.scale.set(1, 0.92, 0.78);
    const belt = add(new THREE.BoxGeometry(0.034, 0.045, 0.066), weed, 0, -0.016, 0, g);
    belt.castShadow = false;
    belt.scale.z = 1.0;
    return g;
  };
  const balls = [0, 1, 2, 3].map(i => {
    const b = ball(box);
    b.position.set(-0.078 + (i % 2) * 0.155, 0.075, i < 2 ? 0.035 : -0.035);
    b.scale.setScalar(0.92);
    return b;
  });
  const bite = ball();
  // 보자기로 싼 것. 첫 장면의 작업대에 있던 그 보자기다
  const bundle = group();
  add(lathe([[0, 0], [0.11, 0.002], [0.145, 0.03], [0.142, 0.07], [0.09, 0.105], [0.03, 0.118], [0.022, 0.13], [0.03, 0.145], [0, 0.15]], 28), cloth, 0, 0, 0, bundle).scale.z = 0.72; // prettier-ignore
  for (const k of [-1, 1]) {
    const ear = add(new THREE.SphereGeometry(0.045, 14, 10), cloth, k * 0.055, 0.155, 0, bundle);
    ear.scale.set(1, 0.42, 0.3);
    ear.rotation.z = k * 0.5;
  }
  const bag = group();
  {
    const body = add(tray(0.36, 0.2, 0.17), canvas, 0, 0, 0, bag);
    body.scale.set(1, 1, 1);
    const flap = add(new THREE.BoxGeometry(0.35, 0.012, 0.18), canvas, 0, 0.27, -0.13, bag);
    flap.rotation.x = -1.0;
    for (const k of [-1, 1]) add(new THREE.BoxGeometry(0.03, 0.12, 0.012), dark, k * 0.1, 0.13, 0.093, bag);
    const strap = new THREE.CatmullRomCurve3([[-0.17, 0.17, 0], [-0.24, 0.07, 0.07], [-0.2, 0.012, 0.2], [0.02, 0.012, 0.27], [0.21, 0.012, 0.19], [0.24, 0.07, 0.06], [0.17, 0.17, 0]].map(p => new THREE.Vector3(...p))); // prettier-ignore
    add(new THREE.TubeGeometry(strap, 50, 0.013, 6), dark, 0, 0, 0, bag);
    fuse(bag);
    bag.position.set(BAG.x, 0, BAG.z);
    bag.rotation.y = 0.35;
  }

  /* 세 사람. 헬멧과 셔츠의 색, 키로 구별한다 */
  await pause();
  const dolls = [await createFigure(pause)];
  dolls.push(await createFigure(pause, { hat: '#f3efe4', shirt: '#b9c6b4', star: false, patch: false }));
  dolls.push(await createFigure(pause, { hat: '#f08a3c', shirt: '#dccb9a', star: false, patch: false }));
  for (const d of dolls) (live.add(d.group), join(d.materials));

  /* ---------- 한 장마다 ---------- */
  const line = Array.from({ length: SEGMENTS }, () => [0, 0, 0]),
    over = Array.from({ length: 12 }, () => [0, 0, 0]),
    pull = Array.from({ length: 8 }, () => [0, 0, 0]),
    set = (p, x, y, z) => ((p[0] = x), (p[1] = y), (p[2] = z));
  let loose = 0,
    swing = 0;
  function pose(crew, dt, clock) {
    const { hero, clerk, counter, lunch } = crew,
      top = BARS.base + crew.bar;
    [hero, clerk, counter].forEach((who, i) => dolls[i].pose(who.body, 0));
    bar.position.y = top;
    for (const [i, w] of wheels.entries()) w.rotation.x = (i ? 1 : -1) * crew.bar * 9;

    // 막대에서 두 도르래를 넘는 줄
    const [zA, zB] = [0.2, ROPE.z - 0.115],
      R = 0.103;
    set(over[0], TODAY.x, top + 0.04, 0.095);
    set(over[1], TODAY.x, ROPE.top - 0.3, 0.095);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI - (i / 3) * (Math.PI / 2);
      set(over[2 + i], TODAY.x + i * 0.012, ROPE.top + Math.sin(a) * R, zA + Math.cos(a) * R);
    }
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 - (i / 4) * (Math.PI / 2);
      set(over[6 + i], ROPE.x - (4 - i) * 0.008, ROPE.top + Math.sin(a) * R, zB + Math.cos(a) * R);
    }
    set(over[11], ROPE.x, ROPE.top - 0.06, ROPE.z - 0.01);
    high(over);

    // 도르래에서 손이나 말뚝까지, 그 아래로 늘어진 꼬리
    loose += (Math.min(0.5, crew.slack) - loose) * Math.min(1, dt * 14);
    const held = !crew.tied && ['hold', 'haul', 'hang', 'dizzy', 'tie'].includes(hero.state),
      hand = held && hero.hands[0].k > 0.4 ? hero.hands : null,
      spot = crew.tied
        ? [CLEAT.x, CLEAT.y + 0.05, CLEAT.z + 0.09]
        : hand
          ? [(hand[0].x + hand[1].x) / 2, Math.min(hand[0].y, hand[1].y) - 0.02, (hand[0].z + hand[1].z) / 2]
          : [ROPE.x, 0.5, ROPE.z],
      cutAt = crew.tied ? SEGMENTS - 1 : 17;
    const upper = hand && !crew.tied ? (hand[0].y > hand[1].y ? hand[0] : hand[1]) : null;
    for (let i = 0; i <= cutAt; i++) {
      const k = i / cutAt,
        bend = Math.sin(k * Math.PI);
      let x = ROPE.x + (spot[0] - ROPE.x) * k,
        z = ROPE.z + (spot[2] - ROPE.z) * k;
      const y = ROPE.top - 0.06 + (spot[1] - ROPE.top + 0.06) * k;
      if (upper) x += clamp(1 - Math.abs(y - upper.y) * 6, 0, 1) * (upper.x - x);
      x += bend * loose * 0.5 * Math.sin(k * 7 + 0.6);
      z += bend * loose * 0.9;
      set(line[i], x, y, z);
    }
    for (let i = cutAt + 1; i < SEGMENTS; i++) {
      const k = (i - cutAt) / (SEGMENTS - 1 - cutAt),
        drop = ease(clamp(k * 1.35, 0, 1));
      set(line[i], spot[0] + (ROPE.x - 0.1 - spot[0]) * k * k + Math.sin(k * 6 + clock * 1.6) * 0.012 * Math.min(2, spot[1]), Math.max(0.05, spot[1] * (1 - drop)), spot[2] + (ROPE.z - 0.17 - spot[2]) * k * k); // prettier-ignore
    }
    low(line);
    knot.visible = crew.tied;

    // 숫자 바퀴
    dials(crew.count).forEach((d, i) => (drums[i].rotation.x = -d * (Math.PI / 5) - Math.PI * 0.1));
    crank.rotation.x = -crew.count * Math.PI * 2;

    // 종과 줄
    swing = Math.sin(clock * 15) * crew.bell * 0.5;
    bell.rotation.set(0, 0.5, swing);
    const tug = clerk.state === 'ring' && clerk.hands[1].k > 0.5 ? clerk.hands[1] : null,
      end = tug ? tug.y - 0.12 : 0.56;
    for (let i = 0; i < 8; i++) {
      const k = i / 7;
      set(pull[i], BELL.x + (tug ? (tug.x - BELL.x) * Math.min(1, k * 1.25) : 0) - Math.sin(swing) * 0.17 * (1 - k), BELL.y - 0.1 + (end - BELL.y + 0.1) * k, BELL.z + (tug ? (tug.z - BELL.z) * k : 0)); // prettier-ignore
    }
    cord(pull);

    // 주문서
    slips.forEach((m, i) => {
      const s = crew.slips[i];
      m.visible = !!s && s.state !== 'gone';
      if (!m.visible) return;
      m.material = s.done ? marked : plain;
      m.position.set(s.x, s.y + (s.state === 'table' ? i * 0.0015 : 0), s.z);
      m.rotation.set(
        s.state === 'table' ? 0 : s.a,
        0.3 + (s.state === 'table' ? Math.sin(s.wave) * 0.3 : s.a),
        s.state === 'fall' ? s.a * 0.8 : 0,
      );
    });
    const h = clerk.hands[1],
      stamping = clerk.state === 'stamp' || (h.k > 0.3 && clerk.state !== 'ring' && clerk.state !== 'catch');
    if (stamping && h.k > 0.3) (stamp.position.copy(dolls[1].hands[1]), (stamp.position.y -= 0.03));
    else stamp.position.set(TABLE.x + 0.34, TABLE.y + 0.105, TABLE.z + 0.1);

    // 도시락
    const seated = lunch.bag >= 1;
    box.visible = lunch.wrap < 0.5 && !seated;
    lid.visible = !seated && lunch.wrap < 0.5;
    const away = ['lunch', 'pack'].includes(hero.state) || crew.tied ? 0 : 1, // 급히 일어나며 상자에 내려놓았다
      lap = [SEAT.x, away ? SEAT.y + 0.012 : 0.292, away ? SEAT.z : SEAT.z + 0.17];
    box.position.set(...lap);
    box.rotation.set(0, away ? 0.4 : 0.05, 0);
    const open = 1 - ease(lunch.lid);
    lid.position.set(lap[0] + open * 0.27, lap[1] + 0.042 * (1 - open) - (away ? 0 : 0.0) + Math.sin(open * Math.PI) * 0.08 + open * (away ? 0 : -0.1), lap[2] + open * -0.03); // prettier-ignore
    lid.rotation.set(0, open * 0.5, open * -0.25);
    balls.forEach((b, i) => (b.visible = i < lunch.left - (lunch.held ? 1 : 0)));
    const mouth = hero.body;
    bite.visible = lunch.held;
    if (lunch.held) {
      const at = dolls[0].hands[1];
      bite.position.copy(at);
      bite.position.y += 0.05;
      bite.position.x += (mouth.x - at.x) * 0.25;
      bite.position.z += 0.035;
      bite.scale.setScalar(lunch.bite % 2 ? 0.72 : 1);
    }
    bundle.visible = lunch.wrap >= 0.5 || seated;
    {
      const k = seated ? 1 : lunch.bag,
        a = [SEAT.x, 0.292, SEAT.z + 0.17],
        b = [BAG.x + 0.01, 0.12, BAG.z];
      bundle.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * 0.16, a[2] + (b[2] - a[2]) * k);
      const s = ease(clamp((lunch.wrap - 0.5) * 2, 0, 1));
      bundle.scale.set(seated ? 1 : 0.6 + s * 0.4, seated ? 1 : 0.4 + s * 0.6, seated ? 1 : 0.6 + s * 0.4);
    }
  }
  return { dolls, pose };
}
