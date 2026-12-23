// 나무 관절 인형. body.js가 계산한 몸을 그대로 그린다. 어느 부품의 일꾼이든 같은 인형을 쓴다.
// 1은 헬멧 끝까지의 키. 얼굴이 없으므로 헬멧의 챙이 보는 쪽을 알려 준다.
import * as THREE from 'three';
import { clamp } from '../util.js';
import { brass, paint, wood } from './material.js';

const TORSO = 0.25, // 엉덩이에서 어깨까지
  SHOULDER = 0.125,
  ARM = [0.165, 0.165],
  LEG = [0.19, 0.18],
  ANKLE = 0.055,
  DOWN = new THREE.Vector3(0, -1, 0);

const materials = {
  birch: wood('#d9ae76', '#b98850'),
  cloth: paint('#1f5eff', 0.95),
  worn: paint('#7ea2f5', 1),
  boot: wood('#4a3527', '#33241a'),
  hat: paint('#ffb300', 0.42),
  band: paint('#ffffff', 0.5),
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
  const { birch, cloth, worn, boot, hat, pin } = materials,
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
  torso.add(trunk, mesh(new THREE.BoxGeometry(0.085, 0.07, 0.012), worn, 0, 0.13, 0.084));
  const yoke = [1, -1].map(() => mesh(new THREE.SphereGeometry(0.056, 14, 10), cloth));
  torso.add(...yoke);

  /* 머리. 헬멧이 절반이다 */
  const head = add(new THREE.Group());
  const skull = mesh(new THREE.SphereGeometry(0.112, 20, 14), birch, 0, 0.1, 0);
  skull.scale.set(1, 1.05, 1);
  const dome = mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 0.125, -0.005);
  dome.scale.set(1, 1.02, 1.12);
  const brim = mesh(new THREE.CylinderGeometry(0.165, 0.168, 0.018, 28), hat, 0, 0.126, 0.0);
  brim.scale.z = 1.1;
  const visor = mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 24), hat, 0, 0.12, 0.13);
  visor.rotation.x = 0.16;
  const crest = mesh(new THREE.TorusGeometry(0.153, 0.017, 6, 24, Math.PI), band, 0, 0.125, -0.005);
  crest.rotation.y = Math.PI / 2;
  crest.scale.set(1.12, 1.02, 1);
  head.add(skull, dome, brim, visor, crest);
  head.scale.setScalar(size[1]);

  /* 팔다리. 마디마다 황동 핀이 보인다 */
  const limb = (upper, lower, end) => ({ upper: add(upper), lower: add(lower), end: add(end), joint: add(mesh(new THREE.SphereGeometry(0.03, 10, 8), pin)) }); // prettier-ignore
  const arms = [1, -1].map(() =>
    limb(
      mesh(stick(ARM[0], 0.05, 0.043), cloth),
      mesh(stick(ARM[1], 0.034, 0.03), birch),
      mesh(new THREE.SphereGeometry(0.052, 14, 10), birch),
    ),
  );
  const legs = [1, -1].map(() => {
    const foot = new THREE.Group(),
      shoe = mesh(new THREE.SphereGeometry(0.06, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), boot, 0, -ANKLE, 0.025);
    shoe.scale.set(0.85, 1.25, 1.45);
    foot.add(shoe);
    const leg = limb(mesh(stick(LEG[0], 0.06, 0.05), cloth), mesh(stick(LEG[1], 0.05, 0.052), cloth), foot);
    leg.joint.scale.setScalar(1.5);
    leg.joint.material = worn; // 닳은 무릎
    return leg;
  });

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
  function pose(body, face) {
    const n = body.now,
      hip = n.y + body.hop;
    torso.position.set(body.x, hip, body.z);
    torso.rotation.set(n.lean, n.turn, n.roll, 'YXZ');
    yoke.forEach((m, i) => m.position.set((i ? -1 : 1) * 0.085, 0.215 + n.shrug * 0.8, 0));
    torso.updateMatrix();

    // 어깨가 올라가면 목이 파묻힌다
    head.position.set(0, TORSO + 0.012 - Math.max(0, n.shrug) * 0.35, 0).applyMatrix4(torso.matrix);
    head.rotation.set(n.nod, n.turn + n.look, n.roll * 0.6, 'YXZ');

    arms.forEach((arm, i) => {
      const side = i ? -1 : 1,
        [x, y, z] = i ? [n.rx, n.ry, n.rz] : [n.lx, n.ly, n.lz];
      from.set(side * SHOULDER, 0.205 + n.shrug, 0).applyMatrix4(torso.matrix);
      to.set(side * x, y, z)
        .applyAxisAngle(UP, n.turn)
        .add(from);
      const grip = clamp(n.grip, 0, 1);
      if (body.hold) way.set(...body.hold[i]);
      else way.set(body.x + side * n.gx * (Math.cos(n.turn) < 0 ? -1 : 1), n.gy + body.hop, face + 0.045);
      if (grip > 0) to.lerp(way, grip);
      to.y = Math.max(0.05, to.y);
      pole.set(side * 0.7, -0.5, -0.6).applyAxisAngle(UP, n.turn);
      reach(arm, ARM);
    });
    legs.forEach((leg, i) => {
      const side = i ? -1 : 1,
        foot = body.feet[i];
      from
        .set(side * 0.058, -0.02, 0)
        .applyAxisAngle(UP, n.turn)
        .add(torso.position);
      to.set(foot.x, ANKLE + foot.y + body.hop, foot.z);
      pole.set(side * 0.25, 0.1, 1).applyAxisAngle(UP, n.turn);
      reach(leg, LEG);
      leg.end.rotation.set(foot.y * 4, n.turn + side * 0.25, 0, 'YXZ');
    });
  }
  // 손에 든 물건을 놓을 자리
  const palms = at => at.addVectors(arms[0].end.position, arms[1].end.position).multiplyScalar(0.5);
  return { group, pose, palms };
}
