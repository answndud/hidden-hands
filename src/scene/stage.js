// 첫 장면의 뒷면. 구워 둔 빛을 입힌 방 하나에 주인공과 단추만 살아 움직인다.
// 길이는 일꾼의 키가 1이고, 앞면의 px를 unit으로 나눈 것이다.
import * as THREE from 'three';
import { EYE } from '../sheet.js';
import { clamp, random } from '../util.js';
import { fuse } from '../worker/material.js';
import { createDoll } from './doll.js';
import { faceAt } from './hero.js';
import { ATLAS, BOARD, buildRoom, BUTTON, DRAWING, LAMP, MORNING, PAPER, RANGE, ROOM, SUN, WINDOW } from './opening.js';
import { drawPaper } from './paper.js';
import { burlap, chipped, crayon, drawn, grain, smudge, twill, twist } from './surfaces.js';

const MOST = 3.7e6, // 그리는 점의 한도
  SHADOW = 2048;

export async function createStage(canvas, make = createDoll, { dark = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.setClearColor('#0f0c0a');
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(23, 1, 1, 100),
    sheet = new THREE.Group(), // 화면의 가운데를 축으로 도는 종이
    page = new THREE.Group(), // 앞면의 왼쪽 위가 원점
    room = new THREE.Group(); // 뒤에서 본 방. x가 뒤집힌다
  room.rotation.y = Math.PI;
  scene.add(sheet);
  sheet.add(page);
  page.add(room);
  const pause = () => new Promise(done => setTimeout(done)); // 화면이 멈추지 않게 틈틈이 쉰다
  // 화면이 멈추지 않게 틈틈이 쉰다

  /* ---------- 재료 ---------- */
  const image = await fetch(new URL('../../light/opening.png', import.meta.url))
      .then(r => (r.ok ? r.blob() : Promise.reject(new Error('빛 그림을 받지 못했습니다'))))
      .then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })),
    baked = new THREE.Texture(image);
  baked.colorSpace = THREE.SRGBColorSpace;
  baked.channel = 1;
  baked.flipY = false;
  baked.generateMipmaps = false;
  baked.minFilter = THREE.LinearFilter;
  baked.needsUpdate = true;
  // 빛을 이미 구워 두었으므로 방은 가장 가벼운 재료로 그린다. 반짝이는 쇠붙이만 둘레를 비춘다
  const lit = { vertexColors: true, lightMap: baked, lightMapIntensity: RANGE * Math.PI },
    std = o => new THREE.MeshLambertMaterial({ ...lit, ...o }),
    skin = (color, map, o) => std({ color, map, ...o });
  const g1 = grain(5);
  await pause();
  const g2 = grain(23, { rings: 60, wear: 2 });
  await pause();
  const chips = chipped(4),
    weave = burlap(2),
    yarn = twist(),
    cloth = twill(8);
  yarn.repeat.set(4, 34);
  weave.repeat.set(2.4, 2.4);
  const picture = crayon();
  await pause();
  const slate = drawn(1024, 640, () => {}, { repeat: false }),
    paper = drawn(3072, Math.round((3072 * (PAPER.up + PAPER.down)) / (PAPER.x * 2)), () => {}, { repeat: false });
  const metal = [];
  const shiny = o => {
    const m = new THREE.MeshStandardMaterial({ ...lit, ...o });
    metal.push(m);
    return m;
  };
  const M = {
    paper: std({ map: paper, emissive: new THREE.Color(...MORNING.paper), emissiveMap: paper }),
    floor: skin('#ad8a68', g2),
    beam: skin('#7b5b41', g1),
    plank: skin('#b8936a', g1),
    wall: skin('#8f7860', g2),
    dark: skin('#57483b', g2),
    front: skin('#352e2a', g2),
    iron: shiny({ color: '#5a5c62', map: chips, metalness: 0.7, roughness: 0.55 }),
    brass: shiny({ color: '#c99a45', metalness: 1, roughness: 0.32 }),
    steel: shiny({ color: '#b9bcc2', map: chips, metalness: 0.9, roughness: 0.34 }),
    red: skin('#b0402e', chips),
    enamel: skin('#f1ece0', chips),
    tea: std({ color: '#6b3a17' }),
    cloth: skin('#b84a3c', cloth),
    drawing: std({ map: picture }),
    slate: std({ map: slate }),
    chalk: std({ color: '#f4f2ea' }),
    sack: skin('#b39a6c', weave),
    rope: skin('#c4a26c', yarn),
    bulb: std({ color: '#e9e2cf' }),
  };

  /* ---------- 방 ---------- */
  const { piles } = buildRoom();
  await pause();
  const still = new THREE.Group();
  for (const [name, p] of Object.entries(piles)) {
    const g = new THREE.BufferGeometry();
    for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2], ['uv1', 2], ['color', 3]]) g.setAttribute(key, new THREE.Float32BufferAttribute(p[key], size)); // prettier-ignore
    g.setIndex(p.index);
    const m = new THREE.Mesh(g, M[name]);
    m.name = name;
    m.receiveShadow = true;
    m.castShadow = !['paper', 'front', 'drawing', 'slate', 'tea', 'chalk'].includes(name);
    m.matrixAutoUpdate = false;
    still.add(m);
  }
  room.add(still);
  // 종이 벽의 무늬는 구운 빛과 같은 자리를 쓴다
  const lone = new THREE.MeshStandardMaterial({ color: '#4d3a2c', map: g1, bumpMap: g1, bumpScale: 2, roughness: 0.8 }), // 구운 빛이 없는 것들
    movable = [lone];

  /* ---------- 단추의 뒤 ---------- */
  const box = new THREE.Group(),
    blue = new THREE.MeshStandardMaterial({ color: '#1f5eff', map: chips, roughness: 0.42 }),
    batten = new THREE.MeshStandardMaterial({ color: dark ? '#5f4433' : '#a98058', map: g1, bumpMap: g1, bumpScale: 1.4, roughness: 0.65 }),
    bolt = new THREE.MeshStandardMaterial({ color: '#c99a45', metalness: 1, roughness: 0.3 }),
    spring = new THREE.MeshStandardMaterial({ color: '#b9bcc2', metalness: 0.9, roughness: 0.35 }),
    part = (geometry, material, x, y, z) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      box.add(m);
      return m;
    };
  movable.push(blue, batten, bolt, spring);
  {
    // 앞면과 같은 둥근 모서리의 파란 덩어리. 앞은 새것처럼 매끈하고 뒤는 널을 덧댔다
    const { w, h } = BUTTON,
      r = 0.2,
      shape = new THREE.Shape(),
      deep = 1.2,
      [x, y] = [w / 2 - 0.02, h / 2 - 0.02];
    shape.moveTo(-x + r, -y);
    shape.lineTo(x - r, -y);
    shape.quadraticCurveTo(x, -y, x, -y + r);
    shape.lineTo(x, y - r);
    shape.quadraticCurveTo(x, y, x - r, y);
    shape.lineTo(-x + r, y);
    shape.quadraticCurveTo(-x, y, -x, y - r);
    shape.lineTo(-x, -y + r);
    shape.quadraticCurveTo(-x, -y, -x + r, -y);
    const body = new THREE.ExtrudeGeometry(shape, {
      depth: deep,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 3,
      curveSegments: 10,
    });
    part(body, blue, 0, h / 2, -deep - 0.06);
    const plank = (sx, sy, px, py, turn = 0) => {
      const g = new THREE.BoxGeometry(sx, sy, 0.05),
        { uv, position: p } = g.attributes;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getY(i) + px, (p.getX(i) + py) * 0.4);
      const m = part(g, batten, px, py, -0.03);
      m.rotation.z = turn;
      return m;
    };
    if (dark) plank(w - 0.3, h - 0.2, 0, h / 2).position.z = -0.045; // 파랑은 테두리에만 남긴다
    plank(w - 0.3, 0.15, 0, h - 0.17);
    plank(w - 0.3, 0.15, 0, 0.17);
    for (const s of [-1, 1]) plank(0.62, 0.13, s * 1.38, h / 2, (s * Math.PI) / 2).position.z = -0.026;
    plank(1.2, 0.3, 0, h / 2).position.z = -0.012; // 등이 닿는 자리. 닳아서 반들거린다
    for (const [bx, by] of [
      [-1.45, 0.17],
      [1.45, 0.17],
      [-1.45, h - 0.17],
      [1.45, h - 0.17],
      [-0.52, h / 2],
      [0.52, h / 2],
    ]) {
      // prettier-ignore
      const m = part(new THREE.SphereGeometry(0.03, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), bolt, bx, by, 0);
      m.rotation.x = Math.PI / 2;
      m.scale.y = 0.6;
    }
    // 끊어진 용수철의 남은 토막
    for (const s of [-1, 1]) {
      const stub = part(new THREE.TorusGeometry(0.1, 0.02, 8, 24, 5.2), spring, s * 1.12, h / 2, 0.02);
      stub.rotation.z = s;
      stub.rotation.x = 0.2;
    }
    fuse(box);
    box.position.y = BUTTON.y;
  }
  room.add(box);

  /* ---------- 주인공 ---------- */
  await pause();
  const doll = make();
  await pause();
  room.add(doll.group);
  movable.push(...doll.materials);

  /* ---------- 빛 ---------- */
  const sun = new THREE.DirectionalLight(new THREE.Color(...MORNING.sun), Math.PI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW, SHADOW);
  sun.shadow.radius = 3.5;
  sun.shadow.normalBias = 0.04;
  sun.shadow.bias = -0.0004;
  sun.target.position.set(-1.2, 1.6, 1.4);
  sun.position
    .set(...SUN)
    .multiplyScalar(14)
    .add(sun.target.position);
  Object.assign(sun.shadow.camera, { left: -5.6, right: 5.6, top: 5.2, bottom: -5.2, near: 2, far: 26 });
  room.add(sun, sun.target);

  // 창으로 든 볕에 뜬 먼지와 빛줄기
  const air = new THREE.Group(),
    ray = drawn(256, 64, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgb(255 255 255 / 0.9)');
      g.addColorStop(0.45, 'rgb(255 255 255 / 0.42)');
      g.addColorStop(1, 'rgb(255 255 255 / 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-in';
      const v = c.createLinearGradient(0, 0, 0, h);
      for (const [k, a] of [[0, 0], [0.12, 1], [0.41, 1], [0.44, 0.3], [0.48, 0.3], [0.51, 1], [0.88, 1], [1, 0]]) v.addColorStop(k, `rgb(0 0 0 / ${a})`); // prettier-ignore
      c.fillStyle = v;
      c.fillRect(0, 0, w, h);
    }, { repeat: false }); // prettier-ignore
  const beam = new THREE.MeshBasicMaterial({
    map: ray,
    color: '#ffd9a0',
    transparent: true,
    opacity: 0.095,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 5; i++) {
    const z = WINDOW.z0 + 0.12 + ((WINDOW.z1 - WINDOW.z0 - 0.24) * i) / 4,
      far = 8.4,
      g = new THREE.BufferGeometry(),
      a = [ROOM.left + 0.05, WINDOW.y0, z],
      b = [ROOM.left + 0.05, WINDOW.y1, z],
      go = p => p.map((c, k) => c - SUN[k] * far);
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...go(a), ...go(b), ...b], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    air.add(new THREE.Mesh(g, beam));
  }
  const motes = [],
    r = random(3),
    dust = new THREE.BufferGeometry(),
    MOTES = 90;
  for (let i = 0; i < MOTES; i++) motes.push([r(), r(), r(), r() * 7, 0.5 + r()]);
  const spots = new Float32Array(MOTES * 3);
  dust.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  const speck = drawn(32, 32, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, 'rgb(255 255 255 / 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  }, { repeat: false }); // prettier-ignore
  const dots = new THREE.Points(
    dust,
    new THREE.PointsMaterial({
      size: 0.028,
      map: speck,
      color: '#ffe3b4',
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  dots.frustumCulled = false;
  air.add(dots);
  room.add(air);
  // 잔에서 오르는 김
  const steam = [0, 1, 2].map(() => {
    const m = smudge('#ffffff', 0, 0.12, 0.2, { polygonOffset: false });
    room.add(m);
    return m;
  });

  // 앞면의 커서는 종이에 비치는 거대한 손가락 그림자다
  const finger = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 5.1),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0,
      map: drawn(256, 768, (c, w, h) => {
        const fade = c.createLinearGradient(0, 0, 0, h);
        fade.addColorStop(0, 'rgb(30 32 44 / 0)');
        fade.addColorStop(0.7, 'rgb(30 32 44 / 1)');
        c.filter = 'blur(9px)';
        c.fillStyle = fade;
        const m = w / 2,
          tip = h - 30;
        c.beginPath();
        c.moveTo(m - 100, -20);
        c.bezierCurveTo(m - 108, h * 0.4, m - 66, h * 0.55, m - 70, h * 0.72);
        c.bezierCurveTo(m - 74, h * 0.86, m - 66, tip, m, tip);
        c.bezierCurveTo(m + 66, tip, m + 74, h * 0.86, m + 70, h * 0.72);
        c.bezierCurveTo(m + 66, h * 0.55, m + 108, h * 0.4, m + 100, -20);
        c.fill();
      }, { repeat: false }),
    }),
  ); // prettier-ignore
  room.add(finger);

  /* ---------- 종이의 테두리: 앞면 한 장이 얕은 나무 상자의 뚜껑이 된다 ---------- */
  const rim = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), lone);
    page.add(m);
    return m;
  });
  const cut = [0, 1, 2, 3].map(() => new THREE.Plane()),
    edge = [0, 1, 2, 3].map(() => new THREE.Plane());
  // 방의 물건은 종이의 가장자리에서 잘리고, 그 자리를 테두리가 덮는다
  renderer.localClippingEnabled = true;
  room.traverse(m => m.material && (m.material.clippingPlanes = cut));

  /* ---------- 판에 적힌 횟수 ---------- */
  const PAST = 151; // 우리가 오기 전에 이미 이만큼 눌렸다
  let written = -1;
  function tally(count) {
    if (count === written) return;
    written = count;
    const c = slate.image.getContext('2d'),
      { width: w, height: h } = slate.image,
      q = random(12);
    c.fillStyle = '#2d3a36';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      c.strokeStyle = `rgb(220 230 224 / ${0.02 + q() * 0.04})`;
      c.lineWidth = 20 + q() * 60;
      c.beginPath();
      const [x, y] = [q() * w, q() * h];
      c.moveTo(x, y);
      c.lineTo(x + (q() - 0.5) * 420, y + (q() - 0.5) * 130);
      c.stroke();
    }
    c.lineCap = 'round';
    const total = Math.min(PAST + count, 5 * 9 * 5),
      cols = 9;
    const mark = (x0, y0, x1, y1, fresh) => {
      for (let k = 0; k < 3; k++) {
        c.strokeStyle = `rgb(246 244 234 / ${fresh ? 0.62 : 0.34})`;
        c.lineWidth = 3 + q() * 4;
        c.beginPath();
        c.moveTo(x0 + (q() - 0.5) * 4, y0 + (q() - 0.5) * 4);
        c.lineTo(x1 + (q() - 0.5) * 4, y1 + (q() - 0.5) * 4);
        c.stroke();
      }
    };
    for (let i = 0; i < total; i++) {
      const group = Math.floor(i / 5),
        x = 54 + (group % cols) * 104 + (q() - 0.5) * 7,
        y = 56 + Math.floor(group / cols) * 114,
        k = i % 5;
      if (k < 4) mark(x + k * 17, y + q() * 7, x + k * 17 + (q() - 0.5) * 8, y + 68, i >= PAST);
      else mark(x - 14, y + 54, x + 66, y + 12, i >= PAST);
    }
    slate.needsUpdate = true;
  }
  await pause();
  tally(0);
  await pause();

  /* ---------- 자리 ---------- */
  let view = { w: 1, h: 1 },
    unit = 90,
    origin = { x: 0, y: 0 }, // 방의 원점이 앞면의 어디인가(px)
    sharp = 1,
    env = null,
    clock = 0;
  const ray3 = new THREE.Raycaster();

  const stage = {
    renderer,
    scene,
    // 앞면이 바뀌면 다시 잰다. spot은 단추의 네모(px)
    fit({ w, h, spot, lines }) {
      view = { w, h };
      unit = spot.height / BUTTON.h;
      origin = { x: spot.left + spot.width / 2, y: spot.top + spot.height + BUTTON.y * unit };
      const ratio = Math.min(2, devicePixelRatio, Math.sqrt(MOST / (w * h)));
      renderer.setPixelRatio(Math.max(Math.min(1, ratio), ratio * sharp));
      renderer.setSize(w, h, false);
      camera.fov = (2 * Math.atan(h / 2 / EYE) * 180) / Math.PI;
      camera.aspect = w / h;
      camera.near = 600 / unit;
      camera.far = (EYE * 2.6) / unit;
      camera.position.z = EYE / unit;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      room.position.set(origin.x / unit, -origin.y / unit, 0);
      const [W, H, t, D] = [w / unit, h / unit, 0.14, ROOM.deep + 0.1];
      const put = (m, x, y, sx, sy) => {
        m.position.set(x, y, -D / 2 - 0.02);
        m.scale.set(sx, sy, D);
      };
      put(rim[0], t / 2, -H / 2, t, H);
      put(rim[1], W - t / 2, -H / 2, t, H);
      put(rim[2], W / 2, -t / 2, W, t);
      put(rim[3], W / 2, -H + t / 2, W, t);
      edge[0].set(new THREE.Vector3(1, 0, 0), -0.02);
      edge[1].set(new THREE.Vector3(-1, 0, 0), W - 0.02);
      edge[2].set(new THREE.Vector3(0, -1, 0), -0.02);
      edge[3].set(new THREE.Vector3(0, 1, 0), H - 0.02);
      drawPaper(paper.image, lines, { at: origin, unit });
      paper.needsUpdate = true;
    },
    // pose는 sheet.js의 lay, near는 주인공에게 다가간 정도, shot은 다가갔을 때 화면 가운데에 둘 자리(방의 자리)
    look(pose, near, shot) {
      const cx = view.w / 2 + (origin.x - shot.x * unit - view.w / 2) * near,
        cy = view.h / 2 + (origin.y - shot.y * unit - view.h / 2) * near;
      page.position.set(-cx / unit, cy / unit, 0);
      sheet.position.z = -pose.pull / unit;
      sheet.rotation.set(THREE.MathUtils.degToRad(pose.tilt), THREE.MathUtils.degToRad(pose.turn), 0);
      sheet.updateMatrixWorld(true);
      cut.forEach((p, i) => p.copy(edge[i]).applyMatrix4(page.matrixWorld));
    },
    // 화면의 한 점이 종이의 어디인가. 앞면의 px로 돌려준다
    at({ clientX, clientY }) {
      ray3.setFromCamera(new THREE.Vector2((clientX / view.w) * 2 - 1, 1 - (clientY / view.h) * 2), camera);
      const inverse = page.matrixWorld.clone().invert(),
        o = ray3.ray.origin.clone().applyMatrix4(inverse),
        d = ray3.ray.direction.clone().transformDirection(inverse),
        t = -(o.z + 0.3) / d.z; // 단추의 뒤가 나온 만큼 앞에서 잰다
      return t > 0 ? { x: (o.x + d.x * t) * unit, y: -(o.y + d.y * t) * unit } : null;
    },
    project(x, y, z = 0) {
      const p = new THREE.Vector3(x, y, z).applyMatrix4(room.matrixWorld).project(camera);
      return [((p.x + 1) / 2) * view.w, ((1 - p.y) / 2) * view.h];
    },
    toRoom: ({ x, y }) => ({ x: -x / unit, y: -y / unit }),
    point(at, dt, show, depth) {
      const m = finger.material;
      m.opacity += ((show && at ? 0.5 : 0) - m.opacity) * Math.min(1, dt * 12);
      finger.visible = m.opacity > 0.01;
      if (!at) return;
      const x = (origin.x - at.x) / unit,
        y = (origin.y - at.y) / unit,
        over = Math.abs(x) < BUTTON.w / 2 && y > BUTTON.y && y < BUTTON.y + BUTTON.h;
      finger.position.set(x, y + 2.35, 0.012);
      if (over) finger.position.z = 0.012; // 단추 위에서는 종이에만 비친다
    },
    // 방의 빛을 한 번 담아, 구운 빛이 없는 인형과 단추에 비춘다. 여러 틈에 나눠 준비한다
    async prepare(hero) {
      stage.pose(hero, 0);
      sheet.updateMatrixWorld(true);
      cut.forEach(p => (p.constant = 1e3));
      doll.group.visible = box.visible = air.visible = finger.visible = false;
      for (const m of rim) m.visible = false;
      const flat = new THREE.Scene(),
        home = room.parent;
      flat.add(room);
      room.rotation.y = 0;
      room.position.set(0, 0, 0);
      await renderer.compileAsync(flat, camera, flat);
      await pause();
      for (const t of [g1, g2, chips, weave, yarn, cloth, picture, slate, paper, baked]) {
        renderer.initTexture(t);
        await pause();
      }
      // 빛을 담을 때 쓰는 셰이더도 기다리는 동안 만들어 둔다
      const trial = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
      renderer.setRenderTarget(trial);
      renderer.toneMapping = THREE.NoToneMapping;
      await renderer.compileAsync(flat, camera, flat);
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.setRenderTarget(null);
      trial.dispose();
      await pause();
      const baker = new THREE.PMREMGenerator(renderer);
      env = baker.fromScene(flat, 0.02, 0.05, 40, { size: 128, position: new THREE.Vector3(0, 0.75, 1.5) }).texture;
      baker.dispose();
      home.add(room);
      room.rotation.y = Math.PI;
      room.position.set(origin.x / unit, -origin.y / unit, 0);
      for (const m of [...movable, ...metal]) {
        m.envMap = env;
        m.envMapIntensity = metal.includes(m) ? 1.1 : 1.15;
        m.envMapRotation.y = Math.PI;
        m.needsUpdate = true;
      }
      doll.group.visible = box.visible = air.visible = finger.visible = true;
      for (const m of rim) m.visible = true;
      await pause();
      for (const m of doll.materials) if (m.map) (renderer.initTexture(m.map), await pause());
      await renderer.compileAsync(scene, camera);
      stage.look({ turn: 170, tilt: 6, pull: 0 }, 0, { x: 0, y: 1 });
      renderer.render(scene, camera);
      await pause();
    },
    pose(hero, dt) {
      clock += dt;
      const face = faceAt(hero.depth);
      box.position.z = face;
      box.position.x = Math.sin(clock * 71) * 0.004 * hero.shake;
      doll.pose(hero.body, face);
      tally(hero.chalked);
      for (let i = 0; i < MOTES; i++) {
        const [a, b, c, p, v] = motes[i],
          t = ((a + clock * 0.006 * v) % 1) * 7.2,
          y = WINDOW.y0 + b * (WINDOW.y1 - WINDOW.y0),
          z = WINDOW.z0 + c * (WINDOW.z1 - WINDOW.z0);
        spots[i * 3] = ROOM.left + 0.3 - SUN[0] * t + Math.sin(clock * 0.3 * v + p) * 0.12;
        spots[i * 3 + 1] = Math.max(0.03, y - SUN[1] * t + Math.sin(clock * 0.23 * v + p * 2) * 0.16);
        spots[i * 3 + 2] = Math.max(0.05, z - SUN[2] * t + Math.cos(clock * 0.27 * v + p) * 0.12);
      }
      dust.attributes.position.needsUpdate = true;
      steam.forEach((m, i) => {
        const k = (clock * 0.22 + i / 3) % 1;
        m.position.set(3.5 + Math.sin(k * 5 + i * 2) * 0.03, 0.78 + k * 0.34, 0.86);
        m.scale.set(0.5 + k, 0.7 + k * 0.8, 1);
        m.material.opacity = Math.sin(k * Math.PI) * 0.16;
      });
    },
    draw: () => renderer.render(scene, camera),
    soften() {
      if (sharp < 0.6) return false;
      sharp *= 0.86;
      renderer.setPixelRatio(renderer.getPixelRatio() * 0.86);
      return true;
    },
  };
  return stage;
}
