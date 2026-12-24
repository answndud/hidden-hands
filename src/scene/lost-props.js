// 404의 방에서 움직이는 것들: 도르래로 오르내리는 커다란 파란 ㅁ, 지도, 화살표가 제각각인 팻말, 등, 발자국.
import { clamp } from '../util.js';
import { fuse } from '../worker/material.js';
import { createBag, createBundle } from './bag.js';
import { createFigure } from './figure.js';
import { RISE } from './lost-letters.js';
import { drawn, smudge } from './surfaces.js';
import { DEEP } from './timber.js';

// 이 자리를 그린 지도: 큰 글자가 곧 이 집의 생김새다. 바로 들면 파란 문이 맨 위에 있고("문"), 거꾸로 들면 맨 아래에 있다("곰")
const chart = () => drawn(512, 512, (c, w, h) => {
  c.fillStyle = '#efe2c2';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgb(150 120 80 / 0.4)';
  c.lineWidth = 4;
  for (const k of [1 / 3, 2 / 3]) (c.beginPath(), c.moveTo(w * k, 0), c.lineTo(w * k, h), c.stroke());
  c.beginPath();
  c.moveTo(0, h / 2);
  c.lineTo(w, h / 2);
  c.stroke();
  // 크레용으로 굵게 그렸다
  c.lineJoin = 'miter';
  c.lineWidth = 50;
  c.strokeStyle = '#1f5eff';
  c.strokeRect(137, 75, 238, 124);
  c.strokeStyle = '#1b1d24';
  c.beginPath();
  c.moveTo(62, 284);
  c.lineTo(450, 284);
  c.moveTo(256, 300);
  c.lineTo(256, 366);
  c.moveTo(137, 344);
  c.lineTo(137, 437);
  c.lineTo(400, 437);
  c.stroke();
}, { repeat: false }); // prettier-ignore

// 파란 ㅁ의 뒤. 앞은 매끈한 획이고 뒤는 널을 덧댄 들문이다. 원점은 밑변의 한가운데
function createDoor({ THREE, T, live, join }, { w, h, t, s }) {
  const door = new THREE.Group(),
    blue = new THREE.MeshStandardMaterial({ color: '#1f5eff', map: T.chips, roughness: 0.42 }),
    batten = new THREE.MeshStandardMaterial({ color: '#8a6647', map: T.g1, bumpMap: T.g1, bumpScale: 1.2, roughness: 0.7 }),
    dark = new THREE.MeshStandardMaterial({ color: '#5f4433', map: T.g1, bumpMap: T.g1, bumpScale: 1.4, roughness: 0.65 }),
    bolt = new THREE.MeshStandardMaterial({ color: '#c99a45', metalness: 1, roughness: 0.3 }),
    iron = new THREE.MeshStandardMaterial({ color: '#4a4c52', map: T.chips, metalness: 0.7, roughness: 0.55 }),
    part = (geometry, material, x, y, z) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      door.add(m);
      return m;
    };
  join([blue, batten, dark, bolt, iron]);
  const E = 0.015,
    [x, y, q, p] = [w / 2 - E, h - E, w / 2 - s + E, h - t + E],
    shape = new THREE.Shape(),
    hole = new THREE.Shape();
  shape.moveTo(-x, E).lineTo(x, E).lineTo(x, y).lineTo(-x, y);
  hole
    .moveTo(-q, t - E)
    .lineTo(-q, p)
    .lineTo(q, p)
    .lineTo(q, t - E);
  shape.holes.push(hole);
  part(new THREE.ExtrudeGeometry(shape, { depth: DEEP - E, bevelEnabled: true, bevelThickness: E, bevelSize: E, bevelSegments: 2 }), blue, 0, 0, 0); // prettier-ignore
  let seed = 0;
  const plank = (material, sx, sy, px, py, z, deep = 0.05) => {
    const g = new THREE.BoxGeometry(sx, sy, deep),
      { uv, position: at } = g.attributes,
      shift = (seed += 0.37);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (sx > sy ? at.getY(i) : at.getX(i)) + shift, (sx > sy ? at.getX(i) : at.getY(i)) * 0.4 + shift); // prettier-ignore
    return part(g, material, px, py, z);
  };
  const nail = (px, py) => {
      const m = part(new THREE.SphereGeometry(0.03, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), bolt, px, py, DEEP + 0.078);
      m.rotation.x = Math.PI / 2;
      m.scale.y = 0.6;
    },
    // 널 석 장에 띠장을 가로질러 대고 못을 박았다. 파랑은 테두리에만 남는다
    face = (x0, x1, y0, y1) => {
      const [sx, sy, cx, cy] = [x1 - x0 - 0.22, y1 - y0 - 0.22, (x0 + x1) / 2, (y0 + y1) / 2],
        flat = sx > sy,
        [long, row] = flat ? [sx, sy / 3] : [sy, sx / 3],
        n = Math.max(1, Math.round(long / 1.3));
      for (const i of [-1, 0, 1]) plank(batten, flat ? sx : row - 0.014, flat ? row - 0.014 : sy, cx + (flat ? 0 : i * row), cy + (flat ? i * row : 0), DEEP + 0.02); // prettier-ignore
      for (let i = 0; i <= n; i++) {
        const k = (i / n - 0.5) * (long - 0.4);
        plank(dark, flat ? 0.16 : sx, flat ? sy : 0.16, cx + (flat ? k : 0), cy + (flat ? 0 : k), DEEP + 0.055);
        for (const j of [-row, row]) nail(cx + (flat ? k : j), cy + (flat ? j : k));
      }
    };
  face(-w / 2, w / 2, 0, t);
  face(-w / 2, w / 2, h - t, h);
  for (const k of [-1, 1]) face(Math.min(k * (w / 2 - s), (k * w) / 2), Math.max(k * (w / 2 - s), (k * w) / 2), t - 0.06, h - t + 0.06);
  // 줄을 맨 고리와, 아무도 잡아 본 적 없는 손잡이
  for (const k of [-1, 1]) {
    part(new THREE.TorusGeometry(0.075, 0.02, 8, 20), iron, k * (w / 2 - 0.5), h + 0.05, 0.17);
    plank(iron, 0.3, 0.05, k * 0.3, t * 0.5, DEEP + 0.17, 0.05);
    for (const j of [-0.12, 0.12]) plank(iron, 0.05, 0.05, k * 0.3 + j, t * 0.5, DEEP + 0.11, 0.12);
  }
  fuse(door);
  door.name = 'door';
  live.add(door);
  return door;
}

export async function furnishLost(kit) {
  const { THREE, T, def, live, pause, own, join } = kit,
    { CAMP, BAG, DECK, DOOR, POST } = def.place,
    { mieum } = def.strokes,
    { top } = def.ROOM,
    door = createDoor(kit, mieum),
    mesh = (geometry, material, x = 0, y = 0, z = 0, to = live) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      to.add(m);
      return m;
    };
  await pause();
  /* 문을 당기는 줄. 지붕의 도르래를 넘어가 모래주머니에 매였다. 문이 오르면 주머니가 내려온다 */
  const cord = own({ color: '#c4a26c', map: T.yarn, roughness: 1 }),
    burlap = own({ color: '#b39a6c', map: T.weave, roughness: 1 }),
    line = new THREE.CylinderGeometry(0.022, 0.022, 1, 7).translate(0, 0.5, 0),
    sand = new THREE.LatheGeometry([[0, 0], [0.17, 0.02], [0.25, 0.16], [0.23, 0.4], [0.08, 0.58], [0.05, 0.64], [0.09, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 22), // prettier-ignore
    HANG = DOOR.y + (def.kind === 'tall' ? 0.4 : 1.35), // 문이 닫혔을 때 주머니의 높이
    pulls = [-1, 1].map(k => ({
      up: mesh(line, cord, k * (DOOR.w / 2 - 0.5), 0, 0.17),
      down: mesh(line, cord, k * (DOOR.w / 2 + 0.56), 0, 0.62),
      sack: mesh(sand, burlap, k * (DOOR.w / 2 + 0.56), 0, 0.62),
    }));
  // 문 너머의 아침
  const day = new THREE.Mesh(
    new THREE.PlaneGeometry(DOOR.w, 1).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({ color: '#fff0cf', transparent: true, opacity: 0 }),
  );
  day.position.set(0, DECK - 0.06, 0.012);
  live.add(day);
  const glow = smudge('#ffdf9e', 0, DOOR.w * 1.3, 3.6, { polygonOffset: false, blending: THREE.AdditiveBlending });
  glow.position.set(0, DOOR.y + 0.4, 0.5);
  const spill = smudge('#ffdf9e', 0, DOOR.w * 1.1, 4.8, { blending: THREE.AdditiveBlending });
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.012, 2);
  live.add(glow, spill);
  await pause();

  /* 지도 */
  const map = new THREE.Group(),
    sheet = own({ map: chart(), roughness: 0.95, side: THREE.DoubleSide }),
    page = mesh(new THREE.PlaneGeometry(0.46, 0.46, 6, 1), sheet, 0, 0, 0, map),
    p = page.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs((((p.getX(i) / 0.46) * 3 + 9) % 1) - 0.5) * 0.022); // 접었던 자국
  page.geometry.computeVertexNormals();
  sheet.shadowSide = THREE.DoubleSide;
  live.add(map);

  /* 팻말. 화살표마다 다른 쪽을 가리킨다 */
  const wood = own({ color: '#c39d72', map: T.g1, roughness: 0.8 }),
    arrow = new THREE.Shape();
  for (const [x, y] of [[-0.42, -0.1], [0.34, -0.1], [0.5, 0], [0.34, 0.1], [-0.42, 0.1], [-0.36, 0]]) arrow[x === -0.42 && y < 0 ? 'moveTo' : 'lineTo'](x, y); // prettier-ignore
  const board = new THREE.ExtrudeGeometry(arrow, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }), // prettier-ignore
    signs = [
      [2.16, 0.12, 0.05],
      [1.9, Math.PI - 0.2, -0.04],
      [1.64, 0.5, 0.09],
      [1.38, Math.PI + 0.35, 0.06],
      [1.12, -0.25, -0.12],
    ].map(([y, a, tilt]) => {
      // prettier-ignore
      const g = new THREE.Group();
      g.position.set(POST.x - (y - 1.15) * 0.035, y, POST.z);
      g.rotation.set(0, a, tilt, 'YXZ');
      mesh(board, wood, Math.cos(a) * 0.12, 0, Math.cos(a) > 0 ? 0.075 : -0.115, g);
      live.add(g);
      return g;
    });

  /* 제 발자국. 한 바퀴를 몇 번이나 돌았는지 겹쳐 있다 */
  const print = new THREE.CircleGeometry(1, 14),
    mud = new THREE.MeshBasicMaterial({ color: '#160e08', transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), // prettier-ignore
    prints = new THREE.InstancedMesh(print, mud, 58),
    spot = new THREE.Object3D();
  for (let i = 0; i < 58; i++) {
    const lap = i < 29 ? 0 : 1,
      a = (i / 29) * Math.PI * 2 + lap * 0.1,
      far = POST.r + (i % 2 ? 0.07 : -0.07) + lap * 0.05;
    spot.position.set(POST.x + Math.sin(a) * far, 0.006, POST.z + Math.cos(a) * far);
    spot.rotation.set(-Math.PI / 2, 0, a);
    spot.scale.set(0.078, 0.044, 1);
    spot.updateMatrix();
    prints.setMatrixAt(i, spot.matrix);
  }
  prints.frustumCulled = false;
  live.add(prints);
  await pause();

  /* 하룻밤 지낸 자리: 등, 가방, 빈 보자기 */
  const dark = own({ color: '#5b3b26', map: T.g1, roughness: 0.6 }),
    tin = own({ color: '#7d8590', metalness: 0.85, roughness: 0.4 }),
    glass = new THREE.MeshBasicMaterial({ color: '#ffcf80' }),
    lamp = new THREE.Group();
  lamp.position.set(CAMP.x - 0.08, CAMP.h, CAMP.z + 0.05);
  live.add(lamp);
  const turned = (points, material, y) => mesh(new THREE.LatheGeometry(points.map(([x, h]) => new THREE.Vector2(x, h)), 24), material, 0, y, 0, lamp); // prettier-ignore
  turned(
    [
      [0, 0],
      [0.095, 0],
      [0.1, 0.03],
      [0.06, 0.055],
      [0, 0.055],
    ],
    tin,
    0,
  );
  turned(
    [
      [0.045, 0],
      [0.068, 0.05],
      [0.066, 0.1],
      [0.04, 0.15],
    ],
    glass,
    0.055,
  ).castShadow = false;
  turned(
    [
      [0.075, 0],
      [0.06, 0.03],
      [0.02, 0.06],
      [0, 0.062],
    ],
    tin,
    0.2,
  );
  const ring = mesh(new THREE.TorusGeometry(0.085, 0.007, 6, 24, Math.PI), tin, 0, 0.21, 0, lamp);
  ring.rotation.y = 0.5;
  const halo = smudge('#ffbe6a', 0.7, 1.3, 1.3, { polygonOffset: false, blending: THREE.AdditiveBlending });
  halo.position.set(lamp.position.x, CAMP.h + 0.13, CAMP.z + 0.2);
  live.add(halo);
  const fire = new THREE.PointLight('#ff9f45', 3, 6.5, 1.6);
  fire.position.set(lamp.position.x, CAMP.h + 0.45, CAMP.z + 0.45);
  const dawn = new THREE.PointLight('#ffd592', 0, 12, 1.2);
  dawn.position.set(0, DOOR.y + 0.5, 1.5);
  live.add(fire, dawn);
  const bag = createBag(live, own({ color: '#8a7a55', map: T.weave, roughness: 1 }), dark);
  bag.scale.setScalar(0.82);
  bag.position.set(BAG.x, 0, BAG.z);
  const lunch = createBundle(live, own({ color: '#b84a3c', map: T.weave, roughness: 1 }));
  lunch.position.set(CAMP.x + 0.2, CAMP.h, CAMP.z + 0.05);
  await pause();

  const doll = await createFigure(pause);
  live.add(doll.group);
  join(doll.materials);
  return {
    dolls: [doll],
    pose(hero, dt, clock) {
      const { map: m } = hero,
        up = hero.sway.strokes.mieum.y,
        lit = clamp(up / RISE, 0, 1),
        flick = 1 + Math.sin(clock * 11) * 0.05 + Math.sin(clock * 27) * 0.035;
      doll.group.visible = hero.state !== 'gone';
      if (doll.group.visible) doll.pose(hero.body, DEEP);
      door.position.y = DOOR.y + up;
      for (const { up: a, down: b, sack } of pulls) {
        const y = HANG - up * 1.1;
        a.position.y = DOOR.y + DOOR.h + 0.1 + up;
        a.scale.y = Math.max(0.01, top - a.position.y);
        sack.position.y = y;
        b.position.y = y + 0.66;
        b.scale.y = top - b.position.y;
      }
      day.scale.y = DOOR.y - DECK + 0.1 + up;
      day.material.opacity = Math.min(1, lit * 6);
      day.visible = glow.visible = spill.visible = lit > 0;
      glow.material.opacity = lit * 0.42;
      spill.material.opacity = lit * 0.34;
      dawn.intensity = lit * 5;
      fire.intensity = 2.4 * flick;
      halo.material.opacity = 0.62 * flick;
      map.position.set(m.x, m.y, m.z);
      map.rotation.set(m.tilt, m.turn, 0, 'YXZ');
      page.rotation.z = m.roll;
      signs[0].rotation.y = 0.12 + Math.sin(clock * 0.7) * 0.14; // 맨 위의 것은 바람에 돈다
    },
  };
}
