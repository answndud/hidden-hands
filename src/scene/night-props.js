// 마지막 장면에서 움직이는 것들: 단추의 뒤, 벽의 그림, 짐을 챙긴 네 사람.
import { createBag, createBundle } from './bag.js';
import { createFigure } from './figure.js';
import { faceAt } from './hero.js';
import { BAG, BULB } from './night.js';
import { DRAWING } from './workshop.js';
import { createBack, createTally } from './workshop-props.js';
import { PICTURES } from './price-props.js';
import { crayon, drawn, smudge } from './surfaces.js';
import { clamp, ease } from '../util.js';

const CELLS = 4, // 네 번 접는다: 가로, 세로, 가로, 세로
  AXES = [0, 1, 0, 1];

// 접히는 종이. 앞은 크레용 그림이고 뒤는 빈 종이다
function createDrawing({ THREE, own, live }) {
  const g = new THREE.Group(),
    geometry = new THREE.PlaneGeometry(DRAWING.w, DRAWING.h, CELLS, CELLS).toNonIndexed(),
    flat = geometry.attributes.position.clone(),
    p = geometry.attributes.position,
    map = crayon(),
    front = own({ map, roughness: 0.95 }),
    back = own({ color: '#e6dcc6', roughness: 0.95, side: THREE.BackSide });
  for (const m of [front, back]) {
    const mesh = new THREE.Mesh(geometry, m);
    mesh.castShadow = m === front;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  front.shadowSide = THREE.DoubleSide;
  live.add(g);
  let was = 0;
  function fold(amount) {
    if (amount === was) return;
    was = amount;
    for (let i = 0; i < p.count; i += 6) {
      // 칸 하나는 통째로 접히므로 어느 쪽인지는 칸의 가운데로 정한다
      const cell = Array.from({ length: 6 }, (_, k) => [flat.getX(i + k), flat.getY(i + k), 0]),
        half = [DRAWING.w / 2, DRAWING.h / 2];
      AXES.forEach((axis, n) => {
        const k = ease(clamp(amount * AXES.length - n, 0, 1)),
          mid = cell.reduce((s, v) => s + v[axis], 0) / 6;
        if (!k) return;
        const turn = k * Math.PI * 0.985,
          [s, c] = [Math.sin(turn), Math.cos(turn)];
        for (const v of cell) {
          if (mid > 0) [v[axis], v[2]] = [v[axis] * c - v[2] * s, v[axis] * s + v[2] * c + 0.003 * k];
          v[axis] += (half[axis] / 2) * k;
        }
        half[axis] /= 2;
      });
      cell.forEach((v, k) => p.setXYZ(i + k, ...v));
    }
    p.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { g, fold };
}

export async function furnishNight(kit) {
  const { THREE, T, live, pause, own, join } = kit,
    tally = createTally(kit),
    box = createBack(kit),
    picture = createDrawing(kit);
  await pause();

  const dark = own({ color: '#5b3b26', map: T.g1, roughness: 0.6 }),
    canvas = color => own({ color, map: T.weave, roughness: 1 }),
    cloth = canvas('#b84a3c');
  // 주인공의 가방. 파업 때 접어 넣은 집 그림이 아직 꽂혀 있다
  const bag = createBag(live, canvas('#8a7a55'), dark, true),
    house = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.208, 0.008),
      own({
        roughness: 0.95,
        map: drawn(256, 205, (c, w, h) => {
          c.fillStyle = '#fbf6ea';
          c.fillRect(0, 0, w, h);
          c.lineWidth = 7;
          c.lineCap = c.lineJoin = 'round';
          c.strokeStyle = '#4a3a30';
          PICTURES[3](c);
        }, { repeat: false }),
      }),
    ); // prettier-ignore
  house.position.set(-0.05, 0.225, -0.045);
  house.rotation.set(-0.12, 0, 0.14);
  house.castShadow = house.receiveShadow = true;
  bag.add(house);
  // 아침에 싸 온 도시락을 남겨서 가져간다
  const left = createBundle(bag, cloth);
  left.position.set(0.07, 0.115, 0.01);
  left.scale.setScalar(0.8);
  // 동료들의 짐: 등짐, 손가방, 도시락 보자기
  const pack = createBag(live, canvas('#5d6f5a'), dark),
    grip = createBag(live, canvas('#a5763f'), dark, true),
    lunch = createBundle(live, cloth);
  lunch.scale.setScalar(0.85);
  await pause();

  const dolls = [await createFigure(pause)];
  for (const [hat, shirt] of [['#f3efe4', '#b9c6b4'], ['#7f9a78', '#d8bfa4'], ['#f08a3c', '#dccb9a']]) dolls.push(await createFigure(pause, { hat, shirt, star: false, patch: false })); // prettier-ignore
  for (const d of dolls) (live.add(d.group), join(d.materials));

  // 등의 둘레가 뿌옇게 밝다
  const glow = [
    smudge('#ffd79a', 0, 1.5, 1.5, { polygonOffset: false, blending: THREE.AdditiveBlending }),
    smudge('#fff0cf', 0, 0.42, 0.42, { polygonOffset: false, blending: THREE.AdditiveBlending }),
  ];
  for (const m of glow) (m.position.set(BULB.at[0], BULB.at[1] - 0.06, BULB.at[2] + 0.32), live.add(m));

  const swing = dolls.map(() => 0);
  // 손에 든 짐. 걸으면 조금 흔들린다
  function carried(thing, doll, hand, body, i, clock, long, size) {
    const at = doll.hands[hand],
      speed = Math.hypot(body.vx, body.vz);
    swing[i] += (Math.sin(clock * 9) * Math.min(1, speed) * 0.12 - swing[i]) * 0.2;
    thing.scale.setScalar(size);
    thing.position.set(at.x, Math.max(0.01, at.y - 0.035 - long * size), at.z);
    thing.rotation.set(swing[i], body.now.turn + Math.PI / 2, 0, 'YXZ');
  }

  return {
    dolls,
    pose(night, dt, clock) {
      const { hero, pals } = night,
        face = faceAt(night.depth),
        p = night.picture;
      box.position.z = face;
      box.position.x = Math.sin(clock * 71) * 0.004 * night.shake;
      tally(night.count ?? 0);
      dolls.forEach((d, i) => {
        const who = i ? pals[i - 1] : hero;
        d.group.visible = who.state !== 'gone';
        if (d.group.visible) d.pose(who.body, face);
      });

      /* 그림 */
      const { body } = hero,
        s = Math.sin(body.now.turn),
        c = Math.cos(body.now.turn);
      picture.fold(p.fold);
      if (p.kept) {
        // 가슴 주머니 위로 접은 모서리가 보인다
        const ahead = 0.112 + Math.sin(body.now.lean) * 0.15;
        picture.g.visible = hero.state !== 'gone';
        picture.g.scale.setScalar(0.55);
        picture.g.position.set(body.x + s * ahead, body.hip() + body.hop + body.up + 0.165, body.z + c * ahead);
        picture.g.rotation.set(body.now.lean - 0.08, body.now.turn, 0.1, 'YXZ');
      } else {
        picture.g.visible = true;
        picture.g.scale.setScalar(1);
        picture.g.position.set(p.x, p.y, p.z);
        picture.g.rotation.set(p.held ? 0 : -0.05, p.turn, p.tilt, 'YXZ');
      }

      /* 짐 */
      const held = ease(night.bag);
      bag.visible = hero.state !== 'gone';
      if (held > 0) {
        carried(bag, dolls[0], 0, body, 0, clock, 0.34, 0.82);
        if (held < 1) {
          bag.position.lerp(home.set(BAG.x, 0, BAG.z), 1 - held);
          bag.rotation.y += (0.35 - bag.rotation.y) * (1 - held);
        }
      } else {
        bag.scale.setScalar(0.82);
        bag.position.set(BAG.x, 0, BAG.z);
        bag.rotation.set(0, 0.35, 0);
      }
      const [porter, pusher, holder] = pals.map(q => q.body);
      pack.visible = pals[0].state !== 'gone';
      const lean = porter.now.lean;
      pack.scale.setScalar(0.72);
      pack.rotation.set(lean, porter.now.turn + Math.PI, 0, 'YXZ');
      pack.rotation.x = -lean;
      pack.position.set(
        porter.x - Math.sin(porter.now.turn) * 0.165,
        porter.hip() + porter.hop + porter.up + 0.01,
        porter.z - Math.cos(porter.now.turn) * 0.165,
      );
      grip.visible = pals[1].state !== 'gone';
      carried(grip, dolls[2], 1, pusher, 2, clock, 0.34, 0.7);
      lunch.visible = pals[2].state !== 'gone';
      carried(lunch, dolls[3], 1, holder, 3, clock, 0.17, 0.85);

      for (const [i, m] of glow.entries()) {
        m.material.opacity = [0.3, 0.8][i] * night.lamp;
        m.visible = night.lamp > 0;
      }
    },
  };
}
const home = { x: 0, y: 0, z: 0, set(x, y, z) { return Object.assign(this, { x, y, z }); } }; // prettier-ignore
