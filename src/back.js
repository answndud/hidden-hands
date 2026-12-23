// 뒷면의 무대. 앞면에 놓인 부품의 자리를 재서, 좌우를 뒤집은 자리에 그 부품의 뒷면을 놓고 층을 짓는다.
// 부품이 무엇인지는 모른다. 길이는 일꾼의 키가 1이고, 앞면의 px를 unit으로 나눈 것이다.
import * as THREE from 'three';
import { EYE } from './sheet.js';
import { clamp, ease, random } from './util.js';
import { block, drawn, paint, wood } from './worker/material.js';

const DEEP = 2.3; // 일꾼이 딛는 선반의 깊이

export function createBack(canvas, { unit, yaw }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  scene.background = new THREE.Color('#2b2521');
  // sheet는 화면의 가운데를 축으로 도는 종이, page는 앞면의 왼쪽 위가 원점, rear는 뒤에서 본 자리(x가 뒤집힌다)
  const sheet = new THREE.Group(),
    page = new THREE.Group(),
    rear = new THREE.Group();
  rear.rotation.y = Math.PI;
  scene.add(sheet);
  sheet.add(page);
  page.add(rear);

  /* 빛: 종이 창에서 비쳐 드는 찬 빛과 매달린 작업등의 따뜻한 빛 */
  const lamp = new THREE.DirectionalLight('#fff0da', 1.9);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.radius = 2;
  lamp.shadow.normalBias = 0.02;
  scene.add(new THREE.HemisphereLight('#ffffff', '#cdbba4', 1.7));

  const pine = wood('#c8a274', '#9c7446', { seed: 9, repeat: [1, 8] }),
    plank = wood('#b98d5b', '#80592f', { seed: 12, repeat: [5, 0.5] }),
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

  let W = 1, // 종이의 크기(px)
    H = 1,
    view = { w: 1, h: 1 },
    parts = [],
    crew = null; // 화면을 따라다니는 부품(스크롤)

  // 앞면의 글자가 비치는 벽. 앞면과 같은 방향으로 그리고, 뒤에서 보는 판에는 좌우를 뒤집어 붙인다
  function wall(ink) {
    const r = Math.min(1.5, 4000 / Math.max(W, H)),
      map = drawn(Math.round(W * r), Math.round(H * r), (c, w, h) => {
        c.fillStyle = '#e2eafa';
        c.fillRect(0, 0, w, h);
        c.scale(r, r);
        c.fillStyle = '#b3c1da';
        c.textBaseline = 'middle';
        for (const line of ink) {
          c.font = line.font;
          c.letterSpacing = line.spacing === 'normal' ? '0px' : line.spacing;
          c.fillText(line.text, line.x, line.y);
        }
      });
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.x = -1;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(W / unit, H / unit),
      new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.4, roughness: 1 }),
    );
    m.position.set(-W / unit / 2, -H / unit / 2, 0);
    m.receiveShadow = true;
    return m;
  }

  // 한 층: 선반, 받침, 작업등, 그리고 일꾼이 닿지 않는 자리의 잡동사니
  function floor(x, y, w, seed) {
    const left = Math.max(x - w / 2 - 3.2, -W / unit + 0.12),
      right = Math.min(x + w / 2 + 3.2, -0.12),
      wide = right - left,
      mid = (left + right) / 2,
      r = random(seed);
    rear.add(block(wide, 0.1, DEEP, mid, y - 0.05, DEEP / 2, plank), block(wide, 0.16, 0.08, mid, y - 0.13, DEEP - 0.06, pine));
    for (const p of [Math.max(left + 0.1, x - w / 2 - 1.6), Math.min(right - 0.1, x + w / 2 + 1.6)]) {
      const brace = block(0.09, 1.9, 0.09, p, y - 0.78, 0.85, pine);
      brace.rotation.x = 0.95;
      rear.add(brace);
    }
    // 작업등
    const lx = x + w / 2 + (r() - 0.5) * 0.6,
      shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 20, 1, true), iron),
      bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), glow);
    shade.position.set(lx, y + 2.35, 1.1);
    bulb.position.set(lx, y + 2.27, 1.1);
    rear.add(shade, bulb, block(0.015, 1.2, 0.015, lx, y + 3, 1.1, iron), block(0.07, 0.07, 1.2, lx, y + 3.6, 0.6, pine));
    // 모래주머니와 사다리. 자리가 있을 때만
    const clear = w / 2 + 1.35;
    if (right > x + clear + 0.9)
      for (const [dx, dy, dz] of [
        [0, 0.1, 0.5],
        [0.4, 0.1, 0.6],
        [0.2, 0.28, 0.55],
      ]) {
        // prettier-ignore
        const bag = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), sack);
        bag.scale.set(1, 0.44, 0.7);
        bag.rotation.y = r() - 0.5;
        bag.position.set(x + clear + 0.3 + dx, y + dy, dz);
        bag.castShadow = bag.receiveShadow = true;
        rear.add(bag);
      }
    if (left < x - clear - 1) {
      const ladder = new THREE.Group();
      for (const s of [-1, 1]) ladder.add(block(0.05, 2.1, 0.06, s * 0.2, 1.05, 0, pine));
      for (let i = 0; i < 6; i++) ladder.add(block(0.4, 0.045, 0.045, 0, 0.25 + i * 0.32, 0, pine));
      ladder.position.set(x - clear - 0.6, y, 0.75);
      ladder.rotation.x = -0.3;
      rear.add(ladder);
    }
  }

  return {
    camera,
    // list는 [{ part, rect }]. rect는 앞면에서 잰 px, 따로 놓이는 자리가 없으면 null
    build(list, size, ink) {
      rear.traverse(m => {
        if (m === finger || !m.isMesh) return;
        m.geometry.dispose();
        m.material.map?.dispose();
      });
      rear.clear();
      parts = list;
      crew = null;
      W = size.w;
      H = size.h;
      rear.add(lamp, lamp.target, finger, wall(ink));
      // 종이의 두께: 뒤에 댄 나무 틀
      const w = W / unit,
        h = H / unit;
      for (const x of [-0.08, -w + 0.08]) rear.add(block(0.16, h, 0.5, x, -h / 2, 0.25, pine));
      for (const y of [-0.08, -h + 0.08]) rear.add(block(w, 0.16, 0.5, -w / 2, y, 0.25, pine));
      list.forEach(({ part, rect }, i) => {
        const { group } = part.back;
        rear.add(group);
        if (!rect) return (crew = { group, w: 2.7 });
        const x = -(rect.left + rect.width / 2) / unit,
          y = -(rect.top + rect.height) / unit;
        group.position.set(x, y, 0);
        floor(x, y, rect.width / unit, i + 3);
      });
      if (!crew) return;
      // 바퀴를 돌리는 일꾼들의 발판. 두 줄에 매달려 화면을 따라 오르내린다
      crew.group.add(block(crew.w, 0.1, 1.4, 0, -0.05, 0.75, plank));
      for (const s of [-1, 1]) crew.group.add(block(0.03, 60, 0.03, s * (crew.w / 2 - 0.08), 30, 0.75, sack));
    },
    resize() {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      view = { w, h };
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(w, h, false);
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
        crew.group.position.set(-w + Math.max(crew.w / 2 + 0.25, w * 0.14), -(y - shown * (w > 12 ? 0.3 : 0.66)) / unit, 0);
      }
      lamp.target.position.set(-x / unit, -y / unit, 0);
      lamp.position.copy(lamp.target.position).add(new THREE.Vector3(5, 15, 12));
      const half = Math.min(15, Math.max(shown, Math.min(W, view.w / scale) / 2) / unit + 1);
      Object.assign(lamp.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 50 });
      lamp.shadow.camera.updateProjectionMatrix();
      sheet.updateMatrixWorld(true);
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
    draw() {
      for (const { part } of parts) part.back.draw();
      renderer.render(scene, camera);
    },
  };
}
