// 새 주인공. 큰 머리와 짧은 다리, 깎은 자작나무 몸에 헐렁한 멜빵바지를 입었다. 1은 헬멧 끝까지의 키.
// 앞은 평평하게 깎고 작은 코를 달아 보는 쪽을 알린다. 목, 팔꿈치, 손목, 발목에 나무 관절이 드러난다.
import * as THREE from 'three';
import { clamp, random } from '../util.js';
import { drawn, smudge, star, twill } from './surfaces.js';

export const SIZE = { torso: 0.235, shoulder: 0.118, arm: [0.125, 0.12], leg: [0.12, 0.115], ankle: 0.07, stand: 0.315 };
const UP = new THREE.Vector3(0, 1, 0),
  FLAT = 0.86; // 몸통의 앞뒤 두께

/* ---------- 재료 ---------- */
// 자작나무: 밝은 바탕에 또렷한 결. 옹이는 두지 않는다. 얼굴에 걸리면 입처럼 보인다
const birch = () =>
  drawn(512, 512, (c, w, h) => {
    const r = random(17);
    c.fillStyle = '#efe0c6';
    c.fillRect(0, 0, w, h);
    const line = (x, wave, phase) => {
      c.beginPath();
      for (let y = 0; y <= h; y += 8)
        c.lineTo(x + Math.sin((y / h) * Math.PI * 2 + phase) * wave + Math.sin((y / h) * Math.PI * 4 + phase) * wave * 0.3, y);
      c.stroke();
    };
    for (let i = 0; i < 16; i++) {
      c.strokeStyle = r() < 0.5 ? 'rgb(190 140 84 / 0.16)' : 'rgb(255 248 230 / 0.3)';
      c.lineWidth = 16 + r() * 34;
      line(r() * w, 9, r());
    }
    for (let i = 0; i < 46; i++) {
      c.strokeStyle = `rgb(140 88 42 / ${0.16 + r() * 0.34})`;
      c.lineWidth = 0.8 + r() * r() * 4;
      line((i / 46) * w + r() * 6, 7, 0.6);
    }
    for (let i = 0; i < 700; i++) {
      c.fillStyle = `rgb(120 76 38 / ${0.1 + r() * 0.2})`;
      c.fillRect(r() * w, r() * h, 1.2, 5 + r() * 16);
    }
  });
// 칼로 깎은 자리. 요철로만 쓴다
const gouge = () =>
  drawn(
    128,
    128,
    (c, w, h) => {
      const r = random(8);
      c.scale(0.25, 0.25); // 작게 그려 늘리면 깎은 면의 경계가 저절로 부드러워진다
      w = h = 512;
      c.fillStyle = '#808080';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 190; i++) {
        const [x, y, a, b] = [r() * w, r() * h, 16 + r() * 22, 34 + r() * 50],
          tone = 95 + r() * 80;
        for (const ox of [-w, 0, w])
          for (const oy of [-h, 0, h]) {
            c.save();
            c.translate(x + ox, y + oy);
            c.rotate((i % 5) * 0.12 - 0.24);
            const g = c.createLinearGradient(-a, 0, a, 0);
            g.addColorStop(0, `rgb(${tone} ${tone} ${tone} / 0.9)`);
            g.addColorStop(1, `rgb(${tone + 45} ${tone + 45} ${tone + 45} / 0.9)`);
            c.fillStyle = g;
            c.beginPath();
            c.ellipse(0, 0, a, b, 0, 0, 7);
            c.fill();
            c.restore();
          }
      }
    },
    { color: false },
  );
let kit = null; // 무늬는 인형끼리 나눠 쓴다
function materials({ hat: shell, shirt, star: mark }) {
  kit ??= { cloth: twill(3), grain: birch(), cut: gouge() };
  const std = o => new THREE.MeshStandardMaterial(o),
    { cloth, grain, cut } = kit,
    fabric = (color, times) => {
      const map = cloth.clone();
      map.repeat.set(times, times);
      return std({ color, map, bumpMap: map, bumpScale: 1.2, roughness: 0.96 });
    };
  const hat = drawn(1024, 512, (c, w, h) => {
    const r = random(9);
    c.fillStyle = shell;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 320; i++) {
      c.fillStyle = r() < 0.5 ? 'rgb(150 92 4 / 0.07)' : 'rgb(255 240 170 / 0.12)';
      c.beginPath();
      c.arc(r() * w, r() * h, 2 + r() * 16, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 70; i++) {
      c.strokeStyle = r() < 0.6 ? 'rgb(110 66 6 / 0.4)' : 'rgb(255 248 214 / 0.6)';
      c.lineWidth = 0.7 + r() * 1.8;
      const [x, y] = [r() * w, r() * h];
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 26);
      c.stroke();
    }
    if (!mark) return;
    c.translate(w * 0.36, h * 0.53);
    c.rotate(-0.25);
    c.scale(0.8, 0.9);
    c.fillStyle = '#fff6df';
    star(c, 0, 0, 52);
    c.fill();
    c.fillStyle = '#e2476c';
    star(c, 0, 0, 40);
    c.fill();
  });
  const stitched = (base, edge, extra) =>
    drawn(
      256,
      256,
      (c, w, h) => {
        c.fillStyle = base;
        c.fillRect(0, 0, w, h);
        c.globalCompositeOperation = 'multiply';
        c.drawImage(cloth.image, 0, 0, w, h);
        c.globalCompositeOperation = 'source-over';
        extra?.(c, w, h);
        c.strokeStyle = edge;
        c.lineWidth = 8;
        c.setLineDash([18, 11]);
        c.strokeRect(20, 20, w - 40, h - 40);
      },
      { repeat: false },
    );
  const check = (c, w, h) => {
    c.fillStyle = 'rgb(255 240 210 / 0.6)';
    for (let i = 20; i < w; i += 64) {
      c.fillRect(i, 0, 17, h);
      c.fillRect(0, i, w, 17);
    }
  };
  return {
    birch: std({ color: '#f8efde', map: grain, bumpMap: cut, bumpScale: 1.5, roughness: 0.58 }),
    joint: std({ color: '#d9b483', map: grain, roughness: 0.5 }), // 관절은 한 톤 짙은 나무
    cloth: fabric('#2f6bff', 3),
    shirt: fabric(shirt, 4),
    worn: fabric('#9dbbff', 4),
    pocket: std({ map: stitched('#7fa4ff', '#ffe3a0'), roughness: 0.95 }),
    mended: std({ map: stitched('#d9543a', '#2c2723', check), roughness: 1 }),
    rag: std({ map: stitched('#d9543a', '#f5e6cf', check), roughness: 1, side: THREE.DoubleSide }),
    boot: std({ color: '#7a4526', roughness: 0.45 }),
    sole: std({ color: '#2a1d15', roughness: 0.9 }),
    hat: std({ map: hat, roughness: 0.32 }),
    band: std({ color: '#fbf6ea', roughness: 0.5 }),
    pin: std({ color: '#d2a24a', roughness: 0.3, metalness: 1 }),
  };
}

/* ---------- 모양 ---------- */
const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};
// 모양을 다시 빚은 뒤 이음매가 보이지 않게 법선을 고르게 한다
function reshape(geometry, move) {
  const p = geometry.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    move(v.fromBufferAttribute(p, i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  const n = geometry.attributes.normal,
    same = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(c => Math.round(c * 1e5)).join();
    same.has(k) ? same.get(k).push(i) : same.set(k, [i]);
  }
  for (const list of same.values()) {
    if (list.length < 2) continue;
    v.set(0, 0, 0);
    for (const i of list) v.add(new THREE.Vector3().fromBufferAttribute(n, i));
    v.normalize();
    for (const i of list) n.setXYZ(i, v.x, v.y, v.z);
  }
  return geometry;
}
const smooth = points =>
  new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)))
    .getPoints(points.length * 3)
    .map(p => (p.setX(Math.max(0, p.x)), p));
// 돌려 깎은 것. 이음매는 등 뒤로 돌린다. fold는 천의 주름
const turned = (points, { around = 30, sharp = false, fold } = {}) => {
  if (points[0][1] > points.at(-1)[1]) points = [...points].reverse(); // 아래에서 위로 깎아야 겉이 바깥을 본다
  const g = new THREE.LatheGeometry(sharp ? points.map(([x, y]) => new THREE.Vector2(x, y)) : smooth(points), around);
  g.rotateY(Math.PI);
  return reshape(g, fold ?? (() => {}));
};
// 헐렁한 천: 위아래로 접힌 굵은 주름이 둘레를 따라 비스듬히 흐른다
const crease = (size, seed, from, to) => v => {
  const a = Math.atan2(v.x, v.z),
    k = clamp((v.y - from) / (to - from), 0, 1),
    much = Math.sin(k * Math.PI) ** 0.6,
    d =
      (Math.sin(v.y * 105 + Math.sin(a + seed) * 2.6 + seed) * 0.65 + Math.sin(v.y * 58 - Math.sin(a * 2 + seed) * 1.8) * 0.5) *
      size *
      much,
    r = Math.hypot(v.x, v.z) || 1;
  v.x += (v.x / r) * d;
  v.z += (v.z / r) * d;
};

// 한 번에 만들면 화면이 멈춘다. 부위마다 pause로 쉰다
const LOOK = { hat: '#ffc21a', shirt: '#efe6d2', star: true, patch: true };
export const SHADE = 1; // 그림자만 지는 것들의 층
const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const shapes = {}; // 인형들은 색만 다르고 모양은 같다. 한 번 만든 덩어리를 나눠 쓴다. 키는 무릎에 덧댄 천이 있는가
// 한 몸의 조각을 재료마다 한 덩어리로 합친다. 그릴 것이 예순에서 열셋으로 준다. 돌려주는 것은 { 재료의 이름: 덩어리 }이고,
// shade는 그림자만 지는 온몸의 한 덩어리다. 그림자를 재료마다 따로 그리지 않는다
async function merge(bones, M, pause) {
  const piles = new Map(),
    v = new THREE.Vector3(),
    turn = new THREE.Matrix3();
  for (const [b, bone] of bones.entries()) {
    bone.position.set(0, 0, 0);
    bone.updateMatrixWorld(true);
    const home = bone.matrixWorld.clone().invert(),
      parts = [];
    bone.traverse(m => m.isMesh && parts.push(m));
    for (const m of parts) {
      if (!piles.has(m.material)) piles.set(m.material, { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [], index: [] });
      const pile = piles.get(m.material),
        { attributes: a, index } = m.geometry,
        matrix = home.clone().multiply(m.matrixWorld),
        base = pile.position.length / 3;
      turn.getNormalMatrix(matrix);
      for (let i = 0; i < a.position.count; i++) {
        pile.position.push(...v.fromBufferAttribute(a.position, i).applyMatrix4(matrix).toArray());
        pile.normal.push(...v.fromBufferAttribute(a.normal, i).applyMatrix3(turn).normalize().toArray());
        pile.uv.push(a.uv.getX(i), a.uv.getY(i));
        pile.skinIndex.push(b, 0, 0, 0);
        pile.skinWeight.push(1, 0, 0, 0);
      }
      for (let i = 0; i < index.count; i++) pile.index.push(base + index.getX(i));
      m.geometry.dispose();
    }
    if (b % 4 === 3) await pause();
  }
  const made = {},
    whole = { position: [], skinIndex: [], skinWeight: [], index: [] };
  for (const [name, material] of Object.entries(M)) {
    const pile = piles.get(material);
    if (!pile) continue;
    piles.delete(material);
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['skinWeight', 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(pile[name], size)); // prettier-ignore
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(pile.skinIndex, 4));
    g.setIndex(pile.index);
    made[name] = g;
    const base = whole.position.length / 3;
    for (const i of pile.index) whole.index.push(base + i);
    for (const key of ['position', 'skinIndex', 'skinWeight']) for (const v of pile[key]) whole[key].push(v);
  }
  made.shade = new THREE.BufferGeometry();
  made.shade.setAttribute('position', new THREE.Float32BufferAttribute(whole.position, 3));
  made.shade.setAttribute('skinWeight', new THREE.Float32BufferAttribute(whole.skinWeight, 4));
  made.shade.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(whole.skinIndex, 4));
  made.shade.setIndex(whole.index);
  return made;
}
// 조각마다 뼈를 하나씩 준다
function rig(group, bones, shape, M) {
  const identity = new THREE.Matrix4(),
    skeleton = new THREE.Skeleton(
      bones,
      bones.map(() => identity),
    );
  for (const [name, g] of Object.entries(shape)) {
    const m = new THREE.SkinnedMesh(g, M[name] ?? unseen);
    m.bind(skeleton, identity);
    m.castShadow = name === 'shade';
    if (m.castShadow) m.layers.set(SHADE);
    m.receiveShadow = !m.castShadow;
    m.frustumCulled = false;
    group.add(m);
  }
}

export async function createFigure(pause = () => {}, look = {}) {
  look = { ...LOOK, ...look };
  const M = materials(look),
    group = new THREE.Group(),
    bone = () => {
      const g = new THREE.Group();
      group.add(g);
      return g;
    };
  await pause();
  const shape = await (shapes[look.patch] ??= carve(M, look.patch, pause)),
    // 차례는 carve의 뼈와 같다
    [torso, head] = [bone(), bone()],
    yoke = [bone(), bone()],
    arms = [1, -1].map(() => ({ upper: bone(), lower: bone(), joint: bone(), end: bone(), fist: bone() })),
    legs = [1, -1].map(() => ({ upper: bone(), lower: bone(), end: bone() }));
  rig(group, [torso, head, ...yoke, ...[...arms, ...legs].flatMap(l => Object.values(l))], shape, M);
  const shades = [smudge('#120a05', 0.7, 0.27, 0.34), smudge('#120a05', 0.7, 0.27, 0.34), smudge('#120a05', 0.5, 0.85, 0.7)];
  for (const m of shades) {
    m.rotation.x = -Math.PI / 2;
    group.add(m);
  }

  /* ---------- 자세 ---------- */
  const [from, to, pole, way, bend, ax, az, front] = Array.from({ length: 8 }, () => new THREE.Vector3()),
    basis = new THREE.Matrix4(),
    flat = new THREE.Quaternion();
  function aim(m, a, b) {
    way.subVectors(a, b).normalize();
    ax.crossVectors(way, front).normalize();
    az.crossVectors(ax, way);
    m.position.copy(a);
    m.quaternion.setFromRotationMatrix(basis.makeBasis(ax, way, az));
  }
  function reach(limb, [a, b]) {
    way.subVectors(to, from);
    const d = clamp(way.length(), 0.04, (a + b) * 0.999);
    way.normalize();
    to.copy(from).addScaledVector(way, d);
    const along = (a * a - b * b + d * d) / (2 * d),
      out = Math.sqrt(Math.max(0, a * a - along * along));
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    bend.copy(from).addScaledVector(way, along).addScaledVector(pole, out);
    aim(limb.upper, from, bend);
    aim(limb.lower, bend, to);
    if (limb.joint) {
      limb.joint.position.copy(bend);
      limb.joint.quaternion.copy(limb.lower.quaternion);
    }
    limb.end.position.copy(to);
  }
  // face는 손을 짚는 면의 z
  function pose(body, face) {
    const n = body.now,
      hip = body.hip() + body.hop + body.up,
      [left, right] = body.feet,
      ahead = f => (f.x - body.x) * Math.sin(n.turn) + (f.z - body.z) * Math.cos(n.turn),
      swing = clamp(ahead(left) - ahead(right), -0.35, 0.35) * body.gait;
    torso.position.set(body.x, hip, body.z);
    torso.rotation.set(
      n.lean + body.gait * 0.1,
      n.turn + swing * 0.7 * (1 - clamp(n.grip, 0, 1)),
      n.roll + (right.y - left.y) * body.gait * 0.7,
      'YXZ',
    );
    torso.updateMatrix();
    yoke.forEach((m, i) => {
      m.position.set((i ? -1 : 1) * 0.08, 0.186 + n.shrug * 0.7, 0).applyMatrix4(torso.matrix);
      m.quaternion.copy(torso.quaternion);
    });
    head.position.set(0, SIZE.torso + 0.048 - Math.max(0, n.shrug) * 0.2, 0).applyMatrix4(torso.matrix);
    head.rotation.set(n.nod, n.turn + n.look, n.roll * 0.6 + (body.tip ?? 0), 'YXZ');
    shades.forEach((m, i) => {
      const at = body.feet[i] ?? body,
        lift = body.hop + (at.y || 0);
      m.position.set(at.x, body.up + 0.004 + i * 0.001, Math.max(0.2, at.z + (i < 2 ? 0.02 : 0)));
      m.material.opacity = (i < 2 ? 0.7 : 0.5) / (1 + lift * 12);
    });
    front.set(Math.sin(n.turn), 0.12, Math.cos(n.turn));
    arms.forEach((arm, i) => {
      const side = i ? -1 : 1,
        [x, y, z] = i ? [n.rx, n.ry, n.rz] : [n.lx, n.ly, n.lz];
      from.set(side * SIZE.shoulder, 0.178 + n.shrug, 0).applyMatrix4(torso.matrix);
      to.set(side * x, y, z)
        .applyAxisAngle(UP, n.turn)
        .add(from);
      const grip = clamp(n.grip, 0, 1);
      if (grip > 0) to.lerp(way.set(body.x + side * n.gx * (Math.cos(n.turn) < 0 ? -1 : 1), n.gy + body.hop + body.up, face + 0.044), grip);
      else to.addScaledVector(way.set(Math.sin(n.turn), 0, Math.cos(n.turn)), -side * swing * 0.55); // 걸을 때 팔은 다리와 엇갈린다
      // 줄이나 손잡이처럼 방의 정해진 자리를 잡는다. 손목이 아니라 손바닥이 그 자리에 온다
      const hold = body.hands?.[i];
      if (hold) {
        if (hold.palm) bend.set(hold.x - side * hold.palm * 0.045, hold.y - 0.008, hold.z - 0.01);
        else {
          way.subVectors(hold, from);
          bend.copy(hold).addScaledVector(way, -0.05 / (way.length() || 1));
        }
        to.lerp(bend, hold.k ?? 1);
      }
      pole.set(side * 0.7, -0.5, -0.6).applyAxisAngle(UP, n.turn);
      reach(arm, SIZE.arm);
      const shut = hold && (hold.k ?? 1) > 0.5 && !hold.open;
      arm.fist.position.copy(arm.end.position);
      arm.fist.quaternion.copy(arm.lower.quaternion);
      arm.fist.scale.setScalar(shut ? 1 : 1e-4);
      arm.end.scale.setScalar(shut ? 1e-4 : 1);
      arm.end.quaternion.copy(arm.lower.quaternion);
      if (hold?.palm) {
        // 손목을 젖혀 손바닥으로 밑을 받친다. 손가락은 바깥으로 눕는다. palm이 -1이면 벽을 보고 선 것
        way.set(-side * hold.palm * 0.95, 0, -0.3).normalize();
        ax.set(0, -side * hold.palm, 0);
        az.crossVectors(ax, way);
        flat.setFromRotationMatrix(basis.makeBasis(ax, way, az));
        arm.end.quaternion.slerp(flat, hold.k);
      }
      if (grip > 0) {
        // 손목을 꺾어 손바닥을 판에 붙인다. 손가락은 위로, 등지고 짚을 때는 바깥으로 눕는다
        const behind = Math.cos(n.turn) > 0;
        way
          .set(behind ? side * 0.9 : side * 0.18, 1, 0)
          .normalize()
          .negate();
        ax.set(0, 0, side);
        az.crossVectors(ax, way);
        flat.setFromRotationMatrix(basis.makeBasis(ax, way, az));
        arm.end.quaternion.slerp(flat, grip);
      }
    });
    legs.forEach((leg, i) => {
      const side = i ? -1 : 1,
        foot = body.feet[i];
      from
        .set(side * 0.062, -0.015, 0)
        .applyAxisAngle(UP, n.turn)
        .add(torso.position);
      to.set(foot.x, SIZE.ankle + foot.y + body.hop + body.up, foot.z);
      pole.set(side * 0.15, 0.1, 1).applyAxisAngle(UP, n.turn);
      reach(leg, SIZE.leg);
      leg.end.rotation.set(foot.y * 4 + (body.dangle ?? 0), n.turn + side * 0.22, 0, 'YXZ');
    });
  }
  return { group, pose, materials: Object.values(M), hands: arms.map(a => a.end.position), hip: torso.position };
}
// 몸의 모양을 깎는다
async function carve(M, patched, pause) {
  /* 몸통. 서양배처럼 아래가 넉넉하다 */
  const torso = new THREE.Group(),
    outline = [[0.0, -0.075], [0.07, -0.068], [0.115, -0.035], [0.127, 0.01], [0.122, 0.06], [0.112, 0.12], [0.107, 0.17], [0.094, 0.212], [0.062, 0.24], [0.04, 0.248], [0, 0.25]], // prettier-ignore
    curve = smooth(outline),
    // 높이 y에서 몸의 반지름
    girth = y => {
      for (let i = 1; i < curve.length; i++)
        if (curve[i].y >= y)
          return curve[i - 1].x + ((curve[i].x - curve[i - 1].x) * (y - curve[i - 1].y)) / (curve[i].y - curve[i - 1].y || 1);
      return 0;
    };
  const thin = m => ((m.scale.z = FLAT), m);
  torso.add(thin(mesh(turned([[0, 0], [0.1, 0.004], ...outline.slice(4)], { fold: crease(0.0016, 2, 0.05, 0.24) }), M.shirt)));
  // 멜빵바지의 윗단은 앞이 높고 옆과 뒤가 낮다
  const hem = a => {
    const c = Math.cos(a),
      front = clamp((c - 0.66) / 0.14, 0, 1),
      rear = clamp((-c - 0.6) / 0.3, 0, 1);
    return 0.075 + 0.098 * front * front * (3 - 2 * front) + 0.035 * rear * rear * (3 - 2 * rear);
  };
  const skin = (a, y, off) => {
    const r = girth(y) + off;
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r * FLAT);
  };
  {
    const around = 72,
      rows = 16,
      position = [],
      uv = [],
      index = [],
      bag = crease(0.0036, 1, -0.07, 0.1);
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= around; i++) {
        const a = Math.PI + (i / around) * Math.PI * 2,
          y = -0.0745 + (hem(a) + 0.0745) * (j / rows),
          v = skin(a, y, 0.0075);
        bag(v);
        position.push(v.x, v.y, v.z);
        uv.push(i / around, (y + 0.08) * 1.2);
        if (i < around && j < rows) {
          const k = j * (around + 1) + i;
          index.push(k, k + 1, k + around + 2, k, k + around + 2, k + around + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    torso.add(
      mesh(
        reshape(g, () => {}),
        M.cloth,
      ),
    );
    const seat = mesh(new THREE.SphereGeometry(0.076, 28, 14), M.cloth, 0, -0.058, 0);
    seat.scale.set(1, 0.36, FLAT);
    torso.add(seat);
    const edge = Array.from({ length: 72 }, (_, i) => skin((i / 72) * Math.PI * 2, hem((i / 72) * Math.PI * 2), 0.0065));
    torso.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 110, 0.0062, 6, true), M.worn));
  }
  // 몸에 붙인 천 조각. 가운데 각도 a, 가운데 높이 y
  const sewn = (a, y, w, h, material, off = 0.0125) => {
    const g = new THREE.PlaneGeometry(1, 1, 8, 6);
    return mesh(
      reshape(g, v => {
        const angle = a + (v.x * w) / girth(y);
        v.copy(skin(angle, y + v.y * h, off - 0.004 * (Math.abs(v.x) * 2) ** 6));
      }),
      material,
    );
  };
  torso.add(sewn(0, 0.117, 0.078, 0.06, M.pocket));
  for (const s of [1, -1]) torso.add(sewn(Math.PI + s * 0.5, 0.012, 0.07, 0.066, M.pocket, 0.0135));
  // 뒷주머니에 찔러 넣은 손수건
  {
    const g = new THREE.PlaneGeometry(1, 1, 14, 12);
    reshape(g, v => {
      const [x, y] = [v.x, 0.5 - v.y]; // y는 주머니에서 늘어진 정도
      v.copy(
        skin(
          Math.PI + 0.5 + x * (0.3 + y * 0.22),
          0.05 - y * 0.098 - Math.abs(x) * y * 0.02,
          0.0175 + Math.sin(x * 11 + y) * 0.0035 * (0.4 + y),
        ),
      );
    });
    torso.add(mesh(g, M.rag));
  }
  // 멜빵: 납작한 끈이 가슴에서 어깨를 넘어 등의 윗단까지 옷에 붙어 흐른다
  for (const s of [1, -1]) {
    const line = [],
      lift = 0.0085;
    const on = (x, y, way) => new THREE.Vector3(s * x, y, way * FLAT * Math.sqrt(Math.max(0, girth(y) ** 2 - x * x)));
    for (const y of [0.158, 0.175, 0.193, 0.21, 0.224]) line.push(on(0.052, y, 1));
    line.push(new THREE.Vector3(s * 0.053, 0.2405, 0));
    for (const [x, y] of [[0.052, 0.224], [0.05, 0.208], [0.046, 0.188], [0.041, 0.165], [0.036, 0.14], [0.032, 0.112], [0.03, 0.096]]) line.push(on(x, y, -1)); // prettier-ignore
    const path = new THREE.CatmullRomCurve3(line),
      n = 56,
      position = [],
      uv = [],
      index = [];
    for (let i = 0; i <= n; i++) {
      const p = path.getPointAt(i / n),
        way = path.getTangentAt(i / n),
        out = new THREE.Vector3(p.x * 0.6, Math.max(0, p.y - 0.17) * 1.9, p.z).normalize();
      out.addScaledVector(way, -out.dot(way)).normalize();
      const across = new THREE.Vector3().crossVectors(way, out);
      for (const [a, b] of [
        [-1, 0.1],
        [-0.8, 1],
        [0.8, 1],
        [1, 0.1],
      ]) {
        // prettier-ignore
        const v = p.clone().addScaledVector(across, a * 0.0145).addScaledVector(out, lift * b);
        position.push(v.x, v.y, v.z);
        uv.push(a * 0.05, (i / n) * 0.8);
      }
      if (i < n) for (let k = 0; k < 3; k++) index.push(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k, i * 4 + k + 5, i * 4 + k + 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    const strap = mesh(
      reshape(g, () => {}),
      M.cloth,
    );
    const at = on(0.052, 0.158, 1),
      button = mesh(turned([[0, 0], [0.015, 0], [0.016, 0.004], [0.012, 0.007], [0, 0.0055]], { sharp: true, around: 20 }), M.pin, at.x, at.y, at.z + 0.0085); // prettier-ignore
    button.rotation.set(Math.PI / 2, 0, -s * 0.35);
    torso.add(strap, button);
  }
  // 목: 옷깃, 고리, 공 관절
  const collar = mesh(new THREE.TorusGeometry(0.047, 0.0125, 12, 32), M.shirt, 0, 0.24, 0.002);
  collar.rotation.x = Math.PI / 2 + 0.1;
  torso.add(collar, mesh(turned([[0.04, 0.235], [0.036, 0.256], [0.036, 0.262]], { sharp: true }), M.birch), mesh(new THREE.SphereGeometry(0.036, 24, 16), M.joint, 0, 0.272, 0)); // prettier-ignore
  const yoke = [1, -1].map(() => new THREE.Group().add(mesh(new THREE.SphereGeometry(0.052, 24, 16), M.shirt)));
  torso.add(...yoke);

  await pause();
  /* 머리: 모서리를 굴린 나무토막. 앞을 평평하게 깎고 코와 귀마개를 달았다 */
  const head = new THREE.Group();
  const block = reshape(new THREE.SphereGeometry(1, 44, 30), v => {
    const p = 2.55,
      k = (Math.abs(v.x) ** p + Math.abs(v.y) ** p + Math.abs(v.z) ** p) ** (-1 / p);
    v.multiplyScalar(k);
    const jaw = 1 - 0.13 * clamp(-v.y, 0, 1) ** 1.5;
    v.set(v.x * 0.131 * jaw, v.y * 0.15, v.z * 0.124 * jaw);
    if (v.z > 0.098) v.z = 0.098 + (v.z - 0.098) * 0.3; // 깎아 낸 앞면
    v.y += 0.145;
  });
  head.add(mesh(block, M.birch));
  const nose = mesh(new THREE.SphereGeometry(0.0215, 24, 18), M.joint, 0, 0.103, 0.11);
  nose.scale.set(1, 0.92, 1.05);
  head.add(nose);
  for (const s of [1, -1]) {
    const peg = mesh(turned([[0, 0], [0.026, 0], [0.029, 0.004], [0.029, 0.014], [0.024, 0.019], [0, 0.02]], { sharp: true }), M.joint, s * 0.122, 0.108, -0.006); // prettier-ignore
    peg.rotation.z = (-s * Math.PI) / 2;
    head.add(peg);
  }
  // 헬멧. 옆과 뒤의 테는 좁고 앞챙만 길다
  const rounded = smooth([[0.1505, 0.008], [0.149, 0.03], [0.143, 0.065], [0.127, 0.1], [0.098, 0.128], [0.055, 0.145], [0, 0.15]]).map(p => [p.x, p.y]); // prettier-ignore
  const shell = turned(
    [[0.128, 0.02], [0.143, 0.004], [0.146, -0.006], [0.161, -0.012], [0.166, -0.008], [0.163, -0.002], [0.151, 0.005], ...rounded],
    {
      // prettier-ignore
      around: 56,
      sharp: true,
      fold: v => {
        const edge = clamp((Math.hypot(v.x, v.z) - 0.147) / 0.018, 0, 1),
          ahead = Math.max(0, v.z / 0.166) ** 2;
        v.y -= edge * ahead * 0.014;
        v.z += edge * ahead * 0.052;
      },
    },
  );
  const helmet = new THREE.Group(),
    dome = [[0.15, 0.008], [0.149, 0.03], [0.143, 0.065], [0.127, 0.1], [0.098, 0.128], [0.055, 0.145]], // prettier-ignore
    ridge = (thick, x, material) => {
      const side = dome.filter(([d]) => d > Math.abs(x) + 0.03).map(([d, y]) => new THREE.Vector3(x, y, Math.sqrt(d * d - x * x))),
        top = new THREE.Vector3(x, x ? 0.143 : 0.15, 0),
        line = [...side, top, ...side.map(p => p.clone().setZ(-p.z)).reverse()];
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 36, thick, 8);
      g.attributes.uv.array.fill(0.05); // 별 무늬가 묻지 않게 한다
      return mesh(g, material);
    };
  helmet.add(mesh(shell, M.hat), ridge(0.015, 0, M.band), ridge(0.0075, 0.053, M.hat), ridge(0.0075, -0.053, M.hat));
  helmet.position.set(0, 0.178, -0.003);
  helmet.rotation.x = -0.07; // 조금 젖혀 써서 얼굴이 보인다
  head.add(helmet);

  await pause();
  /* 팔: 걷어 올린 소매, 드러난 팔꿈치, 깎은 팔뚝, 두툼한 손 */
  const ball = size => {
    const g = new THREE.Group(),
      pin = mesh(new THREE.CylinderGeometry(size * 0.34, size * 0.34, size * 2.06, 16), M.pin);
    pin.rotation.z = Math.PI / 2;
    g.add(mesh(new THREE.SphereGeometry(size, 18, 12), M.joint), pin);
    return g;
  };
  const both = (...list) => {
    const g = new THREE.Group();
    g.add(...list);
    return g;
  };
  const [A, B] = SIZE.arm;
  const hand = side => {
    const g = new THREE.Group(),
      palm = reshape(new THREE.SphereGeometry(1, 20, 14), v => {
        const k = (Math.abs(v.x) ** 3 + Math.abs(v.y) ** 3 + Math.abs(v.z) ** 3) ** (-1 / 3);
        v.multiplyScalar(k);
        v.set(v.x * 0.019, v.y * 0.033 - 0.034, v.z * (0.034 - v.y * -0.002));
      });
    g.add(mesh(new THREE.SphereGeometry(0.024, 20, 14), M.joint), mesh(palm, M.birch));
    for (let i = 0; i < 3; i++) {
      const f = mesh(
        new THREE.CapsuleGeometry(0.0125, 0.02, 4, 10),
        M.birch,
        -side * 0.0045,
        -0.073 + Math.abs(i - 1) * 0.004,
        (i - 1) * 0.0225,
      );
      f.rotation.set((i - 1) * -0.09, 0, -side * 0.3);
      g.add(f);
    }
    const thumb = mesh(new THREE.CapsuleGeometry(0.0125, 0.018, 4, 10), M.birch, -side * 0.007, -0.035, 0.039);
    thumb.rotation.set(-0.72, 0, -side * 0.2);
    g.add(thumb);
    return g;
  };
  // 무엇을 쥔 손. 손바닥의 자리(원점에서 아래로 0.05)에 줄이나 손잡이가 지난다
  const fist = side => {
    const g = new THREE.Group(),
      palm = mesh(new THREE.SphereGeometry(1, 16, 12), M.birch, side * 0.006, -0.036, 0);
    palm.scale.set(0.022, 0.032, 0.034);
    g.add(mesh(new THREE.SphereGeometry(0.024, 16, 12), M.joint), palm);
    for (let i = 0; i < 3; i++) {
      const f = mesh(new THREE.CapsuleGeometry(0.0135, 0.022, 4, 10), M.birch, -side * 0.018, -0.052, (i - 1) * 0.0225);
      f.rotation.z = side * 0.35;
      g.add(f);
    }
    const thumb = mesh(new THREE.CapsuleGeometry(0.012, 0.018, 4, 10), M.birch, -side * 0.026, -0.034, 0.026);
    thumb.rotation.x = -1.1;
    g.add(thumb);
    return g;
  };
  const arms = [1, -1].map(side => {
    const sleeve = mesh(turned([[0, 0.05], [0.032, 0.044], [0.05, 0.022], [0.053, -0.01], [0.052, -0.05], [0.055, -0.085], [0.05, -0.096], [0.03, -0.094]], { fold: crease(0.0028, side + 3, -0.095, 0.02) }), M.shirt), // prettier-ignore
      roll = mesh(turned([[0.044, -0.101], [0.056, -0.104], [0.061, -0.094], [0.06, -0.078], [0.053, -0.073]], {}), M.shirt); // prettier-ignore
    const fore = turned([[0.02, -0.012], [0.03, -0.022], [0.034, -0.045], [0.032, -0.075], [0.028, -0.094], [0.0245, -0.097], [0.0245, -0.101], [0.029, -0.104], [0.026, -B + 0.006], [0, -B + 0.004]], { sharp: true, around: 28 }); // prettier-ignore
    return {
      upper: both(sleeve, roll),
      lower: both(mesh(fore, M.birch)),
      joint: ball(0.0335),
      end: hand(side),
      fist: fist(side),
    };
  });

  await pause();
  /* 다리: 통 넓은 바지, 접어 올린 단, 드러난 발목, 뭉툭한 신발 */
  const [C, D] = SIZE.leg,
    knee = 0.063;
  const legs = [1, -1].map(side => {
    const thigh = mesh(turned([[0, 0.05], [0.045, 0.045], [0.068, 0.02], [0.074, -0.02], [0.071, -0.07], [0.067, -0.105], [0.063, -C], [0.05, -C - 0.03], [0, -C - 0.045]], { fold: crease(0.0042, side * 2 + 4, -C - 0.03, 0.02) }), M.cloth), // prettier-ignore
      shin = mesh(turned([[0, 0.045], [0.045, 0.036], [knee, 0], [0.066, -0.03], [0.069, -0.06], [0.066, -0.078], [0.06, -0.055], [0.03, -0.045]], { fold: crease(0.004, side + 7, -0.075, 0.02) }), M.cloth), // prettier-ignore
      cuff = mesh(turned([[0.05, -0.09], [0.069, -0.093], [0.0765, -0.084], [0.076, -0.066], [0.069, -0.058]], {}), M.worn); // prettier-ignore
    const calf = [
      shin,
      cuff,
      mesh(
        turned(
          [
            [0.026, -0.07],
            [0.029, -0.09],
            [0.026, -D],
          ],
          { sharp: true, around: 24 },
        ),
        M.birch,
      ),
    ];
    if (side > 0 && patched) {
      const g = new THREE.PlaneGeometry(0.066, 0.062, 8, 6);
      reshape(g, v => {
        const a = v.x / 0.068 + 0.1,
          r = 0.0735 - 0.004 * (Math.abs(v.x) / 0.033) ** 6;
        v.set(Math.sin(a) * r, v.y - 0.018, Math.cos(a) * r);
      });
      calf.push(mesh(g, M.mended));
    }
    const foot = new THREE.Group(),
      H = SIZE.ankle;
    // 앞코가 둥근 작업화
    const shoe = reshape(new THREE.SphereGeometry(1, 28, 18), v => {
      const front = clamp((v.z + 0.2) / 1.2, 0, 1);
      v.set(v.x * (0.05 + front * 0.008), Math.max(-0.35, v.y) * (0.048 - front * 0.004), v.z * 0.083);
      v.y += 0.0335 - H;
      v.z += 0.03;
    });
    const sole = reshape(new THREE.CylinderGeometry(1, 1, 0.017, 40), v => {
      const front = clamp((v.z + 0.2) / 1.2, 0, 1);
      v.set(v.x * (0.053 + front * 0.009), v.y - H + 0.0085, v.z * 0.088 + 0.03);
    });
    foot.add(mesh(shoe, M.boot), mesh(sole, M.sole));
    foot.add(mesh(turned([[0.034, -0.022], [0.043, -0.012], [0.0455, 0], [0.044, 0.008], [0.039, 0.012], [0.03, 0.009]], { around: 28, sharp: true }), M.boot), mesh(new THREE.SphereGeometry(0.031, 22, 14), M.joint)); // prettier-ignore
    for (let i = 0; i < 3; i++) {
      const z = 0.053 + i * 0.0135,
        k = (z - 0.03) / 0.083,
        top = 0.0335 - H + Math.sqrt(1 - k * k) * (0.048 - clamp((k + 0.2) / 1.2, 0, 1) * 0.004);
      const lace = mesh(new THREE.CapsuleGeometry(0.0034, 0.032 - i * 0.004, 4, 8), M.band, 0, top, z);
      lace.rotation.z = Math.PI / 2 + (i % 2 ? 0.16 : -0.16);
      foot.add(lace);
    }
    return { upper: both(thigh), lower: both(...calf), end: foot };
  });

  await pause();
  torso.remove(...yoke);
  return merge([torso, head, ...yoke, ...[...arms, ...legs].flatMap(l => Object.values(l))], M, pause);
}
