// 두 번째 장면에서 움직이는 것들: 오늘 막대와 줄, 숫자판, 주문 단추의 등, 종, 주문서, 도시락, 세 사람.
import * as THREE from 'three';
import { clamp, ease } from '../util.js';
import { fuse } from '../worker/material.js';
import { createBag, createBundle, tray } from './bag.js';
import { dials } from './crew.js';
import { createFigure } from './figure.js';
import { createBar } from './opening-props.js';
import { HINGE } from './product.js';
import { LAYOUTS } from './product-letters.js';
import { drawn } from './surfaces.js';

const BOARDS = 10; // 숫자판 하나에 달린 장의 수
// 굴대에 매달린 장의 각도. 0은 앞의 위, 180도는 앞의 아래다. 뒤에서는 무게 때문에 위아래로 몰리고, 한두 장만 걷혀 올라간다
export const fan = u => {
  if (u < 0) return Math.PI * u; // 앞으로 넘어가는 장
  const t = u / (BOARDS - 1);
  return Math.PI * (t - (Math.sin(Math.PI * 2 * t) / (Math.PI * 2)) * 0.8);
};

const SEGMENTS = 30,
  AROUND = 6;

export async function furnishProduct({ T, M, def, live, own, join, pause, std }) {
  const { BAG, BASKET, BELL, CLEAT, CRANK, ROPE, SEAT, SLOT, TABLE, TODAY } = def.place;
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

  /* 오늘 막대: 긴 널. 앞면에는 바닥 위로 올라온 만큼만 보이고, 나머지는 마루의 틈으로 내려가 있다 */
  const bar = group(),
    LONG = 3,
    W = TODAY.wide;
  block(W, LONG, 0.05, blue, 0, -LONG / 2, 0, bar);
  for (const k of [-1, 1]) block(0.05, LONG, 0.12, blue, k * (W / 2 - 0.025), -LONG / 2, 0.06, bar);
  block(W, 0.05, 0.12, blue, 0, -0.025, 0.06, bar);
  for (const k of [-1, 1]) block(0.12, LONG - 0.1, 0.05, wood, k * (W / 2 - 0.15), -LONG / 2 - 0.05, 0.05, bar);
  for (const y of [0.17, 0.95, 1.73, 2.51]) block(W - 0.14, 0.13, 0.05, wood, 0, -y, 0.085, bar);
  for (const y of [0.17, 0.95, 1.73, 2.51])
    for (const k of [-1, 1]) add(new THREE.SphereGeometry(0.024, 10, 6), brass, k * (W / 2 - 0.15), -y, 0.112, bar);
  const eye = add(new THREE.TorusGeometry(0.045, 0.014, 8, 18), iron, 0, -0.02, 0.13, bar);
  eye.rotation.y = 0.4;
  fuse(bar);
  bar.name = 'today';
  bar.position.set(TODAY.x, 0, 0.05);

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

  /* 숫자판. 앞에는 두 장만 보이지만 뒤에는 열 장이 굴대에 매달려 있다. 마흔 장을 한 덩어리로 그린다 */
  await pause();
  const { strokes, size } = LAYOUTS[def.kind],
    card = strokes.d0,
    axis = card.y + card.h / 2,
    reach = card.h / 2 - 0.02,
    THICK = 0.045,
    CELL = [320, Math.round((320 * card.h) / card.w)],
    sheetW = 2048,
    sheetH = CELL[1] * 2 + 64;
  await document.fonts?.load("900 40px 'Pretendard Black'", '0123456789').catch(() => {});
  const digits = drawn(sheetW, sheetH, (c, w, h) => {
    const [cw, ch] = CELL,
      px = (size / card.w) * cw;
    c.fillStyle = '#b48d62';
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.5;
    c.drawImage(T.g1.image, 0, h - 64, w, 64);
    c.globalAlpha = 1;
    c.font = `900 ${px}px 'Pretendard Black', Pretendard, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = c.measureText('0');
    for (let i = 0; i < BOARDS; i++) {
      const [x, y] = [(i % 5) * cw, Math.floor(i / 5) * ch];
      c.save();
      c.beginPath();
      c.rect(x, y, cw, ch);
      c.clip();
      c.fillStyle = '#15171d';
      c.fillRect(x, y, cw, ch);
      c.fillStyle = '#f2efe8';
      c.fillText(i, x + cw / 2, y + ch / 2 + (up - down) / 2);
      // 손때와 나뭇결
      c.globalAlpha = 0.13;
      c.drawImage(T.g1.image, x, y, cw, ch);
      c.restore();
    }
  }, { repeat: false }); // prettier-ignore
  const boards = [], // { x, w, reach, slot(그림의 자리) }
    corner = new THREE.Vector3(),
    flaps = (() => {
      const total = 4 * BOARDS,
        g = new THREE.BufferGeometry(),
        at = new THREE.BufferAttribute(new Float32Array(total * 72), 3),
        face = new THREE.BufferAttribute(new Float32Array(total * 72), 3),
        uv = [],
        index = [];
      for (let i = 0; i < total; i++) {
        const n = i % BOARDS,
          cell = (digit, u, v) => [((digit % 5) + u) * (CELL[0] / sheetW), 1 - ((Math.floor(digit / 5) + 1 - v) * CELL[1]) / sheetH],
          wood = (u, v) => [u * 0.9, (v * 40 + 12) / sheetH];
        // 앞쪽 겉면: 숫자 n의 위 반쪽. u는 방의 x가 커지는 쪽(앞에서 보면 왼쪽), v는 굴대에서 끝으로
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) uv.push(...cell(n, 1 - u, 0.5 + v / 2)); // prettier-ignore
        // 뒤쪽 겉면: 숫자 n+1의 아래 반쪽. 넘어가면 앞을 본다
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) uv.push(...cell((n + 1) % 10, 1 - u, 0.5 - v / 2)); // prettier-ignore
        for (let k = 0; k < 4; k++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) uv.push(...wood(u, v)); // prettier-ignore
        for (let k = 0; k < 6; k++) {
          const b = i * 24 + k * 4;
          index.push(b, b + 1, b + 2, b, b + 2, b + 3);
        }
      }
      g.setAttribute('position', at);
      g.setAttribute('normal', face);
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      const m = add(
        g,
        own({ map: digits, roughness: 0.55, side: THREE.DoubleSide, emissive: '#e8efff', emissiveMap: digits, emissiveIntensity: 0.14 }),
      );
      m.name = 'flaps';
      m.frustumCulled = false;
      return { at, face };
    })();
  // 겉면 여섯의 꼭짓점: [x쪽, 끝쪽, 두께쪽]
  const SIDES = [
    [[0, 0, -1], [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]],
    [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
    [[0, 1, 0], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]]],
    [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [[-1, 0, 0], [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]]],
    [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]],
  ]; // prettier-ignore
  const shown = [null, null, null, null];
  // place번째 자리(일의 자리부터)의 판을 소수로 적은 숫자 d에 맞춘다
  function flip(place, d) {
    if (shown[place] === d) return;
    shown[place] = d;
    const x = -strokes[`d${3 - place}`].x,
      n = Math.floor(d + 1e-4),
      f = Math.max(0, d - n);
    for (let k = 0; k < BOARDS; k++) {
      const id = place * BOARDS + ((n + k) % BOARDS),
        a = fan(k - f),
        [sin, cos] = [Math.sin(a), Math.cos(a)];
      SIDES.forEach(([[nx, nr, nt], corners], side) =>
        corners.forEach(([u, v, t], c) => {
          const i = id * 24 + side * 4 + c,
            r = 0.02 + v * (reach - 0.02),
            q = (t - 0.5) * THICK;
          corner.set(x + (u - 0.5) * (card.w - 0.02), axis + r * cos - q * sin, HINGE + r * sin + q * cos);
          flaps.at.setXYZ(i, corner.x, corner.y, corner.z);
          flaps.face.setXYZ(i, nx, nr * cos - nt * sin, nr * sin + nt * cos);
        }),
      );
    }
    flaps.at.needsUpdate = flaps.face.needsUpdate = true;
  }
  /* 굴대와, 손잡이에서 굴대를 돌리는 바퀴 둘 */
  const crank = group(),
    hub = group();
  {
    const from = -strokes.d3.x - strokes.d3.w / 2,
      to = -strokes.d0.x + strokes.d0.w / 2,
      wheel = (r, to) => {
        const g = lathe([[0.03, -0.03], [r, -0.03], [r + 0.015, -0.02], [r - 0.02, 0], [r + 0.015, 0.02], [r, 0.03], [0.03, 0.03]], 36); // prettier-ignore
        g.rotateZ(Math.PI / 2);
        return add(g, dark, CRANK.x + 0.24, 0, 0, to);
      },
      axle = new THREE.CylinderGeometry(0.04, 0.04, to - CRANK.x - 0.2, 14);
    axle.rotateZ(Math.PI / 2);
    add(axle, iron, (to + CRANK.x + 0.2) / 2, 0, 0, hub);
    wheel(0.17, hub);
    block(0.02, 0.24, 0.05, brass, CRANK.x + 0.275, 0, 0, hub);
    fuse(hub);
    hub.position.set(0, axis, HINGE);
    const short = new THREE.CylinderGeometry(0.03, 0.03, 0.34, 14);
    short.rotateZ(Math.PI / 2);
    add(short, iron, CRANK.x + 0.15, 0, 0, crank);
    wheel(0.17, crank);
    block(0.02, 0.24, 0.05, brass, CRANK.x + 0.275, 0, 0, crank);
    block(0.035, CRANK.r + 0.07, 0.05, iron, CRANK.x, CRANK.r / 2, 0, crank);
    const grip = new THREE.CylinderGeometry(0.02, 0.02, 0.17, 12);
    grip.rotateZ(Math.PI / 2);
    add(grip, wood, CRANK.x - 0.09, CRANK.r, 0, crank);
    fuse(crank);
    crank.position.set(0, CRANK.y, CRANK.z);
    // 두 바퀴를 잇는 줄
    const loop = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2,
        side = Math.cos(a) > 0;
      loop.push(new THREE.Vector3(CRANK.x + 0.24, axis + Math.sin(a) * 0.17, (side ? CRANK.z : HINGE) + Math.cos(a) * 0.17));
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true, 'catmullrom', 0.2), 90, 0.016, 6, true), rope);
  }

  /* 주문 넣기 단추의 등. 누르면 튀어나온다. 그 아래의 홈통으로 주문서가 떨어진다 */
  const { order } = strokes,
    pad = createBar({ T, live, join }, order, order.w > 5 ? [-2.9, -1, 1, 2.9] : [-1.55, 0, 1.55]);
  pad.position.set(-order.x, order.y + order.h / 2, 0.3);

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
    const old = add(
      leaf.clone(),
      marked,
      BASKET.x + Math.sin(i * 2) * 0.07,
      TABLE.up + 0.12 + i * 0.03,
      BASKET.z + Math.cos(i * 3) * 0.06,
      pile,
    );
    old.rotation.set(0.5 * Math.sin(i * 1.9), i * 1.3, 0.6 * Math.cos(i * 2.3));
  }
  fuse(pile);
  const stamp = group();
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.035, 18), red, 0, -0.045, 0, stamp);
  add(lathe([[0.02, -0.03], [0.014, 0], [0.026, 0.03], [0.02, 0.055], [0, 0.06]], 14), wood, 0, 0, 0, stamp); // prettier-ignore

  /* 도시락: 양은 통에 주먹밥 네 개. 두 개를 남긴다 */
  const box = group(),
    lid = group();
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
  const bundle = createBundle(live, cloth),
    bag = createBag(live, canvas, dark);
  bag.position.set(BAG.x, 0, BAG.z);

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
      top = crew.bar;
    [hero, clerk, counter].forEach((who, i) => dolls[i].pose(who.body, 0));
    bar.position.y = top;
    for (const [i, w] of wheels.entries()) w.rotation.x = (i ? 1 : -1) * crew.bar * 9;

    // 막대에서 두 도르래를 넘는 줄
    const [zA, zB] = [0.2, ROPE.z - 0.115],
      R = 0.103;
    set(over[0], TODAY.x, top + 0.02, 0.19);
    set(over[1], TODAY.x, Math.max(top + 0.05, ROPE.top - 0.3), 0.14);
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

    pad.position.z = 0.3 + crew.push * 0.24;
    // 숫자판과 손잡이
    dials(crew.count + crew.sag).forEach((d, i) => flip(i, d));
    crank.rotation.x = hub.rotation.x = -(crew.count + crew.sag) * Math.PI * 2;

    // 종과 줄
    swing = Math.sin(clock * 15) * crew.bell * 0.5;
    bell.rotation.set(0, 0.5, swing);
    const tug = clerk.state === 'ring' && clerk.hands[1].k > 0.5 ? clerk.hands[1] : null,
      end = tug ? tug.y - 0.12 : TABLE.up + 0.56;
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
