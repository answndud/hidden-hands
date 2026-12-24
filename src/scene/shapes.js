// 방의 모양을 만드는 조각들. 화면과 상관없는 계산만 하므로 빛을 굽는 도구도 같은 방을 읽는다.
// 모든 겉면은 patch다: 빛 그림(atlas)에서 자기 네모를 하나씩 차지하고, 그 안의 점마다 빛을 구워 둔다.
import { random } from '../util.js';

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = v => {
    const l = Math.hypot(...v) || 1;
    return v.map(x => x / l);
  };

// 자리와 회전(라디안, y → x → z 차례)을 4x3 행렬로
function place([x, y, z], [rx, ry, rz]) {
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  return [c * e + d * b * f, a * f, -d * e + c * b * f, -c * f + d * b * e, a * e, d * f + c * b * e, d * a, -b, c * a, x, y, z];
}
const turn = (m, [x, y, z]) => [0, 1, 2].map(i => m[i] * x + m[i + 3] * y + m[i + 6] * z),
  move = (m, p) => turn(m, p).map((v, i) => v + m[i + 9]);

export const DENSITY = 26; // 길이 1에 놓는 빛 점의 수
const PAD = 2;

export function createShapes(seed = 1) {
  const r = random(seed),
    patches = [],
    stack = [];
  let part = null; // 따로 움직일 물건의 이름

  // at(u, v)는 { p, n }을 돌려준다. us, vs는 그물의 눈금, size는 겉면의 크기, grain은 나뭇결이 흐르는 쪽
  function patch(material, at, us, vs, size, { tint = 1, density = 1, fit = false, grain = 'v', shift = [r(), r()], flat = at } = {}) {
    const nest = [...stack],
      all = f => (u, v) => {
        let { p, n } = f(u, v);
        for (let i = nest.length; i--;) [p, n] = [move(nest[i], p), turn(nest[i], n)];
        return { p, n };
      };
    patches.push({
      material,
      part,
      at: all(at),
      flat: all(flat), // 빛을 재는 자리. 모서리를 둥글리지 않은 면
      us,
      vs,
      tint: [tint].flat().length === 3 ? tint : [tint, tint, tint],
      w: Math.max(3, Math.ceil(size[0] * DENSITY * density)),
      h: Math.max(3, Math.ceil(size[1] * DENSITY * density)),
      uv: (u, v) =>
        fit
          ? [u, v]
          : grain === 'v'
            ? [u * size[0] + shift[0], v * size[1] * 0.4 + shift[1]]
            : [v * size[1] + shift[0], u * size[0] * 0.4 + shift[1]],
    });
  }
  const shapes = {
    patches,
    r,
    // 그 안에서 만든 조각은 방에 합치지 않고 따로 움직일 수 있게 남긴다
    part(name, build) {
      part = name;
      build();
      part = null;
    },
    put(position, rotation, build) {
      stack.push(place(position, rotation));
      build();
      stack.pop();
    },
    // 모서리를 둥글린 토막. skip은 보이지 않아 빼는 면: 'l r d u b f'
    box(material, [sx, sy, sz], [x, y, z], { rot = [0, 0, 0], round = 0.018, skip = '', fit, tint, density } = {}) {
      const half = [sx / 2, sy / 2, sz / 2],
        long = [sx, sy, sz].indexOf(Math.max(sx, sy, sz)),
        e = Math.min(round, Math.min(sx, sy, sz) * 0.4),
        shift = [r(), r()];
      stack.push(place([x, y, z], rot));
      ['l', 'r', 'd', 'u', 'b', 'f'].forEach((side, i) => {
        if (skip.includes(side)) return;
        const axis = i >> 1,
          sign = i % 2 ? 1 : -1,
          // a × b가 바깥을 보게 두 변을 고른다
          a = axis === 0 ? 2 : axis === 1 ? 0 : 0,
          b = axis === 1 ? 2 : 1,
          flipA = axis === 0 ? -sign : axis === 1 ? 1 : sign,
          flipB = axis === 1 ? -sign : 1,
          edge = k => [0, e / (half[k] * 2), 1 - e / (half[k] * 2), 1],
          raw = (u, v) => {
            const p = [0, 0, 0];
            p[axis] = sign * half[axis];
            p[a] = (u * 2 - 1) * half[a] * flipA;
            p[b] = (v * 2 - 1) * half[b] * flipB;
            return p;
          };
        const soft = (u, v) => {
          const p = raw(u, v),
            inner = p.map((c, k) => Math.max(-half[k] + e, Math.min(half[k] - e, c))),
            n = unit(p.map((c, k) => (Math.abs(c) > half[k] - 1e-6 ? Math.sign(c) : 0)));
          return { p: inner.map((c, k) => c + n[k] * e), n };
        };
        const n = [0, 0, 0];
        n[axis] = sign;
        patch(material, soft, edge(a), edge(b), [half[a] * 2, half[b] * 2], {
          tint,
          density,
          fit,
          shift,
          grain: (long === axis ? half[a] > half[b] : long === a) ? 'u' : 'v',
          flat: (u, v) => ({ p: raw(u, v), n }),
        });
      });
      stack.pop();
    },
    // 돌려 깎은 것. profile은 [반지름, 높이]를 아래에서 위로
    lathe(material, profile, [x, y, z], { rot = [0, 0, 0], around = 28, squash = 1, ...rest } = {}) {
      const far = [0];
      for (let i = 1; i < profile.length; i++)
        far.push(far[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
      const length = far.at(-1),
        vs = far.map(f => f / length);
      const point = (u, v) => {
        const i = Math.max(
            1,
            vs.findIndex(k => k >= v - 1e-9),
          ),
          k = (v - vs[i - 1]) / (vs[i] - vs[i - 1] || 1),
          rad = profile[i - 1][0] + (profile[i][0] - profile[i - 1][0]) * k,
          t = -u * Math.PI * 2;
        return [rad * Math.cos(t), profile[i - 1][1] + (profile[i][1] - profile[i - 1][1]) * k, rad * Math.sin(t) * squash];
      };
      stack.push(place([x, y, z], rot));
      surface(
        point,
        Array.from({ length: around + 1 }, (_, i) => i / around),
        vs,
        [Math.max(...profile.map(p => p[0])) * 6, length],
        material,
        rest,
      );
      stack.pop();
    },
    // 줄, 용수철, 손잡이. path(t)는 가운데 줄
    tube(material, path, radius, { along = 24, around = 8, length = 1, ...rest } = {}) {
      const point = (u, v) => {
        const p = path(v),
          q = path(Math.min(1, v + 1e-3)),
          o = path(Math.max(0, v - 1e-3)),
          way = unit(q.map((c, i) => c - o[i])),
          side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])),
          up = cross(side, way),
          t = u * Math.PI * 2,
          thick = typeof radius === 'function' ? radius(v) : radius;
        return p.map((c, i) => c + (side[i] * Math.cos(t) - up[i] * Math.sin(t)) * thick);
      };
      const list = n => Array.from({ length: n + 1 }, (_, i) => i / n);
      surface(point, list(around), list(along), [0.4, length], material, { density: 0.6, ...rest });
    },
  };
  function surface(point, us, vs, size, material, options) {
    const at = (u, v) => {
      const e = 1e-3,
        v0 = Math.max(e, Math.min(1 - e, v)),
        du = point(u + e, v0).map((c, i) => c - point(u - e, v0)[i]),
        dv = point(u, v0 + e).map((c, i) => c - point(u, v0 - e)[i]);
      return { p: point(u, v), n: unit(cross(du, dv)) };
    };
    patch(material, at, us, vs, size, options);
  }
  return shapes;
}

// 겉면마다 빛 그림의 네모를 나눠 준다. 키가 큰 것부터 줄지어 놓는다
export function pack(patches, width) {
  let x = 0,
    y = 0,
    tall = 0;
  for (const p of patches.toSorted((a, b) => b.h - a.h || b.w - a.w)) {
    if (p.w + PAD * 2 > width) throw new Error(`빛 그림보다 넓은 면: ${p.material} ${p.w}`);
    if (x + p.w + PAD * 2 > width) ((x = 0), (y += tall), (tall = 0));
    p.x = x + PAD;
    p.y = y + PAD;
    x += p.w + PAD * 2;
    tall = Math.max(tall, p.h + PAD * 2);
  }
  return Math.ceil((y + tall) / 4) * 4;
}

// 재료마다 하나로 합친 그물. uv는 무늬, uv1은 빛 그림의 자리
export function mesh(patches, width, height) {
  const piles = {};
  for (const p of patches) {
    const g = (piles[p.material] ??= { position: [], normal: [], uv: [], uv1: [], color: [], index: [] }),
      base = g.position.length / 3,
      n = p.us.length;
    for (const v of p.vs)
      for (const u of p.us) {
        const { p: at, n: normal } = p.at(u, v);
        g.position.push(...at);
        g.normal.push(...normal);
        g.uv.push(...p.uv(u, v));
        g.uv1.push((p.x + 0.5 + u * (p.w - 1)) / width, (p.y + 0.5 + v * (p.h - 1)) / height);
        g.color.push(...p.tint);
      }
    for (let j = 0; j < p.vs.length - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = base + j * n + i;
        g.index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
  }
  return piles;
}
