// 뒷면의 무대. 앞면에 놓인 부품의 자리를 재서, 좌우를 뒤집은 자리에 그 부품의 뒷면을 놓고 층을 짓는다.
// 부품이 무엇인지는 모른다. 길이는 일꾼의 키가 1이고, 앞면의 px를 unit으로 나눈 것이다.
import * as THREE from 'three';
import { EYE } from './sheet.js';
import { clamp, ease, random } from './util.js';
import { createBody } from './worker/body.js';
import { createDoll } from './worker/doll.js';
import { STAND } from './worker/stand.js';
import { block, drawn, fuse, glowing, paint, shine, smudge, wood } from './worker/material.js';

const DEEP = 2.3; // 일꾼이 딛는 선반의 깊이

// 물건에 비치는 둘레: 위에는 따뜻한 작업등, 뒤에는 환한 종이 창, 아래에는 나무 바닥에서 되비친 빛.
// 그림 파일 없이 작은 방을 지어 HDR 환경광으로 굽는다. 한 번만 구우므로 돌리는 동안에는 거의 공짜다
function surroundings(renderer) {
  const room = new THREE.Scene(),
    put = (color, power, w, h, x, y, z) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, 0.1),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: '#83838a', side: THREE.BackSide })));
  put('#dfe9ff', 1.7, 26, 20, 0, 2, -10);
  put('#b7a28c', 0.8, 30, 30, 0, -9, 4);
  put('#fff8ee', 9, 5, 4, 5, 11, 7);
  put('#ffeeda', 4, 3, 7, -10, 4, 7);
  const baker = new THREE.PMREMGenerator(renderer),
    { texture } = baker.fromScene(room, 0.03);
  baker.dispose();
  return texture;
}

export function createBack(canvas, { unit, yaw }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; // 밝은 데가 하얗게 뭉개지지 않는다
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  // 뒤의 어두운 작업장. 가운데가 은은하게 밝다
  scene.background = drawn(256, 256, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h / 2, w * 0.75);
    g.addColorStop(0, '#4d3f34');
    g.addColorStop(1, '#1d1713');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  scene.environment = surroundings(renderer);
  scene.environmentIntensity = 0.85;
  // sheet는 화면의 가운데를 축으로 도는 종이, page는 앞면의 왼쪽 위가 원점, rear는 뒤에서 본 자리(x가 뒤집힌다)
  const sheet = new THREE.Group(),
    page = new THREE.Group(),
    rear = new THREE.Group();
  rear.rotation.y = Math.PI;
  scene.add(sheet);
  sheet.add(page);
  page.add(rear);

  /* 빛: 종이 창에서 비쳐 드는 찬 빛과 매달린 작업등의 따뜻한 빛 */
  const LAMP = new THREE.Color('#fff4e6'),
    MOON = new THREE.Color('#9db8ff'),
    lamp = new THREE.DirectionalLight('#fff4e6', 2.1);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.radius = 2.2;
  lamp.shadow.normalBias = 0.045;

  // 앞면이 어두워지면 켜지는 작업등. 화면에 가까운 층부터 셋만 진짜로 비춘다
  const lights = [0, 1, 2].map(() => new THREE.PointLight('#ffb765', 0, 16, 1));
  let gloom = 0, // 어두운 정도
    out = 0, // 불이 꺼진 정도. 모두 집에 갔다
    dolls = [],
    washes = [], // 작업등이 번진 자리
    booth = null; // 증명사진을 찍는 자리

  const pine = wood('#c9aa82', '#93744f', { seed: 9 }),
    planks = [wood('#cdb08a', '#8f7150', { seed: 12 }), wood('#c2a37c', '#846645', { seed: 21 }), wood('#d6bc98', '#98795a', { seed: 33 })],
    sack = paint('#b7a27c', 1),
    iron = paint('#3a4048', 0.5),
    glow = new THREE.MeshBasicMaterial({ color: '#ffe9b8' });

  // 앞면의 커서는 위에서 내려오는 거대한 손가락 그림자로 비친다
  const finger = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 4.2),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0,
      map: drawn(128, 384, (c, w, h) => {
        // 손끝은 또렷하고 위로 갈수록 흐려진다. 마디에서 살짝 굵어진다
        const fade = c.createLinearGradient(0, 0, 0, h);
        fade.addColorStop(0, 'rgb(38 51 77 / 0)');
        fade.addColorStop(0.75, 'rgb(38 51 77 / 1)');
        c.filter = 'blur(3px)';
        c.fillStyle = fade;
        const m = w / 2,
          tip = h - 12;
        c.beginPath();
        c.moveTo(m - 52, -20);
        c.bezierCurveTo(m - 56, h * 0.4, m - 34, h * 0.55, m - 36, h * 0.72);
        c.bezierCurveTo(m - 38, h * 0.86, m - 34, tip, m, tip);
        c.bezierCurveTo(m + 34, tip, m + 38, h * 0.86, m + 36, h * 0.72);
        c.bezierCurveTo(m + 34, h * 0.55, m + 56, h * 0.4, m + 52, -20);
        c.fill();
      }),
    }),
  );

  // 큰 창에서는 그릴 점이 몇 배로 늘어난다. 점의 수에 한도를 두고, 그래도 느린 기기에서는 더 줄인다
  const MOST = 6e6;
  let sharp = 1;
  const fit = () => {
    const { w, h } = view,
      ratio = Math.min(2, devicePixelRatio, Math.sqrt(MOST / (w * h)));
    renderer.setPixelRatio(Math.max(Math.min(1, ratio), ratio * sharp));
    renderer.setSize(w, h, false);
  };
  // 작업등은 어두울 때만 계산에 넣는다. 꺼져 있어도 켜 둔 만큼 느려지기 때문이다
  const switchOn = on => lights.forEach(l => (l.visible = on));
  switchOn(false);

  let W = 1, // 종이의 크기(px)
    H = 1,
    view = { w: 1, h: 1 },
    parts = [],
    rows = [], // 화면 밖에 있으면 그리지 않는 것들 [{ group, y, tall }]
    lamps = [], // 작업등의 자리
    warmed = 0, // 미리 그려 둔 층의 수
    crew = null; // 화면을 따라다니는 부품(스크롤)

  // 앞면의 글자가 비치는 벽. 앞면과 같은 방향으로 그리고, 뒤에서 보는 판에는 좌우를 뒤집어 붙인다
  function wall({ lines, marks }) {
    const all = new THREE.Group(),
      n = Math.ceil(H / 1300),
      high = H / n,
      r = Math.min(1.5, 4000 / W);
    // 길게 이어진 종이라 여러 장으로 나눠 그린다. 그래야 글자가 흐려지지 않는다
    for (let i = 0; i < n; i++) {
      const map = drawn(Math.round(W * r), Math.round(high * r), (c, w, h) => {
        c.fillStyle = '#d6e0f3';
        c.fillRect(0, 0, w, h);
        c.scale(r, r);
        c.translate(0, -i * high);
        c.fillStyle = '#a3b2d0';
        c.textBaseline = 'middle';
        // 앞면의 작은 단추가 비치는 자국. 뒤에서도 어디를 누를지 보인다
        c.strokeStyle = '#a3b2d0';
        c.textAlign = 'center';
        for (const m of marks) {
          c.lineWidth = 2;
          c.fillStyle = '#e4ebf9';
          c.beginPath();
          c.roundRect(m.x + 1, m.y + 1, m.w - 2, m.h - 2, m.round);
          c.fill();
          c.stroke();
          c.fillStyle = '#7f92ba';
          c.font = m.font;
          c.letterSpacing = '0px';
          c.fillText(m.text, m.x + m.w / 2, m.y + m.h / 2 + 1);
        }
        c.textAlign = 'left';
        c.fillStyle = '#a3b2d0';
        for (const line of lines) {
          if (line.y < i * high - 200 || line.y > (i + 1) * high + 200) continue;
          c.font = line.font;
          c.letterSpacing = line.spacing === 'normal' ? '0px' : line.spacing;
          c.fillText(line.text, line.x, line.y);
        }
      });
      map.wrapS = THREE.RepeatWrapping;
      map.repeat.x = -1;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W / unit, high / unit), glowing(map));
      m.position.set(-W / unit / 2, -((i + 0.5) * high) / unit, 0);
      m.receiveShadow = true;
      all.add(m);
    }
    return all;
  }

  // 얼룩이 종이나 선반 밖으로 새지 않게 양옆을 자른다
  function trim(m, left, right) {
    const { position: p, uv } = m.geometry.attributes,
      { width } = m.geometry.parameters;
    for (let i = 0; i < p.count; i++) {
      const x = clamp(m.position.x + p.getX(i), left, right) - m.position.x;
      p.setX(i, x);
      uv.setX(i, x / width + 0.5);
    }
  }

  // 널빤지를 나란히 깐 바닥. 조금씩 다른 나무라 이음매가 보인다
  function boards(to, wide, deep, x, y, z, seed) {
    const n = Math.round(deep / 0.36),
      each = deep / n;
    for (let i = 0; i < n; i++) to.add(block(wide, 0.1, each - 0.012, x, y - 0.05, z + (i + 0.5) * each, planks[(i * 2 + seed) % 3]));
  }

  // 담당이 따로 없는 것을 드는 일꾼의 좁은 발판
  function ledge(x, y, seed) {
    const g = new THREE.Group();
    boards(g, 1.7, 0.95, x, y, 0, seed);
    for (const s of [-1, 1]) {
      const brace = block(0.07, 0.85, 0.07, x + s * 0.6, y - 0.38, 0.36, pine);
      brace.rotation.x = 0.85;
      g.add(brace);
    }
    const nook = smudge('#3a2412', 0.45, 2, 0.5);
    nook.rotation.x = -Math.PI / 2;
    nook.position.set(x, y + 0.003, 0);
    trim(nook, x - 0.85, x + 0.85);
    return fuse(g).add(nook);
  }

  // 한 층: 선반, 받침, 작업등, 그리고 일꾼이 닿지 않는 자리의 잡동사니. from과 to는 부품들의 양 끝, room은 위 선반까지의 높이
  function floor(from, to, y, room, seed) {
    const g = new THREE.Group(),
      roomy = W / unit > 18,
      side = roomy ? 4 : 0.12, // 넓은 화면에서는 바퀴 돌리는 발판의 자리를 비워 둔다
      left = Math.max(from - 3.2, Math.min(from - 0.3, side - W / unit)),
      right = Math.min(to + 3.2, -0.12),
      wide = right - left,
      mid = (left + right) / 2,
      r = random(seed);
    boards(g, wide, DEEP, mid, y, 0, seed);
    g.add(block(wide, 0.13, 0.08, mid, y - 0.16, DEEP - 0.12, pine));
    // 벽과 선반이 만나는 구석, 선반 밑의 그늘
    const nook = smudge('#3a2412', 0.5, wide * 1.1, 0.7),
      under = smudge('#4a4f66', 0.5, wide * 1.15, 1.5),
      stains = [nook, under];
    nook.rotation.x = -Math.PI / 2;
    nook.position.set(mid, y + 0.003, 0);
    under.position.set(mid, y - 0.2, 0.006);
    trim(nook, left, right);
    trim(under, 0.16 - W / unit, -0.16);
    for (const p of [Math.max(left + 0.1, from - 1.6), Math.min(right - 0.1, to + 1.6)]) {
      const brace = block(0.09, 1.9, 0.09, p, y - 0.78, 0.85, pine);
      brace.rotation.x = 0.95;
      g.add(brace);
    }
    // 작업등. 위 선반이 가까우면 짧게 매단다
    // 글자를 가리지 않게 부품의 바깥쪽에 단다
    const lx =
        right > to + 0.7
          ? Math.min(to + 0.75 + r() * 0.3, right - 0.25)
          : left < from - 0.7
            ? Math.max(from - 0.85, left + 0.25)
            : right - 0.3,
      top = Math.min(3.6, room - 0.55);
    if (top > 1.9 && (roomy || seed % 2)) {
      const at = Math.min(2.35, top - 0.35),
        shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 20, 1, true), iron),
        bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), glow);
      shade.position.set(lx, y + at, 1.1);
      bulb.position.set(lx, y + at - 0.08, 1.1);
      // 작업등이 벽과 바닥에 번진다
      const wash = smudge('#ffe2ab', 0.42, 5, Math.min(4.4, room)),
        pool = smudge('#ffe2ab', 0.3, 3.2, 2.3);
      wash.position.set(lx - 0.55, y + Math.min(1.75, room / 2), 0.008);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lx, y + 0.005, 1.1);
      trim(wash, 0.16 - W / unit, -0.16);
      trim(pool, left, right);
      stains.push(wash, pool);
      washes.push([wash.material, 0.42], [pool.material, 0.3]);
      const cord = top - at + 0.05;
      g.add(shade, bulb, block(0.015, cord, 0.015, lx, y + at + cord / 2, 1.1, iron), block(0.07, 0.07, 1.2, lx, y + top, 0.6, pine));
      lamps.push([lx, y + at - 0.25, 1.25]);
    }
    // 모래주머니와 사다리. 자리가 있을 때만
    const pile = [
      [0, 0.1, 0.5],
      [0.4, 0.1, 0.6],
      [0.2, 0.28, 0.55],
    ];
    if (right > to + 2.3)
      for (const [dx, dy, dz] of pile) {
        const bag = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), sack);
        bag.scale.set(1, 0.44, 0.7);
        bag.rotation.y = r() - 0.5;
        bag.position.set(to + 1.65 + dx, y + dy, dz);
        bag.castShadow = bag.receiveShadow = true;
        g.add(bag);
      }
    if (left < from - 2.4 && room > 2.8) {
      const ladder = new THREE.Group();
      for (const s of [-1, 1]) ladder.add(block(0.05, 2.1, 0.06, s * 0.2, 1.05, 0, pine));
      for (let i = 0; i < 6; i++) ladder.add(block(0.4, 0.045, 0.045, 0, 0.25 + i * 0.32, 0, pine));
      ladder.position.set(from - 1.95, y, 0.75);
      ladder.rotation.x = -0.3;
      g.add(ladder);
    }
    return fuse(g).add(...stains);
  }

  return {
    camera,
    // list는 [{ part, rect }]. rect는 앞면에서 잰 px, 따로 놓이는 자리가 없으면 null
    build(list, size, ink) {
      rear.traverse(m => {
        if (m === finger || !m.isMesh) return;
        m.geometry.dispose();
        for (const one of [m.material].flat()) one.map?.dispose();
      });
      rear.clear();
      parts = list;
      crew = null;
      W = size.w;
      H = size.h;
      const sheets = wall(ink);
      rear.add(lamp, lamp.target, finger, sheets);
      // 종이의 두께: 뒤에 댄 나무 틀
      const w = W / unit,
        h = H / unit;
      for (const x of [-0.08, -w + 0.08]) rear.add(block(0.16, h, 0.5, x, -h / 2, 0.25, pine));
      for (const y of [-0.08, -h + 0.08]) rear.add(block(w, 0.16, 0.5, -w / 2, y, 0.25, pine));
      rows = sheets.children.map((group, i, { length: n }) => ({ group, y: (-(i + 1) * H) / n / unit, tall: H / n / unit }));
      lamps = [];
      washes = [];
      warmed = 0;
      const shelves = [];
      list.forEach(({ part, rect }, i) => {
        const { group, at = 0 } = part.back;
        rear.add(group);
        if (!rect) return (crew = { group, w: 2.7 });
        const x = -(rect.left + rect.width / 2) / unit,
          y = -(rect.top + rect.height) / unit,
          half = rect.width / unit / 2,
          tall = rect.height / unit;
        group.position.set(x, y, 0);
        rows.push({ group, y, tall });
        if (part.kind.ledge) {
          const g = ledge(x + at, y, i);
          rear.add(g);
          rows.push({ group: g, y, tall });
          return;
        }
        if (part.kind.hung) return;
        // 아래를 나란히 맞춘 부품들은 선반 하나를 함께 쓴다
        const same = shelves.find(s => Math.abs(s.y - y) < 0.35 && x - half < s.to + 7 && x + half > s.from - 7);
        if (same) Object.assign(same, { y: Math.min(same.y, y), from: Math.min(same.from, x - half), to: Math.max(same.to, x + half) });
        else shelves.push({ y, from: x - half, to: x + half });
      });
      shelves.forEach((s, i) => {
        const above = shelves.filter(o => o.y > s.y + 0.4).map(o => o.y - s.y),
          g = floor(s.from, s.to, s.y, Math.min(9, ...above), i + 3);
        rear.add(g);
        rows.push({ group: g, y: s.y, tall: 4 });
      });
      rear.add(...lights);
      dolls = [];
      rear.traverse(m => m.userData.band && dolls.push(m));
      for (const d of dolls) d.visible = out < 0.97;
      if (!crew) return;
      // 바퀴를 돌리는 일꾼들의 발판. 두 줄에 매달려 화면을 따라 오르내린다
      boards(crew.group, crew.w, 1.4, 0, 0, 0.05, 2);
      for (const s of [-1, 1]) crew.group.add(block(0.03, 60, 0.03, s * (crew.w / 2 - 0.08), 30, 0.75, sack));
    },
    resize() {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      view = { w, h };
      fit();
      camera.fov = (2 * Math.atan(h / 2 / EYE) * 180) / Math.PI;
      camera.aspect = w / h;
      camera.near = 120 / unit;
      camera.far = (EYE * 3) / unit;
      camera.position.z = EYE / unit;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    // pose는 sheet.js의 lay, top은 앞면이 스크롤된 거리, scale은 뒷면을 보는 크기, focus는 크게 볼 때 가운데에 둘 자리
    look(pose, top, scale, focus) {
      // 앞면이 보이는 동안에는 앞면과 똑같은 자리를 축으로 돈다. 뒤집힌 뒤에 볼 것이 한눈에 들도록 옮긴다
      const b = ease(clamp((pose.turn - 92) / (180 - yaw - 92), 0, 1)),
        shown = view.h / scale / 2,
        middle = H < shown * 2 ? H / 2 : clamp(top + view.h / 2, shown - 40, H - shown + 40);
      let x = W / 2,
        y = top + view.h / 2;
      y += ((focus ? focus.y + top - focus.top : middle) - y) * b;
      if (focus) x += (focus.x - x) * b;
      page.position.set(-x / unit, y / unit, 0);
      sheet.position.z = -pose.pull / unit;
      sheet.rotation.set(THREE.MathUtils.degToRad(pose.tilt), THREE.MathUtils.degToRad(pose.turn), 0);
      if (crew) {
        const w = W / unit;
        // 앞면의 스크롤 막대가 있는 쪽. 좁은 화면에서는 부품과 겹치지 않게 위로 올라간다
        crew.group.position.set(-w + Math.max(crew.w / 2 + 0.25, w * 0.14), -(y - shown * (w > 12 ? 0.3 : 0.36)) / unit, 0);
      }
      // 화면 밖의 층은 그리지 않는다
      const reach = shown / unit + 1.5;
      for (const { group, y: at, tall } of rows) group.visible = at < reach - y / unit && at + tall > -reach - y / unit;
      if (gloom > 0.01) {
        const close = [...lamps].sort((a, b) => Math.abs(a[1] + y / unit) - Math.abs(b[1] + y / unit));
        lights.forEach((l, i) => close[i] && l.position.set(...close[i]));
      }
      lamp.target.position.set(-x / unit, -y / unit, 0);
      lamp.position.copy(lamp.target.position).add(new THREE.Vector3(6, 12, 15));
      const half = Math.min(15, Math.max(shown, Math.min(W, view.w / scale) / 2) / unit + 1);
      Object.assign(lamp.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 50 });
      lamp.shadow.camera.updateProjectionMatrix();
      sheet.updateMatrixWorld(true);
    },
    // 앞면이 어두워지면 창에서 드는 빛이 사라지고 작업등만 남는다
    // dark는 0(낮)에서 1(어두운 앞면)까지, off는 불이 꺼졌는가
    mood(dark, dt, off = 0) {
      if (gloom === Math.max(dark, off) && out === off) return;
      gloom += clamp(Math.max(dark, off) - gloom, -dt * 3, dt * 3);
      out += clamp(off - out, -dt * 1.1, dt * 1.1);
      for (const d of dolls) d.visible = out < 0.97; // 다 어두워지면 집에 갔다
      for (const [m, opacity] of washes) m.opacity = opacity * (1 - out * 0.95);
      const k = 1 - gloom,
        lit = 1 - out * 0.86;
      switchOn(gloom > 0);
      lamp.intensity = (0.3 + 1.8 * k) * lit;
      lamp.color.set(LAMP).lerp(MOON, out);
      scene.environmentIntensity = (0.24 + 0.61 * k) * lit;
      scene.backgroundIntensity = 0.25 + 0.75 * k;
      shine((0.07 + 0.35 * k) * lit);
      glow.color.set('#ffe9b8').multiplyScalar(1 - out * 0.93);
      for (const l of lights) l.intensity = gloom * 7 * (1 - out);
    },
    // 화면의 한 점이 종이의 어디인가. 앞면의 px로 돌려준다
    at({ clientX, clientY }) {
      const box = canvas.getBoundingClientRect(),
        caster = new THREE.Raycaster();
      caster.setFromCamera(
        new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2),
        camera,
      );
      const inverse = page.matrixWorld.clone().invert(),
        o = caster.ray.origin.applyMatrix4(inverse),
        d = caster.ray.direction.transformDirection(inverse),
        t = -o.z / d.z;
      return t > 0 ? { x: (o.x + d.x * t) * unit, y: -(o.y + d.y * t) * unit } : null;
    },
    // 종이 위의 자리가 화면의 어디인가. 앞뒤가 맞는지 검사할 때 쓴다
    project(x, y) {
      const p = new THREE.Vector3(x / unit, -y / unit, 0).applyMatrix4(page.matrixWorld).project(camera);
      return [((p.x + 1) / 2) * view.w, ((1 - p.y) / 2) * view.h];
    },
    // 부품의 가운데에서 잰 앞면의 px를, 가운데 아래에서 잰 뒷면의 길이로 바꾼다
    toBack: ({ x, y }, height) => ({ x: -x / unit, y: (height / 2 - y) / unit }),
    point(at, show) {
      finger.material.opacity = show && at ? 0.5 : 0;
      if (!at) return;
      const over = parts.find(({ rect: r }) => r && at.x > r.left && at.x < r.left + r.width && at.y > r.top && at.y < r.top + r.height);
      finger.position.set(-at.x / unit, -at.y / unit + 1.95, over ? over.part.back.face() + 0.01 : 0.02);
    },
    // 층마다 한 번씩 미리 그려 둔다. 그림과 재료가 그래픽 카드에 올라가 있어야 처음 스크롤할 때 멈칫하지 않는다.
    // 한 번 부를 때마다 조금씩 하고, 다 했으면 참을 돌려준다. 밝을 때와 어두울 때를 모두 준비한다
    warm() {
      const at = warmed++,
        row = rows[at % rows.length],
        night = at >= rows.length;
      if (!row || at >= rows.length * 2) return true;
      const shown = rows.map(r => r.group.visible),
        lit = lights[0].visible,
        size = renderer.getSize(new THREE.Vector2()),
        culled = [];
      rows.forEach(r => (r.group.visible = r === row));
      row.group.traverse(m => m.frustumCulled && (culled.push(m), (m.frustumCulled = false)));
      switchOn(night);
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 1, 1);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      renderer.setScissor(0, 0, size.x, size.y);
      culled.forEach(m => (m.frustumCulled = true));
      switchOn(lit);
      rows.forEach((r, i) => (r.group.visible = shown[i]));
      return false;
    },
    // 느린 기기에서는 조금 흐려도 매끄럽게
    soften() {
      if (sharp < 0.55) return;
      sharp *= 0.85;
      fit();
    },
    // 증명사진. 작은 사진관을 따로 두고 한 귀퉁이에 그린 것을 옮겨 담는다. 사진마다 자세가 다르다
    photo({ band, size, pose, seed }, px = 220) {
      booth ??= new THREE.Scene();
      booth.environment = scene.environment;
      booth.background = new THREE.Color('#dfe8fb');
      const doll = createDoll({ band, size }),
        body = createBody({ ...STAND, ...pose }),
        light = new THREE.DirectionalLight('#fff4e6', 1.6),
        eye = new THREE.PerspectiveCamera(17, 1, 0.1, 10),
        picture = document.createElement('canvas'),
        ratio = renderer.getPixelRatio(),
        side = Math.min(px, view.w, view.h),
        dots = Math.round(side * ratio);
      body.plant();
      for (let i = 0; i < 90; i++) body.step(1 / 60);
      doll.pose(body, 0);
      light.position.set(1.5 - (seed % 3) * 0.4, 2, 2.5);
      eye.position.set(0, 0.74, 2.6);
      eye.lookAt(0, 0.71, 0);
      booth.add(doll.group, light, light.target);
      renderer.setViewport(0, 0, side, side);
      renderer.setScissor(0, 0, side, side);
      renderer.setScissorTest(true);
      renderer.render(booth, eye);
      picture.width = picture.height = px;
      picture.getContext('2d').drawImage(canvas, 0, canvas.height - dots, dots, dots, 0, 0, px, px);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, view.w, view.h);
      renderer.setScissor(0, 0, view.w, view.h);
      booth.clear();
      doll.group.traverse(m => m.geometry?.dispose());
      return picture;
    },
    draw() {
      for (const { part } of parts) if (part.back.group.visible) part.back.draw();
      renderer.render(scene, camera);
    },
  };
}
