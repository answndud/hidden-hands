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

// 세로로 흐르는 나뭇결
export function wood(light, dark, { seed = 1, lines = 46, repeat = [1, 1] } = {}) {
  const map = drawn(128, 256, (c, w, h) => {
    const r = random(seed);
    c.fillStyle = light;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = dark;
    for (let i = 0; i < lines; i++) {
      const x = r() * w,
        bend = (r() - 0.5) * 14;
      c.globalAlpha = 0.08 + r() * 0.3;
      c.lineWidth = 0.6 + r() * 1.8;
      c.beginPath();
      c.moveTo(x, -5);
      c.bezierCurveTo(x + bend, h * 0.3, x - bend, h * 0.7, x, h + 5);
      c.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(...repeat);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.72 });
}
export const paint = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness });
export const brass = () => new THREE.MeshStandardMaterial({ color: '#b98a35', roughness: 0.35, metalness: 0.6 });

// 깎은 나무토막 하나
export function block(sx, sy, sz, x, y, z, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
