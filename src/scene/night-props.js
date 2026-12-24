// 마지막 장면에서 움직이는 것들: 파란 획의 뒤, ㄲ을 받친 용수철과 매단 줄, ㅁ 밑의 모래주머니, 벽의 그림, 짐을 챙긴 네 사람.
import { createBag, createBundle } from './bag.js';
import { createFigure } from './figure.js';
import { faceAt } from './hero.js';
import { SPOTS } from './homeward.js';
import { PLACES } from './off.js';
import { LAYOUTS, spot } from './off-letters.js';
import { createBar } from './opening-props.js';
import { createTally } from './workshop-props.js';
import { PICTURES } from './price-props.js';
import { crayon, drawn, smudge } from './surfaces.js';
import { clamp, ease } from '../util.js';

const CELLS = 4, // 네 번 접는다: 가로, 세로, 가로, 세로
  AXES = [0, 1, 0, 1],
  DRAWING = PLACES.wide.drawing;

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

// 줄과 용수철과 모래주머니. 글자가 쿵 떨어지지 않고 살며시 내려앉는 까닭이다
function createRigging({ THREE, T, own, live }, kind) {
  const { strokes } = LAYOUTS[kind],
    { sacks, room } = PLACES[kind],
    top = room.top - 0.4,
    rope = own({ color: '#c4a26c', map: T.yarn, roughness: 0.95 }),
    burlap = own({ color: '#a98f62', map: T.weave, roughness: 1 }),
    steel = own({ color: '#a9adb5', metalness: 0.9, roughness: 0.36 }),
    solid = (geometry, material, to = live) => {
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = m.receiveShadow = true;
      to.add(m);
      return m;
    },
    turned = points =>
      new THREE.LatheGeometry(
        points.map(([x, y]) => new THREE.Vector2(x, y)),
        26,
      ),
    cord = new THREE.CylinderGeometry(0.02, 0.02, 1, 8, 1, true).translate(0, -0.5, 0),
    way = new THREE.Vector3(),
    down = new THREE.Vector3(0, -1, 0);
  // 위의 한 점에서 아래의 한 점까지 줄을 늘인다
  const hang = (m, x, y, z, tx, ty, tz) => {
    way.set(tx - x, ty - y, tz - z);
    m.position.set(x, y, z);
    m.scale.set(1, way.length(), 1);
    m.quaternion.setFromUnitVectors(down, way.normalize());
  };
  /* ㄲ: 저마다 용수철 둘에 얹혀 있고, 천장을 지나는 줄로 주머니와 맞매여 있다 */
  const helix = new THREE.CatmullRomCurve3(
    Array.from({ length: 46 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.628) * 0.13, i / 45, Math.sin(i * 0.628) * 0.13)),
  );
  const coil = new THREE.TubeGeometry(helix, 90, 0.021, 7),
    weight = turned([[0, 0], [0.18, 0.02], [0.25, 0.16], [0.23, 0.42], [0.1, 0.6], [0.045, 0.67], [0.08, 0.74], [0, 0.75]]), // prettier-ignore
    pairs = ['left', 'right'].map((id, i) => {
      const s = strokes[id],
        x = sacks[1 - i],
        ring = [0, s.h / 2 + 0.06],
        long = y => top - y,
        springs = [-0.3, 0.3].map(k => ({ k, m: solid(coil, steel) }));
      return { id, s, x, ring, full: long(s.y + s.h + 0.06), springs, lines: [solid(cord, rope), solid(cord, rope)], sack: solid(weight, burlap), rest: 2.35 + i * 0.5 }; // prettier-ignore
    });
  /* ㅁ을 괸 모래주머니. 눌리는 만큼 납작해지고 옆으로 퍼진다 */
  const m = strokes.mieum,
    pillow = turned([[0, 0], [0.3, 0.02], [0.4, 0.16], [0.43, 0.42], [0.39, 0.78], [0.29, 0.97], [0, 1]]), // prettier-ignore
    pads = [-m.w / 2 + 0.7, 0, m.w / 2 - 0.5].map((x, i) => {
      const it = solid(pillow, burlap);
      it.rotation.y = i * 1.3;
      return { x, it };
    });
  return ({ mieum, bar, ...both }) => {
    for (const p of pairs) {
      const now = both[p.id],
        [rx, ry] = spot(p.s, now, p.ring),
        long = Math.hypot(rx - p.s.x, top - ry);
      hang(p.lines[0], -p.s.x, top, 0.42, -rx, ry, 0.16);
      const y = p.rest + (long - p.full);
      p.sack.position.set(p.x, y, 0.42);
      hang(p.lines[1], p.x, top, 0.42, p.x, y + 0.72, 0.42);
      const tall = now.peg ?? p.s.up;
      for (const { k, m: spring } of p.springs) {
        const [x, y0] = spot(p.s, now, [p.s.w / 2 - p.s.s / 2 + k, -p.s.h / 2]);
        spring.visible = tall > 0.05;
        spring.position.set(-x, y0 - tall, 0.16);
        spring.scale.set(1, tall, 1);
        spring.rotation.z = bar.tilt;
      }
    }
    const [ax, ay] = spot(m, mieum, [-m.w / 2, -m.h / 2]);
    for (const { x, it } of pads) {
      const high = Math.max(0.07, ay - Math.tan(mieum.tilt) * (x - ax)),
        flat = 1 + (0.62 - high) * 0.55;
      it.position.set(-x, 0, 0.36);
      it.scale.set(flat * 1.15, high, flat * 0.78);
    }
  };
}

export async function furnishNight(kit) {
  const { THREE, T, live, pause, own, join } = kit,
    { kind } = kit.def,
    { strokes, deck } = LAYOUTS[kind],
    { lamp } = PLACES[kind],
    BAG = SPOTS[kind].bag,
    tally = createTally(kit),
    box = createBar(kit, strokes.bar, kind === 'wide' ? [-4.9, -3.5, -2.1, -0.7, 0.7, 2.1, 3.5, 4.9] : undefined),
    rig = createRigging(kit, kind),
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
  for (const m of glow) (m.position.set(lamp[0], lamp[1] - 0.12, lamp[2] + 0.32), live.add(m));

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
      const { x, y, tilt } = night.sway.strokes.bar;
      box.position.set(-x + Math.sin(clock * 71) * 0.004 * night.shake, strokes.bar.y + strokes.bar.h / 2 + y, face);
      box.rotation.z = tilt;
      rig(night.sway.strokes);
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
      // 주인공은 가방을 등에 멘다. 메기 전에는 선반 위에 놓여 있다
      const held = ease(night.bag),
        mix = (a, b) => b + (a - b) * held;
      bag.visible = hero.state !== 'gone';
      bag.scale.setScalar(0.82);
      bag.position.set(
        mix(body.x - s * 0.17, BAG.x),
        mix(body.hip() + body.hop + body.up + 0.01, deck) + Math.sin(held * Math.PI) * 0.14,
        mix(body.z - c * 0.17, BAG.z),
      );
      bag.rotation.set(-body.now.lean * held, mix(body.now.turn + Math.PI, 0.35), 0, 'YXZ');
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
