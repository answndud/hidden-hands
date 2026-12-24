// 404의 방에서 움직이는 것들: 위로 열리는 파란 문, 지도, 화살표가 제각각인 팻말, 등, 발자국.
import { clamp, ease } from '../util.js';
import { createBag, createBundle } from './bag.js';
import { createFigure } from './figure.js';
import { CAMP, DOOR, POST } from './lost.js';
import { createBack } from './workshop-props.js';
import { drawn, smudge } from './surfaces.js';

const SHUT = 0.3; // 닫힌 문의 뒤가 종이에서 나온 두께

// 크레용으로 그린 지도: 위에 집, 아래에 점선, 가위표
const chart = () => drawn(512, 384, (c, w, h) => {
  c.fillStyle = '#efe2c2';
  c.fillRect(0, 0, w, h);
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = 'rgb(150 120 80 / 0.35)';
  c.lineWidth = 3;
  for (const x of [w / 3, (w * 2) / 3]) (c.beginPath(), c.moveTo(x, 0), c.lineTo(x, h), c.stroke());
  c.fillStyle = '#c8452f';
  c.beginPath();
  for (const [x, y] of [[120, 110], [220, 24], [320, 110]]) c.lineTo(x, y);
  c.fill();
  c.strokeStyle = '#4a3a30';
  c.lineWidth = 13;
  c.strokeRect(148, 110, 144, 100);
  c.fillStyle = '#1f5eff';
  c.fillRect(200, 150, 42, 60);
  c.fillStyle = '#f0a92c';
  c.beginPath();
  c.arc(428, 72, 34, 0, 7);
  c.fill();
  c.strokeStyle = '#4a3a30';
  c.setLineDash([22, 26]);
  c.beginPath();
  c.moveTo(222, 238);
  c.bezierCurveTo(240, 330, 380, 240, 420, 320);
  c.stroke();
  c.setLineDash([]);
  c.strokeStyle = '#c8452f';
  c.lineWidth = 16;
  c.beginPath();
  for (const k of [-1, 1]) (c.moveTo(425 - 24, 325 - 24 * k), c.lineTo(425 + 24, 325 + 24 * k));
  c.stroke();
}, { repeat: false }); // prettier-ignore

export async function furnishLost(kit) {
  const { THREE, T, live, pause, own, join } = kit,
    door = createBack(kit),
    mesh = (geometry, material, x = 0, y = 0, z = 0, to = live) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      to.add(m);
      return m;
    };
  // 문 너머의 아침
  const day = new THREE.Mesh(
    new THREE.PlaneGeometry(DOOR.w, DOOR.h + 0.1),
    new THREE.MeshBasicMaterial({ color: '#fff0cf', transparent: true, opacity: 0 }),
  );
  day.position.set(0, DOOR.y + DOOR.h / 2 - 0.05, 0.012);
  live.add(day);
  const glow = smudge('#ffdf9e', 0, 6, 3.4, { polygonOffset: false, blending: THREE.AdditiveBlending });
  glow.position.set(0, 0.7, 0.4);
  const spill = smudge('#ffdf9e', 0, 5.6, 4.6, { blending: THREE.AdditiveBlending });
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.012, 1.2);
  live.add(glow, spill);
  await pause();

  /* 지도 */
  const map = new THREE.Group(),
    sheet = own({ map: chart(), roughness: 0.95, side: THREE.DoubleSide }),
    page = mesh(new THREE.PlaneGeometry(0.42, 0.315, 6, 1), sheet, 0, 0, 0, map),
    p = page.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs((((p.getX(i) / 0.42) * 3 + 9) % 1) - 0.5) * 0.022); // 접었던 자국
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
  const dawn = new THREE.PointLight('#ffd592', 0, 9, 1.3);
  dawn.position.set(0, 0.75, 0.75);
  live.add(fire, dawn);
  const bag = createBag(live, own({ color: '#8a7a55', map: T.weave, roughness: 1 }), dark);
  bag.scale.setScalar(0.82);
  bag.position.set(2.45, 0, 1.4);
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
        up = ease(clamp(hero.open, 0, 1)),
        flick = 1 + Math.sin(clock * 11) * 0.05 + Math.sin(clock * 27) * 0.035;
      doll.group.visible = hero.state !== 'gone';
      if (doll.group.visible) doll.pose(hero.body, SHUT);
      door.position.set(0, DOOR.y + up * 0.98, SHUT);
      day.material.opacity = Math.min(1, up * 3);
      day.visible = glow.visible = spill.visible = up > 0;
      glow.material.opacity = up * 0.4;
      spill.material.opacity = up * 0.34;
      dawn.intensity = up * 3;
      fire.intensity = 2.4 * flick;
      halo.material.opacity = 0.62 * flick;
      map.position.set(m.x, m.y, m.z);
      map.rotation.set(m.tilt, m.turn, 0, 'YXZ');
      page.rotation.z = m.roll;
      signs[0].rotation.y = 0.12 + Math.sin(clock * 0.7) * 0.14; // 맨 위의 것은 바람에 돈다
    },
  };
}
