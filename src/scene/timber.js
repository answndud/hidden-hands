// 큰 글자의 방을 짓는 법: 널을 깐 바닥, 들보가 드러난 천장, 창틀, 그리고 획의 뒤를 이루는 각목 틀. "무인"과 "끔"이 함께 쓴다.
export const DEEP = 0.3; // 획의 두께. 종이에서 뒤로 나온 만큼

// 획이 방에서 차지하는 자리: 왼쪽, 오른쪽, 아래, 위. 방의 x는 앞면과 반대다
export const span = ({ x, y, w, h }) => [-x - w / 2, -x + w / 2, y, y + h];

export function timber({ r, box, lathe }, { left, right, deep }, vary) {
  const wide = right - left,
    mid = (left + right) / 2;
  const floor = y => {
    for (let x = left; x < right - 0.01;) {
      const w = Math.min(0.36 + r() * 0.14, right - x);
      box('floor', [w - 0.014, 0.1, deep], [x + w / 2, y - 0.05 - r() * 0.007, deep / 2], { skip: 'db', tint: vary(0.34), round: 0.012, density: 0.9 }); // prettier-ignore
      x += w;
    }
    box('dark', [wide, 0.05, deep], [mid, y - 0.14, deep / 2], { skip: 'dblrf', density: 0.3 });
    box('beam', [wide, 0.3, 0.16], [mid, y - 0.2, deep - 0.06], { skip: 'dblr' });
  };
  // 천장과 들보
  const roof = y => {
    box('dark', [wide, 0.1, deep], [mid, y + 0.05, deep / 2], { skip: 'lrbu', density: 0.4, tint: 2.2 });
    for (let x = left + 0.9; x < right; x += 1.62) box('beam', [0.17, 0.26, deep - 0.25], [x, y - 0.13, deep / 2 + 0.12], { skip: 'u', density: 0.5, tint: vary() }); // prettier-ignore
  };
  // 옆벽의 한 조각: 아래와 위(a, b), 안과 밖(c, d)
  const side = (x, a, b, c, d) => {
    if (b - a < 0.02) return;
    const n = Math.max(1, Math.round((b - a) / 0.46));
    for (let i = 0; i < n; i++) {
      const h = (b - a) / n;
      box('wall', [0.12, h - 0.012, d - c], [x, a + h * (i + 0.5), (c + d) / 2], { tint: vary(0.22), skip: x < 0 ? 'ldub' : 'rdub', density: 0.7 }); // prettier-ignore
    }
  };
  // 오른쪽 벽(way가 -1이면 왼쪽 벽)의 창틀과 창살
  const sash = (W, way = 1) => {
    const at = d => (way > 0 ? right + d : left - d);
    const zc = (W.z0 + W.z1) / 2,
      yc = (W.y0 + W.y1) / 2,
      tallness = W.y1 - W.y0;
    for (const y of [W.y0, W.y1]) box('beam', [0.26, 0.12, W.z1 - W.z0 + 0.24], [at(0.02), y, zc], { tint: 0.95 });
    for (const z of [W.z0, W.z1]) box('beam', [0.22, tallness, 0.1], [at(0.02), yc, z], { skip: 'du' });
    for (const k of [0.36, 0.7]) box('beam', [0.07, tallness, 0.06], [at(0.05), yc, W.z0 + (W.z1 - W.z0) * k], { skip: 'du' });
    for (let y = W.y0 + 1.25; y < W.y1 - 0.4; y += 1.25) box('beam', [0.07, 0.06, W.z1 - W.z0], [at(0.05), y, zc], { skip: 'bf' });
  };
  const nail = (x, y, z, size = 0.026) => lathe('brass', [[size, 0], [size, 0.008], [size * 0.55, 0.018], [0, 0.02]], [x, y, z], { rot: [Math.PI / 2, 0, 0], around: 8, density: 0.6 }), // prettier-ignore
    // 두 점을 잇는 각목
    strut = (a, b, w = 0.12, material = 'beam', d = w) => {
      const v = b.map((c, i) => c - a[i]),
        l = Math.hypot(...v);
      box(material, [w, l, d], a.map((c, i) => c + v[i] / 2), { rot: [Math.acos(v[1] / l), Math.atan2(v[0], v[2]), 0], tint: vary(0.24), density: 0.8 }); // prettier-ignore
    },
    F = 0.035, // 앞판의 두께
    // 앞판 한 장: 검게 칠한 테두리 안에 각목으로 틀을 짜고 가새를 댔다. rims는 테두리가 있는 변
    flat = (x0, x1, y0, y1, rims = 'lrdu', brace = true, paint = 'ink') => {
      const [w, h, cx, cy] = [x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2],
        E = 0.05,
        up = h > w;
      box('ply', [w, h, F], [cx, cy, F / 2 + 0.002], { skip: 'lrdub', round: 0, tint: vary(0.12), density: 0.7 });
      const rim = (material, sx, sy, x, y) => box(material, [sx, sy, DEEP], [x, y, DEEP / 2], { skip: 'b', round: 0.012, density: 0.8 });
      if (rims.includes('l')) rim(paint, E, h, x0 + E / 2, cy);
      if (rims.includes('r')) rim(paint, E, h, x1 - E / 2, cy);
      if (rims.includes('d')) rim(paint, w, E, cx, y0 + E / 2);
      if (rims.includes('u')) rim(paint, w, E, cx, y1 - E / 2);
      // 긴 쪽으로 두 줄, 그 사이를 가로지르는 살
      const B = 0.11,
        z = 0.14,
        a = up ? [x0 + 0.13, x1 - 0.13] : [y0 + 0.13, y1 - 0.13],
        [p, q] = up ? [y0 + 0.05, y1 - 0.05] : [x0 + 0.05, x1 - 0.05],
        n = Math.max(1, Math.round((q - p) / 1.25)),
        at = i => p + 0.08 + ((q - p - 0.16) * i) / n;
      for (const k of a) box('plank', up ? [B, q - p, 0.12] : [q - p, B, 0.12], up ? [k, cy, z] : [cx, k, z], { skip: 'b', tint: vary(0.24), density: 0.8 }); // prettier-ignore
      for (let i = 0; i <= n; i++) {
        const t = at(i);
        box('plank', up ? [w - 0.12, B, 0.1] : [B, h - 0.12, 0.1], up ? [cx, t, z + 0.045] : [t, cy, z + 0.045], { skip: 'b', tint: vary(0.3), density: 0.8 }); // prettier-ignore
        for (const k of a) nail(...(up ? [k, t] : [t, k]), z + 0.094);
        if (!brace || i === n || (i % 2 && n > 2)) continue;
        const [m, o] = [at(i) + 0.09, at(i + 1) - 0.09],
          [c, d] = i % 4 ? [a[1], a[0]] : a;
        strut(up ? [c, m, 0.1] : [m, c, 0.1], up ? [d, o, 0.1] : [o, d, 0.1], 0.09, 'plank', 0.05);
      }
    };
  // ㅁ: 네 토막을 이어 붙인 큰 틀
  const frame = (stroke, paint = 'ink') => {
    const { t, s: st } = stroke,
      [x0, x1, y0, y1] = span(stroke);
    flat(x0, x1, y0, y0 + t, 'lrd', true, paint);
    flat(x0, x1, y1 - t, y1, 'lru', true, paint);
    flat(x0, x0 + st, y0 + t, y1 - t, 'lr', true, paint);
    flat(x1 - st, x1, y0 + t, y1 - t, 'lr', true, paint);
    // 구멍의 위아래 테두리
    for (const y of [y0 + t - 0.025, y1 - t + 0.025]) box(paint, [x1 - x0 - st * 2, 0.05, DEEP], [(x0 + x1) / 2, y, DEEP / 2], { skip: 'b', round: 0.012 }); // prettier-ignore
    // 귀를 붙든 쇠붙이
    for (const x of [x0 + st / 2, x1 - st / 2])
      for (const y of [y0 + t, y1 - t]) {
        box('iron', [0.09, 0.62, 0.025], [x, y, 0.25], { skip: 'b', density: 1.2 });
        for (const k of [-0.22, 0.22]) nail(x, y + k, 0.262, 0.022);
      }
  };
  return { floor, roof, side, sash, nail, strut, flat, frame, F };
}
