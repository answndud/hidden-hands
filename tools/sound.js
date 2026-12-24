// 녹음을 다듬어 sound/에 담는다: npm run sound
// recordings/에 "발소리.m4a"처럼 종류의 이름으로 넣는다(여러 개면 "발소리 2.m4a"). 한 파일에 여러 번 이어서 녹음하면 조용한 곳에서 잘라 좋은 것을 고른다.
// 종류는 src/scene/sounds.js에 있다. 소리를 푸는 데 ffmpeg를 쓴다.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS } from '../src/scene/sounds.js';

const root = fileURLToPath(new URL('../', import.meta.url)),
  from = process.argv[2] ?? join(root, 'recordings'),
  to = process.argv[3] ?? join(root, 'sound'),
  RATE = 44100,
  FRAME = 220, // 5ms
  AIR = 0.12, // 고른 소리 사이의 빈 곳
  db = v => 20 * Math.log10(Math.max(v, 1e-7)),
  pick = (sorted, k) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * k))];

function ffmpeg(args, input) {
  const { status, stdout, stderr, error } = spawnSync('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 1 << 29 });
  if (error) throw new Error('ffmpeg가 필요합니다: brew install ffmpeg');
  if (status) throw new Error(String(stderr));
  return stdout;
}
const read = (file, eq = 'highpass=f=55') => {
  const raw = ffmpeg(['-i', file, '-map', '0:a:0', '-ac', '1', '-ar', RATE, '-af', eq, '-f', 'f32le', '-']);
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - (raw.length % 4)));
};
const levels = data => {
  const out = [];
  for (let i = 0; i + FRAME <= data.length; i += FRAME) {
    let sum = 0;
    for (let k = i; k < i + FRAME; k++) sum += data[k] ** 2;
    out.push(db(Math.sqrt(sum / FRAME)));
  }
  return out;
};
const peakOf = data => data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

// 조용한 곳에서 자른다
function cut(data, { gap, lead, long = 9 }) {
  const loud = levels(data),
    sorted = [...loud].sort((a, b) => a - b),
    floor = pick(sorted, 0.15),
    top = pick(sorted, 0.998),
    high = floor + Math.max(9, (top - floor) * 0.45),
    low = floor + Math.max(4, (top - floor) * 0.16),
    runs = [];
  for (let i = 0; i < loud.length; i++) {
    if (loud[i] < high) continue;
    let a = i,
      b = i;
    const end = runs.at(-1)?.[1] ?? -1;
    while (a > end + 1 && loud[a - 1] > low) a--;
    while (b < loud.length - 1 && loud[b + 1] > low) b++;
    if (runs.length && ((a - end) * FRAME) / RATE < gap) runs.at(-1)[1] = b;
    else runs.push([a, b]);
    i = b;
  }
  const takes = runs
    .filter(([a, b]) => a > 1 && b < loud.length - 2) // 녹음 단추를 누르는 소리는 버린다
    .filter(
      (run, _, all) =>
        run[1] - run[0] >
        0.35 *
          pick(
            all.map(([a, b]) => b - a).sort((a, b) => a - b),
            0.5,
          ),
    ) // 혼자 짧은 것은 딱 하는 잡음이다
    .map(([a, b]) => {
      if (lead) {
        // 순간의 잡음에 속지 않게 50ms씩 고르게 보고, 가장 큰 곳에서 앞으로 거슬러 간다
        const smooth = i => loud.slice(Math.max(a, i - 5), i + 5).reduce((s, v) => s + v, 0) / (i + 5 - Math.max(a, i - 5));
        let top = a;
        for (let i = a; i <= b; i++) if (smooth(i) > smooth(top)) top = i;
        const least = smooth(top) - lead;
        while (top > a && smooth(top - 1) > least) top--;
        a = top;
      }
      const start = Math.max(0, a * FRAME - 220),
        piece = data.slice(start, Math.min(data.length, (b + 1) * FRAME + 900, start + Math.round(long * RATE)));
      return { piece, peak: peakOf(piece) };
    })
    .filter(t => t.piece.length > RATE * 0.02);
  return { takes, range: top - floor };
}
// 귀에는 뾰족한 끝이 아니라 50ms 동안의 세기가 크기로 들린다. 그 세기를 맞추고, 넘치는 끝은 부드럽게 누른다
function even({ piece, peak }) {
  const parts = levels(piece),
    most = Math.max(...parts.map((_, i) => Math.sqrt(parts.slice(i, i + 10).reduce((sum, v) => sum + 10 ** (v / 10), 0) / 10))),
    gain = Math.min(0.24 / most, 2.4 / peak);
  return piece.map(v => {
    const x = Math.abs(v * gain);
    return Math.sign(v) * (x < 0.5 ? x : 0.5 + 0.4 * Math.tanh((x - 0.5) / 0.4));
  });
}
function fade(piece, a, b) {
  for (let i = 0; i < a; i++) piece[i] *= i / a;
  for (let i = 0; i < b; i++) piece[piece.length - 1 - i] *= i / b;
  return piece;
}
// 끝과 처음을 겹쳐 이음매를 없앤다. 앞뒤로 0.5초씩 더 이어 붙여 둔다
function loop(data) {
  const trim = data.slice(RATE * 0.7, Math.max(RATE * 0.7, data.length - RATE * 0.7)),
    lap = Math.round(Math.min(2, trim.length / RATE / 4) * RATE),
    long = Math.min(trim.length - lap, RATE * 40),
    body = trim.slice(0, long);
  for (let i = 0; i < lap; i++) {
    const k = ((i / lap) * Math.PI) / 2;
    body[i] = trim[i] * Math.sin(k) + trim[long + i] * Math.cos(k);
  }
  const edge = RATE / 2;
  return { data: Float32Array.from({ length: long + edge * 2 }, (_, i) => body[(i - edge + long) % long]), at: [[0.5, long / RATE]] };
}

const files = readdirSync(from).filter(f => /\.(m4a|wav|mp3|aif+|caf|mov|mp4|qta)$/i.test(f)),
  list = {},
  known = new Set();
mkdirSync(to, { recursive: true });
let size = 0;
for (const [kind, k] of Object.entries(KINDS)) {
  const mine = files.filter(f => new RegExp(`^(${k.name}|${kind})[\\s_\\-(]*\\d*\\)?\\.`, 'i').test(f.normalize('NFC')));
  mine.forEach(f => known.add(f));
  if (!mine.length) {
    console.log(`${k.name}: 아직 없음`);
    continue;
  }
  const notes = [];
  let whole, at;
  const raws = mine.map(f => read(join(from, f), k.eq));
  if (raws.some(r => peakOf(r) > 0.995)) notes.push('너무 커서 찌그러진 곳이 있음. 조금 멀리서 다시 하면 좋음');
  if (kind === 'room') {
    if (raws[0].length < RATE * 8) {
      console.log(`${k.name}: 너무 짧음. 30초 넘게 녹음해 주세요`);
      continue;
    }
    ({ data: whole, at } = loop(raws[0]));
    const sorted = levels(whole).sort((a, b) => a - b),
      gain = Math.min(0.9 / peakOf(whole), 10 ** ((-30 - pick(sorted, 0.5)) / 20));
    whole = whole.map(v => v * gain);
    if (pick(sorted, 0.999) - pick(sorted, 0.5) > 22) notes.push('중간에 튀는 소리가 있음. 되풀이될 때 거슬릴 수 있음');
    if (at[0][1] < 25) notes.push('짧아서 되풀이가 티 날 수 있음');
  } else {
    const cuts = raws.map(r => cut(r, k)),
      found = cuts.flatMap(c => c.takes),
      middle = pick(found.map(t => t.peak).sort((a, b) => a - b), 0.5); // prettier-ignore
    // 크기가 가운데에 가까운 것부터 고르고, 녹음한 차례로 둔다
    const best = [...found].sort((a, b) => Math.abs(Math.log(a.peak / middle)) - Math.abs(Math.log(b.peak / middle))).slice(0, k.most);
    if (!best.length) {
      console.log(`${k.name}: 소리를 찾지 못함. 더 크게, 사이를 띄워 다시 녹음해 주세요`);
      continue;
    }
    if (best.length < k.most) notes.push(`${k.most}개면 더 좋음`);
    if (Math.min(...cuts.map(c => c.range)) < 22) notes.push('주변 소리가 큼. 더 조용한 곳에서 다시 하면 좋음');
    const air = new Float32Array(RATE * AIR),
      parts = [air];
    let now = air.length;
    at = [];
    for (const t of found.filter(t => best.includes(t))) {
      const piece = fade(
        even(t),
        Math.round((k.soft ?? 0.0025) * RATE),
        Math.round(Math.min(RATE * (k.soft ? 0.5 : 0.12), t.piece.length * (k.soft ? 0.55 : 0.4))),
      );
      at.push([+(now / RATE).toFixed(4), +(piece.length / RATE).toFixed(4)]);
      parts.push(piece, air);
      now += piece.length + air.length;
    }
    whole = new Float32Array(now);
    let i = 0;
    for (const p of parts) (whole.set(p, i), (i += p.length));
    notes.unshift(`${found.length}개 찾아 ${best.length}개 씀`);
  }
  const file = join(to, `${kind}.m4a`);
  // -map_metadata: 녹음한 곳과 때 같은 정보를 남기지 않는다
  ffmpeg(['-y', '-f', 'f32le', '-ar', RATE, '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', file], Buffer.from(whole.buffer)); // prettier-ignore
  list[kind] = at;
  size += statSync(file).size;
  console.log(`${k.name}: ${notes.join(' · ') || '좋음'}`);
}
for (const f of files) if (!known.has(f)) console.log(`${f}: 이름을 알 수 없어 건너뜀`);
writeFileSync(join(to, 'list.json'), JSON.stringify(list) + '\n');
console.log(`${Object.keys(list).length}/${Object.keys(KINDS).length}가지, ${Math.round(size / 1024)}KB`);
