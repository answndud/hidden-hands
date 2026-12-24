// 올릴 파일만 dist/에 모은다: npm run build
// 첫 화면과 404가 실제로 부르는 것만 담는다. 옛 페이지, 검사, 도구는 빠진다.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)),
  OUT = join(ROOT, 'dist');
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);

for (const name of ['scene.css', 'vendor', 'light', 'sound']) await cp(join(ROOT, name), join(OUT, name), { recursive: true });

// main.js에서 시작해 불러오는 파일을 따라간다
const found = new Set(),
  queue = [join(ROOT, 'src/scene/main.js')];
while (queue.length) {
  const file = queue.pop();
  if (found.has(file)) continue;
  found.add(file);
  const code = await readFile(file, 'utf8');
  for (const [, path] of code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"](\.[^'"]+)['"]/g)) queue.push(join(dirname(file), path));
  const to = join(OUT, relative(ROOT, file));
  await mkdir(dirname(to), { recursive: true });
  await writeFile(to, code);
}

// Cloudflare Pages는 주소 끝의 .html을 떼어 다시 보낸다. 두 번 걸음하지 않게 링크를 미리 맞춘다.
// 코드가 코드를 부르기를 기다리지 않게, 쓰는 파일을 처음부터 모두 알려 준다
const preload = [...found].map(file => `<link rel="modulepreload" href="${relative(ROOT, file).replaceAll('\\', '/')}">`).join('\n');
for (const name of ['index.html', '404.html']) {
  const page = await readFile(join(ROOT, name), 'utf8'),
    three = '<link rel="modulepreload" href="vendor/three.js">',
    fixed = page.replace('href="404.html?jobs"', 'href="404?jobs"');
  if (fixed === page || !page.includes(three)) throw new Error(`${name}: 채용 링크나 미리 받을 파일의 자리를 찾지 못했다`);
  await writeFile(join(OUT, name), fixed.replace(three, `${three}\n${preload}`));
}
console.log(`dist/에 담았다. 코드 ${found.size}개`);
