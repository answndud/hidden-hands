// 뒷면의 무대. 장면마다 방을 하나씩 세우고, 구워 둔 빛을 입히고, 지금 장면만 그린다.
// 길이는 일꾼의 키가 1이고, 앞면의 px를 unit으로 나눈 것이다.
import * as THREE from 'three';
import { EYE, isBack } from '../sheet.js';
import { random } from '../util.js';
import { createEdgeProps } from './edge-props.js';
import { SHADE } from './figure.js';
import { drawPaper } from './paper.js';
import { PAPER, RANGE } from './shell.js';
import { burlap, chipped, drawn, grain, twill, twist } from './surfaces.js';

const MOST = 3.7e6, // 그리는 점의 한도
  SMALL = Math.min(innerWidth, innerHeight) < 600, // 휴대폰. 기억 공간을 아낀다
  SHADOW = SMALL ? 1024 : 2048,
  INK = SMALL ? 2048 : 3072, // 종이 벽 그림의 너비
  MOTES = 90,
  pause = () => new Promise(done => setTimeout(done)); // 화면이 멈추지 않게 틈틈이 쉰다

export async function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // 그림자만 지는 덩어리(SHADE 층)는 그림자를 만들 때만 카메라에 보인다. 본 화면에서 헛되이 한 번 더 그리지 않는다
  const { shadowMap } = renderer,
    cast = shadowMap.render;
  shadowMap.render = (lights, scene, eye) => {
    eye.layers.enable(SHADE);
    cast.call(shadowMap, lights, scene, eye);
    eye.layers.disable(SHADE);
  };
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.setClearColor('#0f0c0a');
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(23, 1, 1, 100),
    sheet = new THREE.Group(), // 화면의 가운데를 축으로 도는 종이
    page = new THREE.Group(); // 앞면의 왼쪽 위가 원점
  scene.add(sheet);
  sheet.add(page);

  /* ---------- 방끼리 나눠 쓰는 무늬 ---------- */
  await pause();
  const T = { g1: grain(5) };
  await pause();
  T.g2 = grain(23, { rings: 60, wear: 2 });
  await pause();
  Object.assign(T, { chips: chipped(4), weave: burlap(2), yarn: twist(), cloth: twill(8) });
  T.yarn.repeat.set(4, 34);
  T.weave.repeat.set(2.4, 2.4);
  await pause();
  // 상자의 나무. 어느 방이든 같은 상자로 보이게 방의 빛을 받지 않고, 도는 각도로만 밝기가 바뀐다
  const lone = new THREE.MeshBasicMaterial({ map: T.g1, vertexColors: true });

  /* ---------- 종이의 테두리: 앞면 한 장이 얕은 나무 상자의 뚜껑이 된다 ---------- */
  const rim = [0, 1, 2, 3].map(() => {
    const g = new THREE.BoxGeometry(1, 1, 1),
      tint = [];
    // 바깥 옆, 위아래, 보는 쪽의 테두리 차례로 밝다
    for (let i = 0; i < 24; i++) tint.push(...[0.2, 0.108, 0.056].map(c => c * [0.8, 0.8, 0.6, 0.6, 0.7, 1.25][i >> 2]));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    const m = new THREE.Mesh(g, lone);
    page.add(m);
    return m;
  });
  /* 세로로 긴 화면에서는 종이가 방보다 길다. 남는 위아래를 배송 상자처럼 널로 막는다 */
  const boarding = new THREE.MeshBasicMaterial({
      map: drawn(512, 512, (c, w, h) => {
        c.fillStyle = '#6b4c34';
        c.fillRect(0, 0, w, h);
        c.globalAlpha = 0.6;
        c.drawImage(T.g1.image, 0, 0, w, h);
        c.globalAlpha = 1;
        for (let i = 0; i < 4; i++) {
          const y = (i * h) / 4;
          c.fillStyle = `rgb(20 10 4 / ${[0.12, 0.28, 0.05, 0.2][i]})`;
          c.fillRect(0, y, w, h / 4);
          c.fillStyle = 'rgb(12 6 3 / 0.85)';
          c.fillRect(0, y, w, 5);
          c.fillStyle = 'rgb(255 220 170 / 0.13)';
          c.fillRect(0, y + 5, w, 3);
        }
      }),
    }),
    // 상자에 찍힌 그림: 위로, 깨지기 쉬움, 젖지 않게
    marks = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: drawn(768, 256, (c, w, h) => {
        c.strokeStyle = c.fillStyle = 'rgb(18 10 6 / 0.78)';
        c.lineWidth = 15;
        c.lineJoin = 'round';
        for (const x of [74, 162]) {
          c.beginPath();
          for (const [a, b] of [[0, 44], [42, 104], [15, 104], [15, 190], [-15, 190], [-15, 104], [-42, 104]]) c.lineTo(x + a, b); // prettier-ignore
          c.fill();
        }
        c.fillRect(32, 204, 172, 14);
        c.beginPath(); // 잔
        c.moveTo(330, 44);
        c.lineTo(438, 44);
        c.bezierCurveTo(438, 118, 412, 132, 392, 136);
        c.lineTo(392, 200);
        c.lineTo(424, 218);
        c.lineTo(344, 218);
        c.lineTo(376, 200);
        c.lineTo(376, 136);
        c.bezierCurveTo(356, 132, 330, 118, 330, 44);
        c.fill();
        c.beginPath(); // 우산
        c.arc(644, 128, 82, Math.PI, 0);
        c.fill();
        c.beginPath();
        c.moveTo(644, 128);
        c.lineTo(644, 196);
        c.arc(626, 196, 18, 0, Math.PI);
        c.stroke();
        // 스텐실이 닳은 자국
        c.globalCompositeOperation = 'destination-out';
        const r = random(8);
        for (let i = 0; i < 420; i++) {
          c.globalAlpha = 0.2 + r() * 0.5;
          c.fillRect(r() * w, r() * h, 2 + r() * 13, 1 + r() * 2);
        }
      }, { repeat: false }),
    }), // prettier-ignore
    panels = [0, 1].map(() => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), boarding);
      m.rotation.y = Math.PI;
      page.add(m);
      return m;
    }),
    stencil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), marks);
  stencil.rotation.y = Math.PI;
  page.add(stencil);
  // 네 변과, 종이 앞으로 나온 부품의 두께
  const cut = [0, 1, 2, 3, 4].map(() => new THREE.Plane()),
    edge = [0, 1, 2, 3, 4].map(() => new THREE.Plane()),
    speck = drawn(32, 32, (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, '#fff');
      g.addColorStop(1, 'rgb(255 255 255 / 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    }, { repeat: false }), // prettier-ignore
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

  let view = { w: 1, h: 1 },
    now = null,
    guards = null; // 화면의 양 끝을 붙드는 두 사람
  function lens() {
    camera.fov = (2 * Math.atan(view.h / 2 / EYE) * 180) / Math.PI;
    camera.aspect = view.w / view.h;
    camera.updateProjectionMatrix();
  }
  const ray3 = new THREE.Raycaster();

  /* ---------- 방 하나 ---------- */
  // def는 opening.js나 product.js처럼 방과 빛을 적은 것, furnish는 그 방에서 움직이는 것들
  async function add(def, furnish) {
    const { ROOM, SUN, LIGHT } = def,
      sized = def.PAPER ?? PAPER, // 종이 벽이 덮는 넓이. 큰 글자의 방은 더 넓다
      room = new THREE.Group(), // 뒤에서 본 방. x가 뒤집힌다
      live = new THREE.Group(), // 구운 빛이 없는 것들
      movable = [],
      metal = [];
    live.name = 'live';
    room.rotation.y = Math.PI;
    room.visible = false;
    page.add(room);
    const load = async name => {
      const image = await fetch(new URL(`../../light/${name}.png`, import.meta.url))
          .then(r => (r.ok ? r.blob() : Promise.reject(new Error('빛 그림을 받지 못했습니다'))))
          .then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })),
        baked = new THREE.Texture(image);
      baked.colorSpace = THREE.SRGBColorSpace;
      baked.channel = 1;
      baked.flipY = false;
      baked.generateMipmaps = false;
      baked.minFilter = THREE.LinearFilter;
      baked.needsUpdate = true;
      return baked;
    };
    const { BULB, MOON } = def, // 밤의 방에는 해 대신 등이 있고, 끄면 달빛이 든다
      baked = await load(def.name),
      dark = MOON && (await load(MOON.name));
    // 빛을 이미 구워 두었으므로 방은 가장 가벼운 재료로 그린다. 반짝이는 쇠붙이만 둘레를 비춘다
    const lit = { vertexColors: true, lightMap: baked, lightMapIntensity: RANGE * Math.PI },
      baking = [], // 구운 빛을 입은 재료
      std = o => {
        const m = new THREE.MeshLambertMaterial({ ...lit, ...o });
        baking.push(m);
        return m;
      },
      skin = (color, map, o) => std({ color, map, ...o }),
      shiny = o => {
        const m = new THREE.MeshStandardMaterial({ ...lit, ...o });
        metal.push(m);
        baking.push(m);
        return m;
      },
      sheetOf = () => drawn(INK, Math.round((INK * (sized.up + sized.down)) / (sized.x * 2)), () => {}, { repeat: false }),
      paper = sheetOf(),
      dusk = MOON && sheetOf(), // 불을 끈 앞면이 비치는 종이
      { g1, g2, chips, weave, yarn, cloth } = T;
    await pause();
    const M = {
      paper: std({ map: paper, emissive: new THREE.Color(...LIGHT.paper), emissiveMap: paper }),
      floor: skin('#ad8a68', g2),
      beam: skin('#7b5b41', g1),
      blue: skin('#1f5eff', chips),
      plank: skin('#b8936a', g1),
      wall: skin('#8f7860', g2),
      dark: skin('#57483b', g2),
      front: skin('#352e2a', g2),
      ink: skin('#1b1d24', chips),
      ply: skin('#c79f70', g2),
      iron: shiny({ color: '#5a5c62', map: chips, metalness: 0.7, roughness: 0.55 }),
      brass: shiny({ color: '#c99a45', metalness: 1, roughness: 0.32 }),
      steel: shiny({ color: '#b9bcc2', map: chips, metalness: 0.9, roughness: 0.34 }),
      red: skin('#b0402e', chips),
      enamel: skin('#f1ece0', chips),
      tea: std({ color: '#6b3a17' }),
      cloth: skin('#b84a3c', cloth),
      chalk: std({ color: '#f4f2ea' }),
      sack: skin('#b39a6c', weave),
      rope: skin('#c4a26c', yarn),
      bulb: std({ color: '#e9e2cf' }),
    };
    // 빛을 받아 움직이는 재료와 물건
    const kit = {
      THREE, T, M, def, room, live, pause, std,
      own(o) {
        const m = new THREE.MeshStandardMaterial(o);
        movable.push(m);
        return m;
      },
      join: list => movable.push(...list),
    }; // prettier-ignore
    const props = await furnish(kit);
    await pause();

    const { piles, parts = {} } = def.buildRoom();
    await pause();
    const still = new THREE.Group(),
      movers = {}; // 구운 빛을 입은 채 조금씩 움직이는 큰 글자의 획
    for (const [name, p, id] of [[null, piles], ...Object.entries(parts)].flatMap(([id, g]) => Object.entries(g).map(e => [...e, id]))) {
      const g = new THREE.BufferGeometry();
      for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2], ['uv1', 2], ['color', 3]]) g.setAttribute(key, new THREE.Float32BufferAttribute(p[key], size)); // prettier-ignore
      g.setIndex(p.index);
      const m = new THREE.Mesh(g, M[name]);
      m.name = name;
      m.receiveShadow = true;
      m.castShadow = !['paper', 'front', 'drawing', 'slate', 'tea', 'chalk'].includes(name);
      m.matrixAutoUpdate = false;
      if (id) (movers[id] ??= new THREE.Group()).add(m);
      else still.add(m);
    }
    for (const id in movers) movers[id].name = id;
    room.add(still, live, ...Object.values(movers));
    await pause();

    /* 해. 밤에는 같은 빛 하나가 등이 되었다가 달이 된다. 빛의 수가 바뀌면 셰이더를 모두 다시 만들어야 한다 */
    const sun = BULB ? new THREE.SpotLight(0xffffff, Math.PI) : new THREE.DirectionalLight(new THREE.Color(...LIGHT.sun), Math.PI);
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW, SHADOW);
    sun.shadow.radius = 3.5;
    sun.shadow.normalBias = 0.04;
    sun.shadow.bias = -0.0004;
    sun.target.position.set(...def.AIM);
    sun.position
      .set(...SUN)
      .multiplyScalar(14)
      .add(sun.target.position);
    const { SPAN = 5.6 } = def,
      [far, high] = Array.isArray(SPAN) ? SPAN : [SPAN, Math.max(5.2, SPAN)]; // 그림자를 재는 너비와 높이의 반
    if (!BULB) Object.assign(sun.shadow.camera, { left: -far, right: far, top: high, bottom: -high, near: 1, far: 30 });
    if (def.SPAN) sun.shadow.normalBias = 0.05;
    // 보이지 않고 그림자만 지는 가리개
    if (def.SHADE) {
      const { axis, at: where, walls } = def.SHADE, // axis쪽 벽에서 walls([a0, a1, b0, b1]들)만 막는다
        at = [],
        spot = (a, b) => (axis === 'y' ? [a, where, b] : [where, a, b]);
      for (const [a0, a1, b0, b1] of walls) for (const p of [[a0, b0], [a1, b0], [a1, b1], [a0, b0], [a1, b1], [a0, b1]]) at.push(...spot(...p)); // prettier-ignore
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      const shade = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
      shade.castShadow = true;
      shade.layers.set(SHADE);
      shade.frustumCulled = false;
      room.add(shade);
    }
    room.add(sun, sun.target);
    // 상자의 널. 밤에는 어둡고, 불을 끄면 달빛처럼 푸르다
    function tone() {
      const c = !MOON ? [1, 1, 1] : night === false ? [0.09, 0.15, 0.3] : [0.4, 0.4, 0.4];
      lone.color.setRGB(...c);
      boarding.color.setRGB(0.3 * c[0], 0.17 * c[1], 0.095 * c[2]);
    }
    let night = null, // 지금 등이 켜져 있는가
      glow = 1.15;
    // lamp와 moon은 등과 달의 밝기. 등이 완전히 꺼진 뒤에 달로 바꾼다
    function shine({ lamp, moon }) {
      const on = lamp > 0,
        k = on ? lamp : moon / MOON.GAIN,
        from = on ? LIGHT : MOON.LIGHT;
      if (night !== on) {
        night = on;
        sun.angle = on ? BULB.angle : Math.atan(def.SPAN / 14);
        sun.penumbra = on ? BULB.soft : 0.05;
        sun.decay = on ? 2 : 0;
        sun.shadow.camera.near = on ? 0.25 : 5;
        sun.shadow.camera.far = on ? 12 : 26;
        sun.shadow.bias = on ? -0.002 : -0.0006;
        sun.shadow.normalBias = on ? 0.02 : 0.05;
        if (on) (sun.position.set(...BULB.at), sun.target.position.set(...BULB.aim));
        else
          (sun.target.position.set(...def.AIM),
            sun.position
              .set(...MOON.SUN)
              .multiplyScalar(14)
              .add(sun.target.position));
        if (now === set) tone();
        for (const m of baking) m.lightMap = on ? baked : dark;
        M.paper.map = M.paper.emissiveMap = on ? paper : dusk;
        if (set?.moonEnv) for (const m of [...movable, ...metal]) m.envMap = on ? set.env : set.moonEnv;
      }
      sun.color.setRGB(...from.sun.map(c => c * k));
      for (const m of baking) m.lightMapIntensity = RANGE * Math.PI * k;
      for (const m of [...movable, ...metal]) m.envMapIntensity = (metal.includes(m) ? 1.1 : 1.15) * k;
      glow = 1.15 * k;
      M.paper.emissive.setRGB(...from.paper.map(c => c * k));
      M.bulb.emissive.setRGB(3 * lamp, 2.3 * lamp, 1.3 * lamp);
      beam.opacity = def.BEAM.opacity * moon;
      dots.material.opacity = on ? 0.3 * lamp : 0.6 * moon;
    }

    /* 창으로 든 볕에 뜬 먼지와 빛줄기. pane(u, v)는 창의 한 점 */
    const air = new THREE.Group(),
      beam = new THREE.MeshBasicMaterial({
        map: ray,
        color: '#ffd9a0',
        transparent: true,
        opacity: 0.095,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
    beam.color.set(def.BEAM.color);
    beam.opacity = def.BEAM.opacity;
    for (let i = 0; i < 5; i++) {
      const g = new THREE.BufferGeometry(),
        v = 0.045 + (0.91 * i) / 4,
        a = def.pane(0, v),
        b = def.pane(1, v),
        go = p => p.map((c, k) => c - SUN[k] * def.BEAM.far);
      g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...go(a), ...go(b), ...b], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      air.add(new THREE.Mesh(g, beam));
    }
    const r = random(3),
      dust = new THREE.BufferGeometry(),
      motes = Array.from({ length: MOTES }, () => [r(), r(), r(), r() * 7, 0.5 + r()]),
      spots = new Float32Array(MOTES * 3);
    dust.setAttribute('position', new THREE.BufferAttribute(spots, 3));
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

    // 앞면의 커서는 종이에 비치는 거대한 손가락 그림자다
    const finger = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 5.1),
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        opacity: 0,
        map: drawn(256, 768, (to, w, h) => {
          // 작게 그려 두 배씩 늘리면 가장자리가 흐려진다. 흐리게 그리는 기능이 없는 브라우저에서도 같다
          const small = document.createElement('canvas'),
            c = small.getContext('2d');
          Object.assign(small, { width: w / 16, height: h / 16 });
          c.scale(1 / 16, 1 / 16);
          const fade = c.createLinearGradient(0, 0, 0, h);
          fade.addColorStop(0, 'rgb(30 32 44 / 0)');
          fade.addColorStop(0.7, 'rgb(30 32 44 / 1)');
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
          let from = small;
          for (const k of [8, 4, 2]) {
            const next = document.createElement('canvas');
            Object.assign(next, { width: w / k, height: h / k });
            next.getContext('2d').drawImage(from, 0, 0, w / k, h / k);
            from = next;
          }
          to.drawImage(from, 0, 0, w, h);
        }, { repeat: false }),
      }),
    ); // prettier-ignore
    room.add(finger);
    // 앞면에 잠깐 떴다 사라지는 말도 종이에 비친다
    const word = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, map: drawn(1024, 96, () => {}, { repeat: false }) }),
    );
    word.name = 'word';
    word.visible = false;
    room.add(word);
    // 방의 물건은 종이의 가장자리에서 잘리고, 그 자리를 테두리가 덮는다. 나중에 꺼내 쓰는 재료(새로 새긴 글자판)까지 모두
    const trim = planes => {
      room.traverse(m => m.material && (m.material.clippingPlanes = planes));
      for (const m of [...movable, ...baking]) m.clippingPlanes = planes;
    };
    let written = '',
      slot = null; // 말이 뜨는 자리
    trim(cut);

    /* 자리 */
    let set = null,
      unit = 90,
      origin = { x: 0, y: 0 }, // 방의 원점이 앞면의 어디인가(px)
      clock = 0;
    let wideOpen = false;
    // 방을 담은 상자. 넓은 방(WIDE)은 뒤로 돈 다음에만 앞면보다 넓어진다. 옆에서 보는 순간에 바뀌므로 티가 나지 않는다
    function crate(open) {
      wideOpen = open;
      const { w, h } = view;
      const [W, H, t, D] = [w / unit, h / unit, 0.14, ROOM.deep + 0.1],
        // 방의 양 끝. 앞면이 좁아도 WIDE만큼은 보인다
        [toLeft, toRight] = Array.isArray(def.WIDE) ? def.WIDE : [def.WIDE, def.WIDE], // 뒤에서 본 왼쪽과 오른쪽
        x0 = open && def.WIDE ? Math.min(0, origin.x / unit - toRight) : 0,
        x1 = open && def.WIDE ? Math.max(W, origin.x / unit + toLeft) : W;
      const put = (m, x, y, sx, sy) => {
        m.position.set(x, y, -D / 2 - 0.02);
        m.scale.set(sx, sy, D);
      };
      put(rim[0], x0 + t / 2, -H / 2, t, H);
      put(rim[1], x1 - t / 2, -H / 2, t, H);
      put(rim[2], (x0 + x1) / 2, -t / 2, x1 - x0, t);
      put(rim[3], (x0 + x1) / 2, -H + t / 2, x1 - x0, t);
      edge[0].set(new THREE.Vector3(1, 0, 0), -x0 - 0.02);
      edge[1].set(new THREE.Vector3(-1, 0, 0), x1 - 0.02);
      edge[2].set(new THREE.Vector3(0, -1, 0), -0.02);
      edge[3].set(new THREE.Vector3(0, 1, 0), H - 0.02);
      edge[4].set(new THREE.Vector3(0, 0, -1), 0.1);
      // 세로로 긴 화면의 위아래를 막는다. 널의 너비는 어느 방이나 40px이다
      const up = origin.y / unit - ROOM.top - 0.02,
        down = H - origin.y / unit + (ROOM.low ?? 0) - 0.34,
        tall = h > w;
      [
        [up, -up / 2],
        [down, -H + down / 2],
      ].forEach(([long, y], i) => {
        const m = panels[i];
        m.visible = tall && long > 0.1;
        if (!m.visible) return;
        m.position.set((x0 + x1) / 2, y, -ROOM.deep - 0.07);
        m.scale.set(x1 - x0, long, 1);
        const u = ((x1 - x0) * unit) / 160,
          v = (long * unit) / 160;
        m.geometry.attributes.uv.array.set([0, v, u, v, 0, 0, u, 0]);
        m.geometry.attributes.uv.needsUpdate = true;
      });
      stencil.visible = tall && up * unit > 120;
      stencil.position.set(W / 2, -up / 2, -ROOM.deep - 0.08);
      stencil.scale.set(252 / unit, 84 / unit, 1);
    }
    set = {
      room,
      props,
      def,
      // anchor: 방의 원점이 놓일 앞면의 자리와 길이 1의 px
      fit({ anchor, lines, late, say, find, ink }) {
        ({ unit } = anchor);
        origin = { x: anchor.x, y: anchor.y };
        if (room.parent === page) room.position.set(origin.x / unit, -origin.y / unit, 0); // 빛을 담는 중이면 끝난 뒤에 back이 옮긴다
        drawPaper(paper.image, lines, { at: origin, unit, paper: sized });
        paper.needsUpdate = true;
        if (dusk) {
          drawPaper(dusk.image, late, { at: origin, unit, paper: sized });
          dusk.needsUpdate = true;
        }
        slot = say;
        written = '';
        set.cold = true;
        const inRoom = r => ({ x: (origin.x - r.left - r.width / 2) / unit, y: (origin.y - r.top - r.height / 2) / unit, w: r.width / unit, h: r.height / unit }); // prettier-ignore
        props.fit?.(
          q => inRoom(find(q)),
          q => ink(q).map(l => ({ text: l.text, x: (origin.x - l.x) / unit, size: l.size / unit, gap: (parseFloat(l.spacing) || 0) / unit, base: (l.y - l.top - l.h / 2) / unit, y: (origin.y - l.y) / unit, font: l.font })), // prettier-ignore
        );
        if (now === set) set.show();
      },
      // 이 방을 화면에 올린다
      show() {
        if (now && now !== set) now.room.visible = false;
        now = set;
        room.visible = true;
        if (guards) live.add(guards.group);
        lens();
        camera.near = 300 / unit;
        camera.far = (EYE * 3.6) / unit;
        camera.position.z = EYE / unit;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        tone();
        crate(false);
      },
      // pose는 sheet.js의 lay, near는 종이가 바로 선 정도, shot은 바로 섰을 때 화면 가운데에 둘 자리(방의 자리)
      look(pose, near, shot, lift = 0) {
        if (wideOpen !== isBack(pose)) crate(!wideOpen);
        const cx = view.w / 2 + (origin.x - shot.x * unit - view.w / 2) * near,
          cy = view.h / 2 + (origin.y - shot.y * unit - view.h / 2) * near;
        page.position.set(-cx / unit, cy / unit + lift, 0);
        sheet.position.z = -pose.pull / unit;
        sheet.rotation.set(THREE.MathUtils.degToRad(pose.tilt), THREE.MathUtils.degToRad(pose.turn), 0);
        sheet.updateMatrixWorld(true);
        cut.forEach((p, i) => p.copy(edge[i]).applyMatrix4(page.matrixWorld));
      },
      // 화면의 한 점이 종이의 어디인가. 앞면의 px로 돌려준다. out은 뒤로 튀어나온 부품의 두께
      at({ clientX, clientY }, out = def.OUT) {
        ray3.setFromCamera(new THREE.Vector2((clientX / view.w) * 2 - 1, 1 - (clientY / view.h) * 2), camera);
        const inverse = page.matrixWorld.clone().invert(),
          o = ray3.ray.origin.clone().applyMatrix4(inverse),
          d = ray3.ray.direction.clone().transformDirection(inverse),
          t = -(o.z + out) / d.z;
        return t > 0 ? { x: (o.x + d.x * t) * unit, y: -(o.y + d.y * t) * unit } : null;
      },
      project(x, y, z = 0) {
        const p = new THREE.Vector3(x, y, z).applyMatrix4(room.matrixWorld).project(camera);
        return [((p.x + 1) / 2) * view.w, ((1 - p.y) / 2) * view.h];
      },
      // 화면의 양 끝이, 종이에서 deep만큼 떨어진 자리에서는 방의 어디인가
      ends(deep) {
        const x = [0, view.w].map(clientX => (origin.x - (set.at({ clientX, clientY: view.h * 0.7 }, deep)?.x ?? 0)) / unit);
        return x[0] < x[1] ? x : x.reverse();
      },
      guard: edge => guards?.pose(edge, { env: night === false ? set.moonEnv : set.env, k: glow }),
      toRoom: ({ x, y }) => ({ x: (origin.x - x) / unit, y: (origin.y - y) / unit }),
      say(text, on, dt) {
        const m = word.material;
        m.opacity += ((on ? 0.5 : 0) - m.opacity) * Math.min(1, dt * 6);
        word.visible = m.opacity > 0.01;
        if (!on || text === written || !slot) return;
        written = text;
        const { width: w, height: h } = m.map.image,
          c = m.map.image.getContext('2d'),
          rows = text.split('\n'),
          line = slot.line ?? slot.size * 2,
          k = h / (line * rows.length); // 앞면의 1px이 그림의 몇 점인가
        c.setTransform(-1, 0, 0, 1, w, 0);
        c.clearRect(0, 0, w, h);
        c.fillStyle = 'rgb(44 48 62)';
        c.textAlign = slot.left ? 'left' : 'center';
        c.textBaseline = 'middle';
        c.font = slot.font.replace(/[\d.]+px/, `${slot.size * k}px`);
        rows.forEach((row, i) => c.fillText(row, slot.left ? 0 : w / 2, (h * (i + 0.5)) / rows.length));
        m.map.needsUpdate = true;
        word.scale.set(w / k / unit, h / k / unit, 1);
        const { x, y } = slot.left ? { x: slot.x + w / k / 2, y: slot.y + (line * rows.length) / 2 } : slot;
        word.position.set((origin.x - x) / unit, (origin.y - y) / unit, 0.008);
      },
      point(at, dt, show) {
        const m = finger.material;
        m.opacity += ((show && at ? 0.5 : 0) - m.opacity) * Math.min(1, dt * 12);
        finger.visible = m.opacity > 0.01;
        if (at) finger.position.set((origin.x - at.x) / unit, (origin.y - at.y) / unit + 2.35, 0.012);
      },
      pose(actor, dt) {
        clock += dt;
        props.pose(actor, dt, clock);
        for (const id in movers) {
          // 앞에서 본 움직임을 뒤에서 본 것으로 바꾼다. 획의 한가운데를 축으로 돈다
          const { x, y, tilt } = actor.sway.strokes[id],
            { x: sx, y: sy, h } = def.strokes[id],
            [px, py, s, c] = [-sx, sy + h / 2, Math.sin(tilt), Math.cos(tilt)];
          movers[id].rotation.z = tilt;
          movers[id].position.set(px - (px * c - py * s) - x, py - (px * s + py * c) + y, 0);
        }
        if (BULB) shine(actor);
        for (let i = 0; i < MOTES; i++) {
          const [a, b, c, p, v] = motes[i],
            t = ((a + clock * 0.006 * v) % 1) * def.BEAM.far * 0.86,
            [x, y, z] = def.pane(b, c);
          spots[i * 3] = x - SUN[0] * t + Math.sin(clock * 0.3 * v + p) * 0.12;
          spots[i * 3 + 1] = Math.max(0.03, y - SUN[1] * t + Math.sin(clock * 0.23 * v + p * 2) * 0.16);
          spots[i * 3 + 2] = Math.max(0.05, z - SUN[2] * t + Math.cos(clock * 0.27 * v + p) * 0.12);
        }
        dust.attributes.position.needsUpdate = true;
      },
      // 뒤집힌 모습을 보이지 않게 한 번 그려 둔다. 새로 그린 종이와 모양들이 이때 그래픽 장치로 올라가, 뒤집는 순간에 몰리지 않는다
      warm() {
        set.show();
        set.look({ turn: 170, tilt: 6, pull: 0 }, 0, { x: 0, y: 1 });
        renderer.render(scene, camera);
        set.cold = false;
      },
      // 방의 빛을 한 번 담아, 구운 빛이 없는 인형과 물건에 비춘다. 여러 틈에 나눠 준비한다
      async prepare(actor) {
        set.pose(actor, 0);
        const flat = new THREE.Scene(),
          eye = new THREE.PerspectiveCamera(90, 1, 0.05, 40),
          wide = [0, 1, 2, 3].map(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e3));
        live.visible = air.visible = finger.visible = false;
        trim(wide);
        room.visible = true;
        flat.add(room);
        room.rotation.y = 0;
        room.position.set(0, 0, 0);
        const back = () => {
          room.visible = false; // 켜 두면 준비하는 사이에 그리는 다른 방에 해가 둘이 되어 셰이더를 모두 다시 만든다
          page.add(room);
          room.rotation.y = Math.PI;
          room.position.set(origin.x / unit, -origin.y / unit, 0);
        };
        // 기다리는 동안 다른 방을 그릴 수 있게, 셰이더와 무늬를 미리 만들어 둔다
        await renderer.compileAsync(flat, eye, flat);
        await pause();
        const maps = new Set(Object.values(M).flatMap(m => [m.map, m.bumpMap, m.emissiveMap]).filter(Boolean)); // prettier-ignore
        for (const t of new Set([...maps, baked, dark, paper, dusk, word.material.map].filter(Boolean))) {
          renderer.initTexture(t);
          await pause();
        }
        const trial = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
        renderer.setRenderTarget(trial);
        renderer.toneMapping = THREE.NoToneMapping;
        const ready = renderer.compileAsync(flat, eye, flat);
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.setRenderTarget(null);
        await ready;
        trial.dispose();
        await pause();
        if (BULB) shine({ lamp: 1, moon: 0 }); // 불을 끈 뒤에 지은 방도 등불부터 담는다
        const baker = new THREE.PMREMGenerator(renderer);
        set.env = baker.fromScene(flat, 0.02, 0.05, 40, { size: 128, position: new THREE.Vector3(...def.HEART) }).texture;
        if (BULB) {
          shine({ lamp: 0, moon: MOON.GAIN });
          set.moonEnv = baker.fromScene(flat, 0.02, 0.05, 40, { size: 128, position: new THREE.Vector3(...def.HEART) }).texture;
          shine({ lamp: 1, moon: 0 });
        }
        baker.dispose();
        back();
        trim(cut);
        for (const m of [...movable, ...metal]) {
          m.envMap = set.env;
          m.envMapIntensity = metal.includes(m) ? 1.1 : 1.15;
          m.envMapRotation.y = Math.PI;
          m.needsUpdate = true;
        }
        live.visible = air.visible = finger.visible = true;
        await pause();
        const own = new Set(movable.map(m => m.map).filter(Boolean));
        for (const t of own) (renderer.initTexture(t), await pause());
        // 다른 방이 켜져 있으면 이 방의 셰이더만 만들어 둔다
        const other = now && now !== set ? now : null;
        room.visible = true;
        // 뒤의 것은 빛이 이 방의 것뿐인 자리에서 만든다. 장면을 통째로 넘기면 숨은 방의 재료까지 이 방의 빛으로 다시 만든다
        const wait = renderer.compileAsync(other ? room : scene, camera, other ? flat : null);
        if (other) room.visible = false;
        await wait;
        await pause();
        if (!other) {
          set.warm();
          await pause();
        }
        set.ready = true;
      },
    };
    return set;
  }

  return {
    renderer,
    scene,
    add,
    size(w, h) {
      view = { w, h };
      const ratio = Math.min(2, devicePixelRatio, Math.sqrt(MOST / (w * h)));
      renderer.setDrawingBufferSize(w, h, ratio);
    },
    // 창을 끄는 동안에는 그림판의 크기를 그대로 두고 눈만 맞춘다. 그림판을 다시 만드는 일은 멈춘 다음에 한 번만 한다
    peek(w, h) {
      view = { w, h };
      lens();
    },
    async guard() {
      const made = await createEdgeProps({ T, cut, pause });
      for (const t of new Set(made.materials.flatMap(m => [m.map, m.bumpMap]).filter(Boolean))) (renderer.initTexture(t), await pause());
      for (const m of made.materials) ((m.envMap = now.env), (m.envMapIntensity = 1.15));
      now.room.getObjectByName('live').add(made.group);
      made.group.position.y = -99; // 준비하는 동안 뒤집어도 보이지 않는 자리
      made.group.visible = true;
      await renderer.compileAsync(scene, camera);
      made.group.traverse(m => (m.frustumCulled = false));
      now.warm();
      made.group.traverse(m => (m.frustumCulled = true));
      made.group.visible = false;
      made.group.position.y = 0;
      guards = made;
      now.show();
    },
    now: () => now,
    draw: () => renderer.render(scene, camera),
  };
}
