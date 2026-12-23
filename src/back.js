// 뒷면의 무대. 앞면에 놓인 부품의 자리를 재서, 좌우를 뒤집은 자리에 그 부품의 뒷면을 놓는다.
// 부품이 무엇인지는 모른다. 길이는 일꾼의 키가 1이다.
import * as THREE from 'three';
import { drawn, wood } from './worker/material.js';

const DEEP = 2.3, // 일꾼이 딛는 선반의 깊이
  FOV = 15;

export function createBack(canvas, { unit, yaw = 40, pitch = 15 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(FOV, 1, 1, 400),
    aim = new THREE.Vector3();
  scene.background = new THREE.Color('#dfe6ef');

  /* 빛: 종이 창에서 비쳐 드는 찬 빛과 매달린 작업등의 따뜻한 빛 */
  const lamp = new THREE.DirectionalLight('#fff0da', 1.9);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.radius = 3;
  lamp.shadow.normalBias = 0.02;
  Object.assign(lamp.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
  scene.add(lamp, lamp.target, new THREE.HemisphereLight('#ffffff', '#cdbba4', 1.7));

  /* 앞면의 뒤: 종이를 바른 벽과 각목 */
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({ color: '#c9d6ea', emissive: '#dbe7fb', emissiveIntensity: 0.42, roughness: 1 }),
  );
  wall.receiveShadow = true;
  scene.add(wall);
  const stud = wood('#c8a274', '#9c7446', { seed: 9, repeat: [1, 24] }),
    plank = wood('#b98d5b', '#80592f', { seed: 12, repeat: [3, 0.5] });
  const block = (sx, sy, sz, x, y, z, material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };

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
  scene.add(finger);

  const placed = [];
  const back = {
    camera,
    placed,
    zoom: 1,
    yaw,
    add(part) {
      const r = part.front.target.getBoundingClientRect(),
        w = r.width / unit;
      part.back = part.kind.back({ w, unit, spec: part.spec });
      const { group } = part.back;
      group.position.set(placed.length ? (placed[0].cx - (r.left + r.width / 2)) / unit : 0, placed.length ? (placed[0].bottom - r.bottom) / unit : 0, 0); // prettier-ignore
      placed.push({ part, cx: r.left + r.width / 2, bottom: r.bottom });
      scene.add(group);
      const { x, y } = group.position;
      block(w + 1.8, 0.1, DEEP, x, y - 0.05, DEEP / 2, plank);
      for (const s of [-1, 1]) block(0.16, 40, 0.12, x + s * (w / 2 + 0.55), y, 0.06, stud);
      if (placed.length === 1) {
        aim.set(x + 0.1, y + 0.42, 0.75);
        lamp.target.position.copy(aim);
        lamp.position.copy(aim).add(new THREE.Vector3(2.5, 6.5, 5));
      }
    },
    // 부품의 가운데에서 잰 앞면의 px를, 가운데 아래에서 잰 뒷면의 길이로 바꾼다
    toBack: ({ x, y }) => ({ x: -x / unit, y: 0.5 - y / unit }),
    point(part, at, show) {
      const g = part.back.group.position,
        over = Math.abs(at.x) < part.front.target.offsetWidth / unit / 2 && at.y > 0 && at.y < 1;
      finger.position.set(g.x + at.x, g.y + at.y + 1.95, over ? part.back.face() + 0.01 : 0.02);
      finger.material.opacity = show ? 0.5 : 0;
    },
    resize() {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      back.look();
    },
    // zoom이 1이면 일꾼의 키가 화면에서 앞면의 단추 높이와 같다
    look() {
      const far = canvas.clientHeight / (unit * back.zoom) / (2 * Math.tan((FOV * Math.PI) / 360)),
        a = (back.yaw * Math.PI) / 180,
        b = (pitch * Math.PI) / 180;
      camera.position
        .set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b))
        .multiplyScalar(far)
        .add(aim);
      camera.near = far * 0.3;
      camera.far = far * 4;
      camera.lookAt(aim);
      camera.updateProjectionMatrix();
    },
    draw() {
      for (const { part } of placed) part.back.draw();
      renderer.render(scene, camera);
    },
  };
  return back;
}
