// 뒷면에서 함께 쓰는 재료. 무늬도 그림 파일 없이 여기서 그린다.
import * as THREE from 'three';
import { random } from '../util.js';

export function drawn(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// 세로로 흐르는 나뭇결. 넓은 얼룩, 가는 결, 옹이의 차례로 덧그린다
export function wood(light, dark, { seed = 1, lines = 60, rough = 0.62 } = {}) {
  const map = drawn(256, 512, (c, w, h) => {
    const r = random(seed);
    c.fillStyle = light;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = dark;
    const knots = Array.from({ length: 2 }, () => [r() * w, (0.15 + r() * 0.7) * h, 5 + r() * 6]);
    // 결은 옹이를 비켜 흐른다. 위아래로 이어 붙여도 끊기지 않는다
    const grain = (x, wave, phase) => {
      c.beginPath();
      for (let y = -8; y <= h + 8; y += 8) {
        let at = x + Math.sin((y / h) * Math.PI * 2 + phase) * wave;
        for (const [kx, ky, size] of knots)
          at += Math.sign(at - kx || 1) * size * 1.5 * Math.exp(-(((at - kx) / (size * 2.2)) ** 2) - ((y - ky) / (size * 3)) ** 2);
        c.lineTo(at, y);
      }
      c.stroke();
    };
    for (let i = 0; i < 12; i++) {
      c.globalAlpha = 0.05 + r() * 0.08;
      c.lineWidth = 10 + r() * 26;
      grain(r() * w, 5, r() * 6);
    }
    for (let i = 0; i < lines; i++) {
      c.globalAlpha = 0.1 + r() * 0.28;
      c.lineWidth = 0.6 + r() * 1.5;
      grain((i / lines) * w + r() * 3, 3, 1);
    }
    for (const [x, y, size] of knots)
      for (let k = 3; k > 0; k--) {
        c.globalAlpha = 0.25;
        c.beginPath();
        c.ellipse(x, y, (size * k) / 4, (size * k) / 2.6, 0, 0, 7);
        c.fill();
      }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map, roughness: rough });
}
export const paint = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness });
export const brass = () => new THREE.MeshStandardMaterial({ color: '#d3a04a', roughness: 0.28, metalness: 0.85 });

// 깎은 나무토막 하나. 모서리를 둥글려 빛이 걸리게 하고, 나뭇결은 어떤 크기든 같은 굵기로 긴 쪽을 따라 흐른다
export function block(sx, sy, sz, x, y, z, material) {
  const size = [sx, sy, sz],
    geometry = new THREE.BoxGeometry(sx, sy, sz, 3, 3, 3),
    { position: p, normal: n, uv } = geometry.attributes,
    round = Math.min(0.022, Math.min(...size) * 0.3),
    long = size.indexOf(Math.max(...size)),
    r = random(Math.round(x * 97 + y * 57 + z * 31 + sx * 13)),
    shift = [r(), r()];
  const at = [0, 0, 0],
    out = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const face = [n.getX(i), n.getY(i), n.getZ(i)].findIndex(v => Math.abs(v) > 0.5);
    for (let k = 0; k < 3; k++) {
      const half = size[k] / 2,
        v = p.getComponent(i, k),
        inner = Math.sign(v) * (half - round);
      at[k] = inner;
      out[k] = Math.abs(v) > half * 0.999 ? Math.sign(v) : 0;
    }
    const length = Math.hypot(...out);
    for (let k = 0; k < 3; k++) {
      p.setComponent(i, k, at[k] + (out[k] / length) * round);
      n.setComponent(i, k, out[k] / length);
    }
    const along = face === long ? (long + 1) % 3 : long,
      across = 3 - face - along;
    uv.setXY(i, p.getComponent(i, across) * 0.9 + shift[0], p.getComponent(i, along) * 0.45 + shift[1]);
  }
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// 번지는 얼룩. 발밑과 구석의 그늘, 작업등이 비춘 자리에 쓴다. 진짜로 계산한 빛보다 훨씬 가볍다
let spot = null;
export function smudge(color, opacity, w, h) {
  spot ??= drawn(128, 128, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgb(255 255 255 / ${((1 - i / 8) ** 2 * (1 + i / 4)).toFixed(3)})`);
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map: spot,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  return m;
}

// 앞에서 드는 빛이 비치는 종이. 앞면이 어두워지면 함께 어두워진다
const papers = new Set();
export function glowing(map) {
  const m = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.42, roughness: 1 });
  papers.add(m);
  m.addEventListener('dispose', () => papers.delete(m));
  return m;
}
export const shine = k => papers.forEach(m => (m.emissiveIntensity = k));

// 움직이지 않는 조각들을 재료마다 하나로 합친다. 일꾼이 마흔 명이어도 그릴 것이 적어진다. keep은 따로 움직이는 조각
export function fuse(group, keep = []) {
  group.updateMatrixWorld(true);
  const home = group.matrixWorld.clone().invert(),
    piles = new Map();
  group.traverse(m => {
    if (!m.isMesh || keep.includes(m) || m.children.length || m.material.transparent || m.print) return;
    const kind = m.material.uuid + m.castShadow;
    if (!piles.has(kind)) piles.set(kind, []);
    piles.get(kind).push(m);
  });
  for (const pile of piles.values()) {
    if (pile.length < 2) continue;
    const data = { position: [], normal: [], uv: [] },
      index = [],
      v = new THREE.Vector3(),
      turn = new THREE.Matrix3();
    for (const m of pile) {
      const { attributes: a, index: order } = m.geometry,
        matrix = home.clone().multiply(m.matrixWorld),
        base = data.position.length / 3;
      turn.getNormalMatrix(matrix);
      for (let i = 0; i < a.position.count; i++) {
        data.position.push(...v.fromBufferAttribute(a.position, i).applyMatrix4(matrix).toArray());
        data.normal.push(...v.fromBufferAttribute(a.normal, i).applyMatrix3(turn).normalize().toArray());
        data.uv.push(a.uv.getX(i), a.uv.getY(i));
      }
      for (let i = 0; i < (order ?? a.position).count; i++) index.push(base + (order ? order.getX(i) : i));
      m.removeFromParent();
      m.geometry.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    for (const name in data) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], name === 'uv' ? 2 : 3));
    geometry.setIndex(index);
    const one = new THREE.Mesh(geometry, pile[0].material);
    one.castShadow = pile[0].castShadow;
    one.receiveShadow = true;
    group.add(one);
  }
  return group;
}
