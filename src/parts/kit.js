// 뒷면의 부품을 지을 때 함께 쓰는 것: 종이 창, 숫자 카드, 막대, 뒤집힌 글자.
import * as THREE from 'three';
import { block, drawn, fuse, glowing, wood } from '../worker/material.js';

export const FONT = 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';
export const BLUE = '#1f5eff';
export const rail = wood('#cfa878', '#94703f', { seed: 6 }),
  oak = wood('#a5805a', '#6b4c30', { seed: 4 }),
  pale = wood('#d9bd96', '#a08260', { seed: 8 }),
  dark = wood('#6b4a33', '#47301f', { seed: 3 });

export const group = (...m) => {
  const g = new THREE.Group();
  if (m.length) g.add(...m);
  return g;
};
export const put = (m, x, y, z) => (m.position.set(x, y, z), m);
const solid = (geometry, material) => {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  return m;
};
export const round = (r, h, material, top = r) => solid(new THREE.CylinderGeometry(top, r, h, 24), material);
export const ball = (r, material) => solid(new THREE.SphereGeometry(r, 24, 16), material);

// 종이 한 장. paint(c, 너비, 높이)는 앞면에서 본 대로 그리면 된다. 길이는 앞면의 px이고, 좌우는 저절로 뒤집힌다
export function sheet(w, h, unit, paint, scale = 2) {
  const map = drawn(Math.max(2, Math.round(w * unit * scale)), Math.max(2, Math.round(h * unit * scale)), () => {}),
    { image } = map,
    c = image.getContext('2d'),
    mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowing(map));
  mesh.receiveShadow = true;
  mesh.print = () => {
    c.setTransform(-image.width / (w * unit), 0, 0, image.height / (h * unit), image.width, 0);
    paint(c, w * unit, h * unit);
    map.needsUpdate = true;
  };
  mesh.print();
  return mesh;
}
// 나무 틀에 바른 종이 창. 가운데 아래가 원점
export function pane(w, h, unit, paint, { deep = 0.1, thick = 0.07, material = rail } = {}) {
  const paper = put(sheet(w, h, unit, paint), 0, h / 2, 0.012),
    g = group(paper);
  for (const y of [thick / 2, h - thick / 2]) g.add(block(w, thick, deep, 0, y, deep / 2, material));
  for (const s of [-1, 1]) g.add(block(thick, h - thick * 2, deep, s * (w / 2 - thick / 2), h / 2, deep / 2, material));
  g.print = paper.print;
  return g;
}
// 글자가 적힌 나무 카드. write(글자)로 갈아 적는다
export function card(w, h, unit, { paper = '#f6f8ff', ink = BLUE, size = 0.72, weight = 700 } = {}) {
  let text = '';
  const face = sheet(w * 0.92, h * 0.92, unit, (c, pw, ph) => {
      c.fillStyle = paper;
      c.fillRect(0, 0, pw, ph);
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `${weight} ${ph * size}px ${FONT}`;
      const fit = Math.min(1, (pw * 0.92) / Math.max(1, c.measureText(text).width));
      c.font = `${weight} ${ph * size * fit}px ${FONT}`;
      c.fillText(text, pw / 2, ph * 0.54);
    }),
    g = group(block(w, h, 0.05, 0, 0, 0, pale), put(face, 0, 0, 0.031));
  g.write = next => {
    if (next === text) return;
    text = next;
    face.print();
  };
  return g;
}
// 두 점 사이에 맨 줄이나 막대
export function rod(thick, material) {
  const m = round(thick, 1, material),
    way = new THREE.Vector3(),
    UP = new THREE.Vector3(0, 1, 0);
  m.span = ([x1, y1, z1], [x2, y2, z2]) => {
    way.set(x2 - x1, y2 - y1, z2 - z1);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    m.scale.y = Math.max(0.001, way.length());
    m.quaternion.setFromUnitVectors(UP, way.normalize());
    return m;
  };
  return m;
}
// 딛고 설 받침대. 높이는 up, 낮으면 다리만 있고 높으면 가로대와 버팀목이 붙는다
export function stand(x, up, z, wide = 0.95, deep = 0.62) {
  const g = group();
  if (up < 0.04) return g;
  const at = wide / 2 - 0.07,
    dz = deep / 2 - 0.07;
  g.add(block(wide, 0.07, deep, x, up - 0.035, z, pale));
  if (up < 0.16) return fuse(g);
  for (const s of [-1, 1]) for (const d of [-1, 1]) g.add(block(0.07, up - 0.07, 0.07, x + s * at, (up - 0.07) / 2, z + d * dz, oak));
  for (let y = 0.3; y < up - 0.2; y += 0.55) for (const d of [-1, 1]) g.add(block(at * 2, 0.05, 0.04, x, y, z + d * dz, oak));
  if (up > 1) {
    const slant = block(0.05, Math.hypot(at * 2, up - 0.25), 0.03, x, up / 2, z + dz + 0.04, pale);
    slant.rotation.z = Math.atan2(at * 2, up - 0.25);
    g.add(slant);
  }
  return fuse(g);
}
// 밥그릇을 그린 팻말. 고리가 원점
export const mealSign = unit =>
  group(
    block(0.62, 0.5, 0.05, 0, -0.42, 0, pale),
    put(
      sheet(0.54, 0.42, unit, (c, pw, ph) => {
        c.fillStyle = '#fffaf0';
        c.fillRect(0, 0, pw, ph);
        c.fillStyle = '#e2452f';
        c.beginPath();
        c.arc(pw / 2, ph * 0.52, pw * 0.28, 0, Math.PI);
        c.fill();
        c.fillRect(pw * 0.4, ph * 0.86, pw * 0.2, 2);
        c.strokeStyle = '#9aa3b2';
        c.lineWidth = 1.6;
        for (const dx of [-5, 0, 5]) {
          c.beginPath();
          c.moveTo(pw / 2 + dx, ph * 0.42);
          c.quadraticCurveTo(pw / 2 + dx + 3, ph * 0.3, pw / 2 + dx, ph * 0.15);
          c.stroke();
        }
      }),
      0,
      -0.42,
      0.03,
    ),
    rod(0.008, oak).span([-0.26, -0.18, 0], [0, 0, 0]),
    rod(0.008, oak).span([0.26, -0.18, 0], [0, 0, 0]),
  );
