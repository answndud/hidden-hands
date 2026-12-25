// 움직이지 않는 물건을 가볍게 그리는 법.
import * as THREE from 'three';

// 움직이지 않는 조각들을 재료마다 하나로 합친다. 일꾼이 마흔 명이어도 그릴 것이 적어진다. keep은 따로 움직이는 조각
export function fuse(group, keep = []) {
  group.updateMatrixWorld(true);
  const home = group.matrixWorld.clone().invert(),
    piles = new Map();
  group.traverse(m => {
    if (!m.isMesh || keep.includes(m) || m.children.length || m.material.transparent) return;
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
