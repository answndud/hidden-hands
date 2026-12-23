// 크게 보여도 견디는 나무 관절 인형. body.js가 계산한 몸을 그대로 그린다. 1은 헬멧 끝까지의 키.
// 얼굴이 없으므로 헬멧의 챙이 보는 쪽을 알려 준다. 주인공의 표식은 헬멧의 별 스티커와 무릎의 기운 자국이다.
import * as THREE from 'three';
import { clamp, random } from '../util.js';
import { fuse } from '../worker/material.js';
import { drawn, grain, smudge, star, twill } from './surfaces.js';

const TORSO = 0.25, // 엉덩이에서 어깨까지
  SHOULDER = 0.122,
  ARM = [0.165, 0.165],
  LEG = [0.19, 0.18],
  ANKLE = 0.055,
  DOWN = new THREE.Vector3(0, -1, 0),
  UP = new THREE.Vector3(0, 1, 0);

function materials() {
  const wood = grain(11, { rings: 34 }),
    cloth = twill(3),
    std = o => new THREE.MeshStandardMaterial(o),
    denim = (color, times) => {
      const map = cloth.clone();
      map.repeat.set(times, times);
      return std({ color, map, bumpMap: map, bumpScale: 1.4, roughness: 0.95 });
    };
  // 헬멧: 바랜 노랑, 긁힌 자국, 아이가 붙인 별
  const hat = drawn(1024, 512, (c, w, h) => {
    const r = random(9);
    c.fillStyle = '#f2a516';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      c.fillStyle = r() < 0.5 ? 'rgb(120 66 4 / 0.09)' : 'rgb(255 226 130 / 0.12)';
      c.beginPath();
      c.arc(r() * w, r() * h, 2 + r() * 16, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = r() < 0.6 ? 'rgb(94 50 6 / 0.4)' : 'rgb(255 240 190 / 0.5)';
      c.lineWidth = 0.7 + r() * 1.8;
      const x = r() * w,
        y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 70, y + (r() - 0.5) * 30);
      c.stroke();
    }
    c.save();
    c.translate(w * 0.865, h * 0.47);
    c.rotate(0.3);
    c.scale(0.82, 1);
    c.fillStyle = '#fff6df';
    star(c, 0, 0, 47);
    c.fill();
    c.fillStyle = '#e2587a';
    star(c, 0, 0, 37);
    c.fill();
    c.restore();
  });
  const pocket = drawn(
    256,
    256,
    (c, w, h) => {
      c.fillStyle = '#6d97ee';
      c.fillRect(0, 0, w, h);
      c.drawImage(cloth.image, 0, 0, 256, 256);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = '#5b86ea';
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = '#f0d9a2';
      c.lineWidth = 6;
      c.setLineDash([15, 9]);
      c.strokeRect(18, 18, w - 36, h - 36);
      c.beginPath();
      c.moveTo(18, 66);
      c.lineTo(w - 18, 66);
      c.stroke();
    },
    { repeat: false },
  );
  const mended = drawn(
    128,
    128,
    (c, w, h) => {
      c.fillStyle = '#c8553d';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgb(255 240 210 / 0.55)';
      for (let i = 0; i < w; i += 32) {
        c.fillRect(i, 0, 9, h);
        c.fillRect(0, i, w, 9);
      }
      c.strokeStyle = '#2c2723';
      c.lineWidth = 6;
      c.setLineDash([12, 12]);
      c.strokeRect(9, 9, w - 18, h - 18);
    },
    { repeat: false },
  );
  return {
    birch: std({ color: '#d8a469', map: wood, bumpMap: wood, bumpScale: 0.8, roughness: 0.5 }),
    cloth: denim('#2f6bff', 4),
    shirt: denim('#d9d2c2', 5), // 속에 입은 웃옷. 파란 멜빵바지와 갈라져 보인다
    worn: denim('#86a9f5', 5),
    pocket: std({ map: pocket, roughness: 0.95 }),
    mended: std({ map: mended, roughness: 1 }),
    boot: std({ color: '#6b4128', map: wood, roughness: 0.42 }),
    sole: std({ color: '#241a14', roughness: 0.9 }),
    hat: std({ map: hat, roughness: 0.34 }),
    band: std({ color: '#f4efe4', roughness: 0.5 }),
    pin: std({ color: '#c99a45', roughness: 0.3, metalness: 1 }),
  };
}

const lathe = (points, around = 32) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), around); // prettier-ignore
// 깎은 막대. 원점에서 아래로 뻗고, 관절에 가까운 곳에 홈이 있다
const stick = (length, top, bottom, groove = 0) => {
  const points = [];
  for (let i = 0; i <= 7; i++) points.push([Math.sin((i / 7) * 1.5708) * bottom, -length - Math.cos((i / 7) * 1.5708) * bottom * 0.6]);
  if (groove) for (const [k, y] of [[1, 0.018], [0.84, 0.022], [0.84, 0.027], [1.02, 0.031]]) points.push([bottom * k, -length + y]); // prettier-ignore
  for (let i = 1; i < 6; i++) {
    const k = i / 6;
    points.push([bottom + (top - bottom) * k + Math.sin(k * Math.PI) * 0.003, -length + 0.034 + (length - 0.034) * k]);
  }
  for (let i = 0; i <= 7; i++) points.push([Math.cos((i / 7) * 1.5708) * top, Math.sin((i / 7) * 1.5708) * top * 0.6]);
  return lathe(points, 24);
};
const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};

export function createDoll() {
  const M = materials(),
    group = new THREE.Group(),
    add = m => (group.add(m), m);

  /* 윗몸 */
  const torso = add(new THREE.Group()),
    trunk = mesh(lathe([[0, -0.055], [0.07, -0.05], [0.099, -0.02], [0.102, 0.015], [0.095, 0.05], [0.1, 0.11], [0.112, 0.17], [0.113, 0.2], [0.1, 0.238], [0.052, 0.262], [0, 0.266]]), M.cloth), // prettier-ignore
    chest = mesh(lathe([[0.1, 0.13], [0.115, 0.145], [0.1185, 0.19], [0.112, 0.222], [0.094, 0.246], [0.05, 0.268], [0.046, 0.282], [0, 0.284]]), M.shirt); // prettier-ignore
  trunk.scale.z = chest.scale.z = 0.8;
  const belt = mesh(new THREE.TorusGeometry(0.099, 0.008, 8, 36), M.worn, 0, 0.048, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.y = 0.8;
  torso.add(trunk, chest, belt);
  // 가슴받이는 몸의 둥근 면을 따라 휜다
  const bib = (w, h, y, radius, material) => {
    const g = new THREE.CylinderGeometry(radius, radius, h, 14, 4, true, -w / 2 / radius, w / radius);
    const m = mesh(g, material, 0, y, 0);
    m.scale.z = 0.8;
    return m;
  };
  torso.add(bib(0.135, 0.12, 0.148, 0.1255, M.cloth), bib(0.07, 0.056, 0.14, 0.1295, M.pocket));
  for (const s of [1, -1]) {
    // 멜빵은 가슴에서 어깨를 넘어 등까지 몸의 곡면을 따라간다
    const x = s * 0.053,
      over = [[0.123, 0.196], [0.122, 0.21], [0.115, 0.226], [0.097, 0.25], [0.068, 0.267]], // prettier-ignore
      side = way => over.map(([r, y]) => new THREE.Vector3(x, y + 0.003, way * (0.8 * Math.sqrt(Math.max(0, r * r - x * x)) + 0.003))),
      strap = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...side(1), new THREE.Vector3(x, 0.274, 0), ...side(-1).reverse(), new THREE.Vector3(x * 0.8, 0.12, -0.088)]), 36, 0.0115, 8), M.cloth); // prettier-ignore
    const button = mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.008, 16), M.pin, s * 0.05, 0.194, 0.101);
    button.rotation.x = Math.PI / 2 - 0.15;
    torso.add(strap, button);
  }
  const yoke = [1, -1].map(() => mesh(new THREE.SphereGeometry(0.055, 20, 14), M.shirt));
  torso.add(...yoke);

  /* 머리 */
  const head = add(new THREE.Group()),
    // 턱이 갸름한 달걀 모양. 헬멧 아래로 얼굴이 절반쯤 드러난다
    skull = mesh(lathe([[0, -0.006], [0.036, -0.002], [0.064, 0.016], [0.084, 0.046], [0.095, 0.085], [0.097, 0.12], [0.088, 0.155], [0, 0.2]], 40), M.birch); // prettier-ignore
  // 목은 몸통에 붙어 있고, 머리는 그 위에서 돈다. 깎은 나무 고리 하나로 이어진 티를 낸다
  const neck = mesh(lathe([[0.046, 0.258], [0.041, 0.285], [0.037, 0.298], [0.037, 0.304], [0.045, 0.31], [0.045, 0.318], [0.036, 0.325], [0.034, 0.352]], 24), M.birch), // prettier-ignore
    collar = mesh(new THREE.TorusGeometry(0.05, 0.0105, 10, 28), M.shirt, 0, 0.272, 0);
  collar.rotation.x = Math.PI / 2 + 0.12;
  torso.add(neck, collar);
  const shell = mesh(
    lathe([[0.1, 0.018], [0.138, 0.01], [0.147, -0.006], [0.176, -0.015], [0.184, -0.011], [0.182, -0.003], [0.16, 0.007], [0.152, 0.019], [0.148, 0.05], [0.136, 0.085], [0.114, 0.118], [0.08, 0.142], [0.04, 0.155], [0, 0.159]], 64), // prettier-ignore
    M.hat,
  );
  const { position: rim } = shell.geometry.attributes;
  for (let i = 0; i < rim.count; i++) {
    const [x, y, z] = [rim.getX(i), rim.getY(i), rim.getZ(i)],
      edge = clamp((Math.hypot(x, z) - 0.15) / 0.034, 0, 1),
      ahead = Math.max(0, z / 0.18) ** 2;
    rim.setXYZ(i, x, y - edge * ahead * 0.024, z * 1.12 + edge * ahead * 0.085);
  }
  shell.geometry.computeVertexNormals();
  shell.position.set(0, 0.122, -0.004);
  const ridge = (thick, x, material, lift = 0) => {
    const m = mesh(new THREE.TorusGeometry(0.15, thick, 10, 40, Math.PI * 0.94), material, x, 0.128 + lift, -0.004);
    m.rotation.set(-Math.PI * 0.03, Math.PI / 2, 0, 'YXZ');
    m.scale.set(1.13, 1.05 - Math.abs(x) * 1.6, 1);
    return m;
  };
  // 턱끈
  const strap = mesh(new THREE.TorusGeometry(0.0985, 0.0048, 6, 30, Math.PI), M.sole, 0, 0.1, 0.012);
  strap.rotation.z = Math.PI;
  strap.scale.y = 1.02;
  const helmet = new THREE.Group();
  helmet.add(shell, ridge(0.017, 0, M.band), ridge(0.008, 0.056, M.hat), ridge(0.008, -0.056, M.hat));
  helmet.scale.setScalar(0.76);
  helmet.position.y = 0.036;
  head.add(skull, helmet, strap);
  head.scale.setScalar(1.13); // 머리가 조금 커야 귀엽다

  /* 팔다리 */
  const knuckle = (size, material = M.pin) => {
    const g = new THREE.Group(),
      pin = mesh(new THREE.CylinderGeometry(size * 0.36, size * 0.36, size * 2.08, 14), M.pin);
    pin.rotation.z = Math.PI / 2;
    g.add(mesh(new THREE.SphereGeometry(size, 18, 12), material), pin);
    return g;
  };
  const hand = side => {
    const g = new THREE.Group(),
      palm = mesh(new THREE.SphereGeometry(0.036, 18, 14), M.birch, 0, -0.012, 0),
      cuff = mesh(
        lathe(
          [
            [0.03, -0.004],
            [0.034, 0.002],
            [0.034, 0.01],
            [0.029, 0.016],
          ],
          20,
        ),
        M.birch,
      );
    palm.scale.set(0.72, 1.05, 1.05);
    g.add(cuff, palm);
    // 뭉툭한 손가락 셋과 엄지
    for (let i = 0; i < 3; i++) {
      const f = mesh(
        new THREE.CapsuleGeometry(0.0118, 0.028, 5, 12),
        M.birch,
        -side * 0.006,
        -0.05 + Math.abs(i - 1) * 0.005,
        (i - 1) * 0.0235,
      );
      f.rotation.set((i - 1) * -0.1, 0, -side * 0.28);
      g.add(f);
    }
    const thumb = mesh(new THREE.CapsuleGeometry(0.0125, 0.02, 5, 12), M.birch, -side * 0.012, -0.014, 0.039);
    thumb.rotation.set(-0.75, 0, -side * 0.3);
    g.add(thumb);
    return g;
  };
  const arms = [1, -1].map(side => {
    const upper = mesh(stick(ARM[0], 0.046, 0.044), M.shirt),
      roll = mesh(new THREE.TorusGeometry(0.041, 0.0105, 10, 26), M.shirt, 0, -ARM[0] + 0.03, 0); // 걷어 올린 소매
    roll.rotation.x = Math.PI / 2;
    const sleeve = new THREE.Group();
    sleeve.add(upper, roll);
    return {
      upper: add(sleeve),
      lower: add(mesh(stick(ARM[1] - 0.012, 0.031, 0.026, 1), M.birch)),
      joint: add(knuckle(0.031, M.birch)),
      end: add(hand(side)),
    };
  });
  const legs = [1, -1].map(side => {
    const foot = new THREE.Group(),
      shoe = mesh(new THREE.SphereGeometry(0.06, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.boot, 0, -ANKLE + 0.012, 0.027),
      ankle = mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.05, 20), M.boot, 0, -0.012, 0),
      sole = mesh(new THREE.CylinderGeometry(0.063, 0.063, 0.016, 28), M.sole, 0, -ANKLE + 0.008, 0.027);
    shoe.scale.set(0.86, 1.02, 1.45);
    sole.scale.set(0.9, 1, 1.48);
    foot.add(shoe, ankle, sole);
    for (let i = 0; i < 3; i++) {
      const lace = mesh(new THREE.CapsuleGeometry(0.0034, 0.034, 3, 6), M.band, 0, -0.001 - i * 0.0105, 0.052 + i * 0.0155);
      lace.rotation.z = Math.PI / 2;
      foot.add(lace);
    }
    const thigh = mesh(stick(LEG[0], 0.06, 0.05), M.cloth),
      shin = mesh(stick(LEG[1] - 0.03, 0.049, 0.053), M.cloth),
      cuff = mesh(new THREE.TorusGeometry(0.051, 0.0125, 10, 28), M.worn, 0, -LEG[1] + 0.045, 0); // 접어 올린 바짓단
    cuff.rotation.x = Math.PI / 2;
    const calf = new THREE.Group();
    calf.add(shin, cuff);
    if (side > 0) {
      // 무릎을 기운 자국
      const p = mesh(new THREE.CylinderGeometry(0.0535, 0.0535, 0.062, 10, 1, true, -0.6, 1.2), M.mended, 0, -0.018, 0);
      p.rotation.y = 0.12;
      calf.add(p);
    }
    return { upper: add(thigh), lower: add(calf), joint: add(mesh(new THREE.SphereGeometry(0.0505, 20, 14), M.cloth)), end: add(foot) };
  });

  fuse(torso, yoke);
  fuse(head);
  for (const limb of [...arms, ...legs]) for (const g of Object.values(limb)) if (g.isGroup) fuse(g);

  const shades = [smudge('#120a05', 0.7, 0.27, 0.32), smudge('#120a05', 0.7, 0.27, 0.32), smudge('#120a05', 0.5, 0.85, 0.7)];
  for (const m of shades) {
    m.rotation.x = -Math.PI / 2;
    group.add(m);
  }

  const [from, to, pole, way, knee, ax, az] = Array.from({ length: 7 }, () => new THREE.Vector3()),
    basis = new THREE.Matrix4();
  // 마디의 +z가 늘 front를 보게 세운다. 옷의 무늬와 무릎의 천이 돌아가지 않는다
  function aim(m, a, b, front) {
    way.subVectors(a, b).normalize();
    ax.crossVectors(way, front).normalize();
    az.crossVectors(ax, way);
    m.position.copy(a);
    m.quaternion.setFromRotationMatrix(basis.makeBasis(ax, way, az));
  }
  const front = new THREE.Vector3();
  function reach(limb, [a, b]) {
    way.subVectors(to, from);
    const d = clamp(way.length(), 0.04, (a + b) * 0.999);
    way.normalize();
    to.copy(from).addScaledVector(way, d);
    const along = (a * a - b * b + d * d) / (2 * d),
      out = Math.sqrt(Math.max(0, a * a - along * along));
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    knee.copy(from).addScaledVector(way, along).addScaledVector(pole, out);
    aim(limb.upper, from, knee, front);
    aim(limb.lower, knee, to, front);
    limb.joint.position.copy(knee);
    limb.joint.quaternion.copy(limb.lower.quaternion);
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
    yoke.forEach((m, i) => m.position.set((i ? -1 : 1) * 0.085, 0.213 + n.shrug * 0.8, 0));
    torso.updateMatrix();
    head.position.set(0, TORSO + 0.08 - Math.max(0, n.shrug) * 0.22, 0).applyMatrix4(torso.matrix);
    head.rotation.set(n.nod, n.turn + n.look, n.roll * 0.6 + (body.tip ?? 0), 'YXZ');

    shades.forEach((m, i) => {
      const at = body.feet[i] ?? body,
        lift = body.hop + (at.y || 0);
      m.position.set(at.x, body.up + 0.004 + i * 0.001, Math.max(0.2, at.z));
      m.material.opacity = (i < 2 ? 0.7 : 0.5 + (0.4 - Math.min(0.4, hip))) / (1 + lift * 12);
    });
    front.set(Math.sin(n.turn), 0.12, Math.cos(n.turn));
    arms.forEach((arm, i) => {
      const side = i ? -1 : 1,
        [x, y, z] = i ? [n.rx, n.ry, n.rz] : [n.lx, n.ly, n.lz];
      from.set(side * SHOULDER, 0.203 + n.shrug, 0).applyMatrix4(torso.matrix);
      const loose = clamp((-0.1 - y) / 0.12, 0, 1);
      to.set(side * x, y + Math.abs(swing) * loose * 0.18, z - side * swing * loose * 0.75)
        .applyAxisAngle(UP, n.turn)
        .add(from);
      const grip = clamp(n.grip, 0, 1);
      if (grip > 0) to.lerp(way.set(body.x + side * n.gx * (Math.cos(n.turn) < 0 ? -1 : 1), n.gy + body.hop + body.up, face + 0.03), grip);
      to.y = Math.max(body.up + 0.045, to.y);
      pole.set(side * 0.7, -0.5, -0.6).applyAxisAngle(UP, n.turn);
      reach(arm, ARM);
      // 짚은 손은 손바닥이 눕고, 빈손은 팔을 따라간다
      arm.end.quaternion.copy(arm.lower.quaternion);
      if (grip > 0.5) arm.end.rotateX(-0.9 * grip * (Math.cos(n.turn) < 0 ? 1 : -0.4));
    });
    legs.forEach((leg, i) => {
      const side = i ? -1 : 1,
        foot = body.feet[i];
      from
        .set(side * 0.056, -0.02, 0)
        .applyAxisAngle(UP, n.turn)
        .add(torso.position);
      const lift = body.lift?.[i] ?? 0;
      to.set(foot.x + Math.sin(n.turn) * lift * 0.6, ANKLE + foot.y + lift + body.hop + body.up, foot.z + Math.cos(n.turn) * lift * 0.6);
      pole.set(side * 0.25, 0.1, 1).applyAxisAngle(UP, n.turn);
      reach(leg, LEG);
      // 앉아서 다리를 뻗으면 발끝이 들린다
      leg.end.rotation.set(foot.y * 4 - clamp((0.2 - n.y) * 6, 0, 0.75) * clamp(n.ahead * 6, 0, 1), n.turn + side * 0.25, 0, 'YXZ');
    });
  }
  return { group, pose, materials: Object.values(M), hands: arms.map(a => a.end.position) };
}
