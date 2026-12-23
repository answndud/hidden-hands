// 나무 관절 인형. body.js가 계산한 몸을 그대로 그린다. 어느 부품의 일꾼이든 같은 인형을 쓴다.
// 1은 헬멧 끝까지의 키. 얼굴이 없으므로 헬멧의 챙이 보는 쪽을 알려 준다.
import * as THREE from 'three';
import { clamp } from '../util.js';
import { createToys } from './toys.js';
import { block, brass, fuse, paint, smudge, wood } from './material.js';

const TORSO = 0.25, // 엉덩이에서 어깨까지
  SHOULDER = 0.125,
  ARM = [0.165, 0.165],
  LEG = [0.19, 0.18],
  ANKLE = 0.055,
  DOWN = new THREE.Vector3(0, -1, 0);

const materials = {
  birch: wood('#d9ae76', '#b98850'),
  cloth: paint('#2f6bff', 0.85), // 멜빵바지
  shirt: paint('#24376f', 0.9), // 속에 입은 웃옷. 팔이 몸통과 갈라져 보인다
  worn: paint('#8fb0ff', 1),
  boot: wood('#5a3d2a', '#38271b', { rough: 0.45 }),
  sole: paint('#231a14', 0.9),
  hat: paint('#ffb010', 0.3),
  pin: brass(),
};

const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};
// 깎은 막대. 원점에서 아래로 뻗고, 양 끝이 둥글다
const stick = (length, top, bottom) => {
  const points = [];
  for (let i = 0; i <= 5; i++) points.push([Math.sin((i / 5) * 1.5708) * bottom, -length - Math.cos((i / 5) * 1.5708) * bottom * 0.6]);
  for (let i = 0; i <= 5; i++) points.push([Math.cos((i / 5) * 1.5708) * top, Math.sin((i / 5) * 1.5708) * top * 0.6]);
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)),
    14,
  );
};

// band는 헬멧의 띠 색(담당 부품), size는 [몸통의 굵기, 머리의 크기]
export function createDoll({ band: stripe = '#ffffff', size = [1, 1] } = {}) {
  const group = new THREE.Group(),
    add = (...m) => (group.add(m[0]), m[0]);
  const { birch, cloth, shirt, worn, boot, sole, hat, pin } = materials,
    band = paint(stripe, 0.5);

  /* 윗몸 */
  const torso = add(new THREE.Group());
  const trunk = mesh(
    new THREE.LatheGeometry(
      [[0, -0.05], [0.075, -0.045], [0.1, -0.01], [0.098, 0.08], [0.112, 0.19], [0.1, 0.235], [0.05, 0.262], [0, 0.265]].map(p => new THREE.Vector2(...p)), // prettier-ignore
      20,
    ),
    cloth,
  );
  trunk.scale.set(size[0], 1, 0.8 * size[0]);
  const chest = mesh(
    new THREE.LatheGeometry(
      [[0.1, 0.135], [0.113, 0.15], [0.117, 0.19], [0.104, 0.238], [0.05, 0.266], [0, 0.268]].map(p => new THREE.Vector2(...p)), // prettier-ignore
      20,
    ),
    shirt,
  );
  chest.scale.copy(trunk.scale);
  torso.add(trunk, chest);
  // 가슴받이와 주머니, 어깨를 넘어가는 멜빵, 놋쇠 단추
  const front = 0.082 * size[0];
  torso.add(block(0.125, 0.12, 0.03, 0, 0.145, front, cloth), block(0.062, 0.048, 0.012, 0, 0.13, front + 0.017, worn));
  for (const s of [1, -1]) {
    const strap = mesh(new THREE.TorusGeometry(0.096, 0.013, 6, 20, Math.PI), cloth, s * 0.05, 0.178, 0);
    strap.rotation.y = Math.PI / 2;
    strap.scale.set(0.96 * size[0], 1.02, 1.5);
    torso.add(strap, mesh(new THREE.SphereGeometry(0.012, 8, 6), pin, s * 0.05, 0.188, front + 0.016));
  }
  const yoke = [1, -1].map(() => mesh(new THREE.SphereGeometry(0.056, 14, 10), shirt));
  torso.add(...yoke);

  /* 머리. 헬멧이 절반이다 */
  const head = add(new THREE.Group());
  const skull = mesh(new THREE.SphereGeometry(0.112, 20, 14), birch, 0, 0.1, 0);
  skull.scale.set(1, 1.05, 1);
  // 헬멧은 한 덩어리로 깎는다. 챙이 앞으로 길어 보는 쪽을 알려 준다
  const shell = mesh(
    new THREE.LatheGeometry(
      [[0, 0.158], [0.045, 0.154], [0.09, 0.136], [0.124, 0.104], [0.144, 0.06], [0.151, 0.018], [0.158, 0.006], [0.18, -0.004], [0.183, -0.012], [0.176, -0.016], [0.146, -0.008], [0.138, 0.01], [0.1, 0.02], [0, 0.02]].map(p => new THREE.Vector2(...p)).reverse(), // prettier-ignore
      32,
    ),
    hat,
  );
  const { position: rim } = shell.geometry.attributes;
  for (let i = 0; i < rim.count; i++) {
    const x = rim.getX(i),
      y = rim.getY(i),
      z = rim.getZ(i),
      edge = clamp((Math.hypot(x, z) - 0.15) / 0.033, 0, 1),
      ahead = Math.max(0, z / 0.18) ** 2;
    rim.setXYZ(i, x, y - edge * ahead * 0.022, z * 1.12 + edge * ahead * 0.085);
  }
  shell.geometry.computeVertexNormals();
  shell.position.set(0, 0.122, -0.004);
  // 담당 부품의 색으로 칠한 띠와 양옆의 골
  const ridge = (width, x, material) => {
    const m = mesh(new THREE.TorusGeometry(0.15, width, 8, 28, Math.PI * 0.94), material, x, 0.128, -0.004);
    m.rotation.set(-Math.PI * 0.03, Math.PI / 2, 0, 'YXZ');
    m.scale.set(1.13, 1.05 - Math.abs(x) * 1.6, 1);
    return m;
  };
  const neck = mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.07, 12), birch, 0, 0, 0);
  head.add(skull, neck, shell, ridge(0.018, 0, band), ridge(0.009, 0.055, hat), ridge(0.009, -0.055, hat));
  head.scale.setScalar(size[1]);

  /* 팔다리. 마디마다 황동 핀이 보인다 */
  const limb = (upper, lower, end) => ({ upper: add(upper), lower: add(lower), end: add(end), joint: add(mesh(new THREE.SphereGeometry(0.03, 10, 8), pin)) }); // prettier-ignore
  // 벙어리장갑 같은 손. 엄지만 갈라져 있다
  const hand = () => {
    const g = new THREE.Group(),
      palm = mesh(new THREE.SphereGeometry(0.045, 14, 10), birch, 0, -0.012, 0),
      thumb = mesh(new THREE.SphereGeometry(0.019, 10, 8), birch, 0, -0.004, 0.038);
    palm.scale.set(0.82, 1.18, 1);
    thumb.scale.set(1, 1.5, 1);
    thumb.rotation.x = -0.5;
    return (g.add(palm, thumb), fuse(g));
  };
  const arms = [1, -1].map(() => limb(mesh(stick(ARM[0], 0.05, 0.045), shirt), mesh(stick(ARM[1], 0.033, 0.028), birch), hand()));
  const legs = [1, -1].map(() => {
    const foot = new THREE.Group(),
      shoe = mesh(new THREE.SphereGeometry(0.06, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), boot, 0, -ANKLE, 0.025);
    shoe.scale.set(0.85, 1.25, 1.45);
    const under = mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.016, 18), sole, 0, -ANKLE + 0.008, 0.025);
    under.scale.set(0.9, 1, 1.46);
    foot.add(shoe, under);
    fuse(foot);
    const shin = mesh(stick(LEG[1], 0.05, 0.053), cloth),
      cuff = mesh(new THREE.TorusGeometry(0.05, 0.013, 8, 18), worn, 0, -LEG[1] + 0.035, 0); // 접어 올린 바짓단
    cuff.rotation.x = Math.PI / 2;
    shin.add(cuff);
    const leg = limb(mesh(stick(LEG[0], 0.062, 0.051), cloth), shin, foot);
    leg.joint.scale.setScalar(1.66);
    leg.joint.material = cloth;
    return leg;
  });

  // 발밑의 그늘. 이것이 없으면 떠 보인다
  const shades = [smudge('#2a1608', 0.55, 0.3, 0.3), smudge('#2a1608', 0.55, 0.3, 0.3), smudge('#2a1608', 0.3, 0.75, 0.6)];
  for (const m of shades) {
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.004;
    group.add(m);
  }

  fuse(head);
  fuse(torso, yoke);

  const from = new THREE.Vector3(),
    to = new THREE.Vector3(),
    pole = new THREE.Vector3(),
    way = new THREE.Vector3(),
    knee = new THREE.Vector3(),
    UP = new THREE.Vector3(0, 1, 0);
  // 두 마디를 from에서 to까지 잇는다. pole은 마디가 꺾이는 쪽
  function reach(limb, [a, b]) {
    way.subVectors(to, from);
    const d = clamp(way.length(), 0.04, (a + b) * 0.999);
    way.normalize();
    to.copy(from).addScaledVector(way, d);
    const along = (a * a - b * b + d * d) / (2 * d),
      out = Math.sqrt(Math.max(0, a * a - along * along));
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    knee.copy(from).addScaledVector(way, along).addScaledVector(pole, out);
    limb.upper.position.copy(from);
    limb.upper.quaternion.setFromUnitVectors(DOWN, way.subVectors(knee, from).normalize());
    limb.lower.position.copy(knee);
    limb.lower.quaternion.setFromUnitVectors(DOWN, way.subVectors(to, knee).normalize());
    limb.joint.position.copy(knee);
    limb.end.position.copy(to);
  }

  // face는 손을 짚는 면의 z
  // grounded가 거짓이면 바닥에서 떨어져 있어 그늘을 지운다
  function pose(body, face, grounded = true) {
    const n = body.now,
      hip = body.hip() + body.hop + body.up,
      [left, right] = body.feet,
      ahead = f => (f.x - body.x) * Math.sin(n.turn) + (f.z - body.z) * Math.cos(n.turn),
      swing = clamp(ahead(left) - ahead(right), -0.35, 0.35) * body.gait; // 왼발이 앞서면 +
    torso.position.set(body.x, hip, body.z);
    // 걸을 때는 어깨가 발과 엇갈려 돌고, 든 발 쪽으로 기운다
    torso.rotation.set(
      n.lean + body.gait * 0.1,
      n.turn + swing * 0.7 * (1 - clamp(n.grip, 0, 1)),
      n.roll + (right.y - left.y) * body.gait * 0.7,
      'YXZ',
    );
    yoke.forEach((m, i) => m.position.set((i ? -1 : 1) * 0.085, 0.215 + n.shrug * 0.8, 0));
    torso.updateMatrix();

    // 어깨가 올라가면 목이 파묻힌다
    head.position.set(0, TORSO + 0.012 - Math.max(0, n.shrug) * 0.35, 0).applyMatrix4(torso.matrix);
    head.rotation.set(n.nod, n.turn + n.look, n.roll * 0.6, 'YXZ');

    shades.forEach((m, i) => {
      const at = body.feet[i] ?? body,
        lift = body.hop + (at.y || 0);
      m.position.x = at.x;
      m.position.z = Math.max(face + 0.05, at.z);
      m.position.y = body.up + 0.004;
      m.visible = grounded;
      m.material.opacity = (i < 2 ? 0.55 : 0.3) / (1 + lift * 14);
    });
    arms.forEach((arm, i) => {
      const side = i ? -1 : 1,
        [x, y, z] = i ? [n.rx, n.ry, n.rz] : [n.lx, n.ly, n.lz];
      from.set(side * SHOULDER, 0.205 + n.shrug, 0).applyMatrix4(torso.matrix);
      // 빈손으로 늘어뜨린 팔은 걸음에 맞춰 흔든다
      const loose = clamp((-0.1 - y) / 0.12, 0, 1);
      to.set(side * x, y + Math.abs(swing) * loose * 0.18, z - side * swing * loose * 0.75)
        .applyAxisAngle(UP, n.turn)
        .add(from);
      const grip = clamp(n.grip, 0, 1);
      if (body.hold) way.set(...body.hold[body.swap ? 1 - i : i]);
      else way.set(body.x + side * n.gx * (Math.cos(n.turn) < 0 ? -1 : 1), n.gy + body.hop + body.up, face + 0.045);
      if (grip > 0) to.lerp(way, grip);
      to.y = Math.max(body.up + 0.05, to.y);
      pole.set(side * 0.7, -0.5, -0.6).applyAxisAngle(UP, n.turn);
      reach(arm, ARM);
      arm.end.quaternion.copy(arm.lower.quaternion);
    });
    legs.forEach((leg, i) => {
      const side = i ? -1 : 1,
        foot = body.feet[i];
      from
        .set(side * 0.058, -0.02, 0)
        .applyAxisAngle(UP, n.turn)
        .add(torso.position);
      const lift = body.lift?.[i] ?? 0;
      to.set(foot.x + Math.sin(n.turn) * lift * 0.6, ANKLE + foot.y + lift + body.hop + body.up, foot.z + Math.cos(n.turn) * lift * 0.6);
      pole.set(side * 0.25, 0.1, 1).applyAxisAngle(UP, n.turn);
      reach(leg, LEG);
      leg.end.rotation.set(foot.y * 4, n.turn + side * 0.25, 0, 'YXZ');
    });
    if (body.toy || group.userData.toys) {
      group.userData.toys ??= createToys(group);
      group.userData.toys(body, grips);
    }
  }
  const grips = arms.map(a => a.end.position);
  // 사원증의 사진을 찍을 때 누구인지 알아본다
  group.userData = { band: stripe, size };
  // 손에 든 물건을 놓을 자리
  const palms = at => at.addVectors(arms[0].end.position, arms[1].end.position).multiplyScalar(0.5);
  // head에는 가발을 씌우고, grips는 두 손의 자리(왼손, 오른손)
  return { group, pose, palms, head, grips };
}
