// 방 안에서 여러 번 튕긴 빛을 미리 계산해 light/에 담는다. 방의 물건이나 빛을 바꾸면 다시 돌린다: npm run bake -- product
// 해가 바로 비추는 빛은 담지 않는다. 그건 일꾼의 그림자와 함께 화면에서 바로 계산한다. 뒤에 적는 수는 점마다 쏘는 빛줄기의 수와 쓸 코어의 수(1이나 2)다: npm run bake -- product 324 2
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism, getPriority, setPriority } from 'node:os';
import { deflateSync, crc32 } from 'node:zlib';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { ALBEDO, ATLAS, RANGE } from '../src/scene/shell.js';

if (getPriority() < 19) setPriority(19); // 다른 일에 지장이 없게 맨 뒤로 물러난다
const scene = isMainThread ? process.argv[2] : workerData.scene;
if (!/^[a-z]+$/.test(scene ?? '')) throw new Error('어느 장면을 구울지 적어 주세요: npm run bake -- opening');
const { buildRoom, BULB, LIGHT, ROOM, sky, SUN } = await import(`../src/scene/${scene}.js`),
  { patches, height, piles, parts = {} } = buildRoom(),
  N = ATLAS * height;

if (isMainThread) {
  const began = Date.now(),
    rays = Number(process.argv[3]) || 324,
    shared = bytes => new SharedArrayBuffer(bytes),
    light = shared(N * 12),
    next = shared(N * 12),
    sun = shared(N * 4),
    bad = shared(N),
    L = new Float32Array(light),
    X = new Float32Array(next),
    B = new Uint8Array(bad),
    workers = Array.from({ length: Math.min(process.platform === 'darwin' ? 2 : availableParallelism(), Number(process.argv[4]) || 1) }, () => new Worker(new URL(import.meta.url), { workerData: { scene, light, next, sun, bad } })); // prettier-ignore
  const pass = (kind, n) =>
    new Promise((done, fail) => {
      let at = 0,
        busy = workers.length;
      for (const w of workers) {
        w.removeAllListeners();
        w.on('error', fail);
        const give = () => (at < patches.length ? w.postMessage({ kind, n, i: at++, seed: n * 977 + at }) : --busy || done());
        w.on('message', give);
        give();
      }
    });
  await pass('sun', 1);
  for (const n of rays < 36 ? [9, rays] : [36, 64, rays]) {
    await pass('gather', n);
    smooth(n === rays ? 3 : 2);
    L.set(X);
  }
  workers.forEach(w => w.terminate());
  save();
  console.log(`면 ${patches.length}개, ${ATLAS}x${height}, ${((Date.now() - began) / 1000).toFixed(1)}초`);

  // 물건 속에 묻힌 점은 이웃의 빛으로 메우고, 밝기가 비슷한 이웃끼리 고르게 해서 얼룩을 지운다
  function smooth(times) {
    for (const p of patches) {
      const get = (x, y) => (p.y + y) * ATLAS + p.x + x;
      for (let k = 0; k < 40; k++) {
        const fixed = [];
        for (let y = 0; y < p.h; y++)
          for (let x = 0; x < p.w; x++) {
            const i = get(x, y);
            if (B[i] !== 1) continue;
            const near = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < p.w && b < p.h && B[get(a, b)] !== 1).map(([a, b]) => get(a, b)); // prettier-ignore
            if (!near.length) continue;
            for (let c = 0; c < 3; c++) X[i * 3 + c] = near.reduce((s, j) => s + X[j * 3 + c], 0) / near.length;
            fixed.push(i);
          }
        fixed.forEach(i => (B[i] = 2));
        if (!fixed.length) break;
      }
      for (let k = 0; k < times; k++) {
        const old = new Float32Array(p.w * p.h * 3);
        for (let y = 0; y < p.h; y++)
          for (let x = 0; x < p.w; x++) for (let c = 0; c < 3; c++) old[(y * p.w + x) * 3 + c] = X[get(x, y) * 3 + c];
        for (let y = 0; y < p.h; y++)
          for (let x = 0; x < p.w; x++) {
            const me = (y * p.w + x) * 3,
              sum = [0, 0, 0];
            let all = 0;
            for (let b = Math.max(0, y - 1); b <= Math.min(p.h - 1, y + 1); b++)
              for (let a = Math.max(0, x - 1); a <= Math.min(p.w - 1, x + 1); a++) {
                const j = (b * p.w + a) * 3,
                  far = Math.abs(old[j + 1] - old[me + 1]) / (old[me + 1] + 0.02),
                  w = Math.exp(-far * far * 14);
                all += w;
                for (let c = 0; c < 3; c++) sum[c] += old[j + c] * w;
              }
            for (let c = 0; c < 3; c++) X[get(x, y) * 3 + c] = sum[c] / all;
          }
      }
    }
    for (let i = 0; i < N; i++) if (B[i] === 2) B[i] = 1;
  }

  function save() {
    // 네모의 가장자리를 바깥으로 조금 늘여 이음매가 비치지 않게 한다
    const out = new Float32Array(N * 3);
    for (const p of patches)
      for (let y = -2; y < p.h + 2; y++)
        for (let x = -2; x < p.w + 2; x++) {
          const from = (p.y + Math.min(p.h - 1, Math.max(0, y))) * ATLAS + p.x + Math.min(p.w - 1, Math.max(0, x)),
            to = (p.y + y) * ATLAS + p.x + x;
          for (let c = 0; c < 3; c++) out[to * 3 + c] = X[from * 3 + c];
        }
    const encode = v => ((v = Math.min(1, Math.max(0, v / RANGE))), v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055),
      row = ATLAS * 3,
      pixels = Buffer.alloc(row * height);
    for (let i = 0; i < pixels.length; i++) pixels[i] = Math.min(255, Math.floor(encode(out[i]) * 255 + 0.5));
    // PNG: 줄마다 이웃과의 차이(Paeth)를 적는다
    const lines = Buffer.alloc((row + 1) * height);
    for (let y = 0; y < height; y++) {
      lines[y * (row + 1)] = 4;
      for (let x = 0; x < row; x++) {
        const a = x > 2 ? pixels[y * row + x - 3] : 0,
          b = y ? pixels[(y - 1) * row + x] : 0,
          c = x > 2 && y ? pixels[(y - 1) * row + x - 3] : 0,
          g = a + b - c,
          [i, j, k] = [Math.abs(g - a), Math.abs(g - b), Math.abs(g - c)];
        lines[y * (row + 1) + 1 + x] = pixels[y * row + x] - (i <= j && i <= k ? a : j <= k ? b : c);
      }
    }
    const chunk = (name, data) => {
      const body = Buffer.concat([Buffer.from(name), data]),
        head = Buffer.alloc(4),
        tail = Buffer.alloc(4);
      head.writeUInt32BE(data.length);
      tail.writeUInt32BE(crc32(body));
      return Buffer.concat([head, body, tail]);
    };
    const size = Buffer.alloc(13);
    size.writeUInt32BE(ATLAS, 0);
    size.writeUInt32BE(height, 4);
    size.set([8, 2, 0, 0, 0], 8);
    const file = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', size), chunk('IDAT', deflateSync(lines, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); // prettier-ignore
    mkdirSync(new URL('../light/', import.meta.url), { recursive: true });
    writeFileSync(new URL(`../light/${scene}.png`, import.meta.url), file);
    console.log(`${(file.length / 1024) | 0}KB, 가장 밝은 값 ${out.reduce((a, b) => Math.max(a, b), 0).toFixed(2)}`);
  }
} else {
  const L = new Float32Array(workerData.light),
    X = new Float32Array(workerData.next),
    S = new Float32Array(workerData.sun),
    B = new Uint8Array(workerData.bad);
  /* 삼각형: 꼭짓점과 두 변, 빛 그림의 자리, 재료 */
  const list = [];
  for (const [name, g] of [piles, ...Object.values(parts)].flatMap(Object.entries))
    for (let i = 0; i < g.index.length; i += 3) {
      const [a, b, c] = [g.index[i], g.index[i + 1], g.index[i + 2]],
        P = k => g.position.slice(k * 3, k * 3 + 3),
        U = k => [g.uv1[k * 2] * ATLAS - 0.5, g.uv1[k * 2 + 1] * height - 0.5],
        [p, q, s] = [P(a), P(b), P(c)],
        [u, v, w] = [U(a), U(b), U(c)],
        tint = g.color[a * 3 + 1];
      list.push({ name, p, e: q.map((x, k) => x - p[k]), f: s.map((x, k) => x - p[k]), u, du: [v[0] - u[0], v[1] - u[1]], dv: [w[0] - u[0], w[1] - u[1]], tint, lo: p.map((x, k) => Math.min(x, q[k], s[k])), hi: p.map((x, k) => Math.max(x, q[k], s[k])) }); // prettier-ignore
    }
  const order = list.map((_, i) => i),
    nodes = [];
  (function build(from, to) {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9],
      me = nodes.length;
    for (let i = from; i < to; i++)
      for (let k = 0; k < 3; k++) {
        b[k] = Math.min(b[k], list[order[i]].lo[k]);
        b[k + 3] = Math.max(b[k + 3], list[order[i]].hi[k]);
      }
    nodes.push([b, 0, from, to]);
    if (to - from <= 4) return;
    const size = [b[3] - b[0], b[4] - b[1], b[5] - b[2]],
      k = size.indexOf(Math.max(...size)),
      mid = (from + to) >> 1,
      part = order.slice(from, to).sort((p, q) => list[p].lo[k] + list[p].hi[k] - list[q].lo[k] - list[q].hi[k]);
    part.forEach((v, i) => (order[from + i] = v));
    build(from, mid);
    nodes[me][1] = nodes.length;
    build(mid, to);
  })(0, order.length);
  const T = new Float64Array(list.length * 9),
    U = new Float32Array(list.length * 6),
    A = new Float32Array(list.length * 6),
    front = new Uint8Array(list.length);
  order.forEach((id, i) => {
    const t = list[id],
      albedo = ALBEDO[t.name];
    T.set([...t.p, ...t.e, ...t.f], i * 9);
    U.set([...t.u, ...t.du, ...t.dv], i * 6);
    A.set([...albedo.map(a => Math.min(0.9, a * t.tint)), ...(t.name === 'paper' ? LIGHT.paper : [0, 0, 0])], i * 6);
    front[i] = t.name === 'front' ? 1 : 0;
  });
  const nb = new Float64Array(nodes.length * 6),
    ni = new Int32Array(nodes.length * 3);
  nodes.forEach(([b, right, from, to], i) => (nb.set(b, i * 6), ni.set([right, from, to], i * 3)));
  const stack = new Int32Array(96);
  let hitT = 0,
    hitU = 0,
    hitV = 0,
    inside = false;
  // any: 가로막히기만 하면 된다(해 쪽으로 쏠 때). 방의 바깥판은 해를 가리지 않는 것으로 친다
  function trace(ox, oy, oz, dx, dy, dz, far, any) {
    let best = far,
      hit = -1,
      top = 0;
    const ix = 1 / dx,
      iy = 1 / dy,
      iz = 1 / dz;
    stack[top++] = 0;
    while (top) {
      const n = stack[--top],
        o = n * 6;
      let a = (nb[o] - ox) * ix,
        b = (nb[o + 3] - ox) * ix,
        lo = Math.min(a, b),
        hi = Math.max(a, b);
      a = (nb[o + 1] - oy) * iy;
      b = (nb[o + 4] - oy) * iy;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
      a = (nb[o + 2] - oz) * iz;
      b = (nb[o + 5] - oz) * iz;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
      if (hi < 0 || lo > hi || lo > best) continue;
      const right = ni[n * 3];
      if (right) {
        stack[top++] = right;
        stack[top++] = n + 1;
        continue;
      }
      for (let i = ni[n * 3 + 1]; i < ni[n * 3 + 2]; i++) {
        if (any && front[i]) continue;
        const t = i * 9,
          ex = T[t + 3], ey = T[t + 4], ez = T[t + 5], fx = T[t + 6], fy = T[t + 7], fz = T[t + 8]; // prettier-ignore
        const px = dy * fz - dz * fy,
          py = dz * fx - dx * fz,
          pz = dx * fy - dy * fx,
          det = ex * px + ey * py + ez * pz;
        if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det,
          sx = ox - T[t],
          sy = oy - T[t + 1],
          sz = oz - T[t + 2],
          u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * ez - sz * ey,
          qy = sz * ex - sx * ez,
          qz = sx * ey - sy * ex,
          v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const d = (fx * qx + fy * qy + fz * qz) * inv;
        if (d > 1e-4 && d < best) {
          if (any) return 1;
          best = d;
          hit = i;
          hitU = u;
          hitV = v;
          inside = det < 0;
        }
      }
    }
    hitT = best;
    return any ? 0 : hit;
  }
  let seed = 1;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // 한 줄기가 가져오는 빛. 묻힌 자리에서 물건의 안쪽을 보면 -1
  function gather(ox, oy, oz, dx, dy, dz, out) {
    const h = trace(ox, oy, oz, dx, dy, dz, 60, false),
      d = h < 0 ? 60 : hitT;
    const open = sky(ox, oy, oz, dx, dy, dz);
    if (open && open < d) return add(out, LIGHT.sky, 0.5 + Math.max(0, dy));
    if (h < 0 || (dz > 0 && oz < ROOM.deep && (ROOM.deep + 0.05 - oz) / dz < d))
      return dz > -0.1 ? add(out, LIGHT.fill, 0.6 + Math.max(0, dy) * 1.6) : 0;
    if (inside) return d < 0.6 ? -1 : 0;
    const x = Math.round(U[h * 6] + U[h * 6 + 2] * hitU + U[h * 6 + 4] * hitV),
      y = Math.round(U[h * 6 + 1] + U[h * 6 + 3] * hitU + U[h * 6 + 5] * hitV),
      i = y * ATLAS + x;
    for (let c = 0; c < 3; c++) out[c] += A[h * 6 + c] * (L[i * 3 + c] + S[i] * LIGHT.sun[c]) + A[h * 6 + 3 + c];
    return 0;
  }
  const add = (out, light, k) => {
    for (let c = 0; c < 3; c++) out[c] += light[c] * k;
    return 0;
  };
  parentPort.on('message', ({ kind, n, i, seed: s }) => {
    const patch = patches[i],
      g = Math.round(Math.sqrt(n));
    seed = s;
    for (let y = 0; y < patch.h; y++)
      for (let x = 0; x < patch.w; x++) {
        const at = (patch.y + y) * ATLAS + patch.x + x;
        // 둥근 것은 화면의 그물처럼, 토막은 평평한 면에서 잰다. 가장자리는 조금 안쪽에서 잰다
        const { p, n: m } = patch.flat(
            Math.min(0.995, Math.max(0.005, x / (patch.w - 1))),
            Math.min(0.995, Math.max(0.005, y / (patch.h - 1))),
          ),
          [nx, ny, nz] = m,
          [ox, oy, oz] = p.map((c, k) => c + m[k] * 0.006);
        if (kind === 'sun' && BULB) {
          // 밤에는 해 대신 등이 비춘다. 멀수록 어둡고, 갓의 가장자리에서 흐려진다
          const to = BULB.at.map((c, k) => c - [ox, oy, oz][k]),
            far = Math.hypot(...to),
            way = to.map(c => c / far),
            cos = nx * way[0] + ny * way[1] + nz * way[2],
            axis = BULB.aim.map((c, k) => c - BULB.at[k]),
            slant = -axis.reduce((s, c, k) => s + c * way[k], 0) / Math.hypot(...axis),
            rim = Math.cos(BULB.angle),
            k = Math.min(1, Math.max(0, (slant - rim) / (Math.cos(BULB.angle * (1 - BULB.soft)) - rim)));
          let sum = 0;
          if (cos > 0 && k > 0) for (let j = 0; j < 4; j++) sum += trace(ox, oy, oz, way[0] + (rnd() - 0.5) * 0.02, way[1] + (rnd() - 0.5) * 0.02, way[2] + (rnd() - 0.5) * 0.02, far - 0.05, true) ? 0 : 0.25; // prettier-ignore
          S[at] = (sum * Math.max(0, cos) * k * k * (3 - 2 * k)) / Math.max(0.3, far * far);
          continue;
        }
        if (kind === 'sun') {
          let sum = 0;
          const cos = nx * SUN[0] + ny * SUN[1] + nz * SUN[2];
          if (cos > 0 && sky(ox, oy, oz, ...SUN)) for (let k = 0; k < 4; k++) sum += trace(ox, oy, oz, SUN[0] + (rnd() - 0.5) * 0.02, SUN[1] + (rnd() - 0.5) * 0.02, SUN[2] + (rnd() - 0.5) * 0.02, 60, true) ? 0 : 0.25; // prettier-ignore
          S[at] = sum * Math.max(0, cos);
          continue;
        }
        const out = [0, 0, 0],
          sign = nz < 0 ? -1 : 1,
          a = -1 / (sign + nz),
          b = nx * ny * a;
        let lost = 0;
        for (let u = 0; u < g; u++)
          for (let v = 0; v < g; v++) {
            const r2 = (u + rnd()) / g,
              r = Math.sqrt(r2),
              t = (Math.PI * 2 * (v + rnd())) / g,
              lx = r * Math.cos(t),
              ly = r * Math.sin(t),
              lz = Math.sqrt(1 - r2);
            if (gather(ox, oy, oz, (1 + sign * nx * nx * a) * lx + b * ly + nx * lz, sign * b * lx + (sign + ny * ny * a) * ly + ny * lz, -sign * nx * lx - ny * ly + nz * lz, out) < 0) lost++; // prettier-ignore
          }
        B[at] = lost > g * g * 0.35 ? 1 : 0;
        for (let c = 0; c < 3; c++) X[at * 3 + c] = out[c] / Math.max(1, g * g - lost);
      }
    parentPort.postMessage(0);
  });
}
