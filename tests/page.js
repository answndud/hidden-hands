// 첫 장면의 화면 검사. 낮은 순위로, 브라우저 하나에서 한 번에 한 쪽만 연다: npm run test:page
import { readFile } from 'node:fs/promises';
import { getPriority, setPriority } from 'node:os';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url)),
  TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const server = createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)),
    file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path);
  try {
    if (!file.startsWith(ROOT)) throw 0;
    const data = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(data);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const site = `http://127.0.0.1:${server.address().port}/`;
if (getPriority() < 15) setPriority(15); // 다른 일에 지장이 없게 뒤로 물러난다. 브라우저도 이 순위를 물려받는다
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
});

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
async function visit(name, options, test, { query = '?still', before } = {}) {
  const context = await browser.newContext(options),
    page = await context.newPage(),
    outside = [];
  page.setDefaultTimeout(15000);
  page.on('request', r => !r.url().startsWith(site) && !/^(data|blob):/.test(r.url()) && outside.push(r.url()));
  page.on('pageerror', e => ok(`${name}: 오류 ${e.message}`, false));
  page.on(
    'console',
    m =>
      m.type() === 'error' &&
      !(name === '뒷면이 없을 때' && /creating WebGL context/.test(m.text())) &&
      ok(`${name}: 콘솔 ${m.text().slice(0, 300)}`, false),
  );
  await before?.(page);
  await page.goto(site + query);
  await page.waitForSelector('html.loaded');
  await test(page);
  ok(`${name}: 바깥으로 나가는 요청 없음`, !outside.length, outside.join());
  await context.close();
}
const run = (page, seconds) =>
  page.evaluate(s => {
    for (let t = 0; t < s - 1e-6; t += 1 / 60) app.step(1 / 60);
    app.draw(true);
    app.label();
    const { body, state, depth, presses } = app.hero;
    return {
      state,
      depth,
      presses,
      head: app.stage.project(body.x, 1, body.z),
      foot: app.stage.project(body.x, 0, body.z),
      chest: app.stage.project(body.x + 0.6, 0.5, 0.3),
      calls: app.stage.renderer.info.render.calls,
      k: app.flip.k,
    };
  }, seconds);

try {
  for (const [name, viewport, least] of [
    ['가로 1440', { width: 1440, height: 900 }, 135],
    ['세로 390', { width: 390, height: 844 }, 80],
  ])
    await visit(name, { viewport }, async page => {
      const start = page.getByRole('button', { name: '지금 시작하기' }),
        inside = await page.evaluate(() => ['h1', '.lead', '#start', '.state', '#corner'].filter(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1; })); // prettier-ignore
      ok(`${name}: 앞면의 글과 단추가 화면 안에 있다`, !inside.length, inside.join());
      const sizes = await page.evaluate(() => new Set([...document.querySelectorAll('h1, .lead, .brand, .state span, #start, .said, #corner .label')].map(e => getComputedStyle(e).fontSize)).size); // prettier-ignore
      ok(`${name}: 글자 크기가 여섯 단계를 넘지 않는다`, sizes <= 6, sizes);
      await start.click();
      let now = await run(page, 0.3);
      ok(`${name}: 앞면에서 누르면 뒤에서 나가떨어진다`, now.presses === 1 && ['fly', 'down'].includes(now.state), now.state);
      const pressed = await start.evaluate(e => +e.style.getPropertyValue('--in'));
      ok(`${name}: 단추가 스스로 돌아오지 못하고 눌려 있다`, pressed > 0.3, pressed);
      await page.mouse.move(5, 5);
      await run(page, 14);
      await page.locator('#corner').click();
      now = await run(page, 9);
      ok(
        `${name}: 앞면의 글이 뒷면에 겹치지 않는다`,
        await page.locator('.said').evaluate(e => getComputedStyle(e).visibility === 'hidden'),
      );
      const tall = now.foot[1] - now.head[1];
      ok(`${name}: 뒤집으면 카메라가 다가가 주인공이 크게 보인다`, now.k === 1 && tall >= least, `${tall.toFixed(0)}px`);
      ok(`${name}: 주인공이 화면 안에 있다`, now.head[0] > 0 && now.head[0] < viewport.width && now.foot[1] < viewport.height);
      ok(`${name}: 한 장에 그리는 명령이 250번 이하다`, now.calls <= 250, now.calls);
      // 뒷면에서도 비치는 단추를 누를 수 있다
      await page.mouse.move(...now.chest);
      now = await run(page, 0.6);
      ok(`${name}: 뒤에서 단추에 다가가면 버틴다`, now.state === 'brace', now.state);
      await page.mouse.down();
      await page.mouse.up();
      now = await run(page, 0.3);
      ok(`${name}: 뒤에서 눌러도 나가떨어진다`, now.presses === 2, now.state);
      await page.keyboard.press('Tab');
      await start.focus();
      await page.keyboard.press('Enter');
      now = await run(page, 0.2);
      ok(`${name}: 뒤집힌 채 키보드로도 누를 수 있다`, now.presses === 3, now.presses);
      await page.keyboard.press('Escape');
      now = await run(page, 2.5);
      ok(
        `${name}: Esc로 앞면에 돌아온다`,
        now.k === 0 && (await page.evaluate(() => !document.documentElement.className.includes('behind'))),
      );
    });

  // 머리가 크고 팔이 짧아 자세를 고칠 때마다 헬멧이 단추를 뚫기 쉽다. 연기 한 바퀴를 돌며 겉면의 점으로 잰다
  await visit('몸', { viewport: { width: 1000, height: 700 } }, async page => {
    const { wall, floor, seen } = await page.evaluate(() => {
      const { hero, stage, flip } = app,
        { group } = stage.doll,
        parts = [],
        wall = [9, ''],
        floor = [9, ''],
        seen = new Set();
      group.traverse(m => m.isMesh && m.castShadow && parts.push(m));
      const v = group.position.clone(),
        back = group.matrixWorld.clone();
      const measure = () => {
        app.draw(true);
        seen.add(hero.state);
        const face = 0.313 + hero.depth * 0.62;
        back.copy(group.matrixWorld).invert();
        for (const m of parts) {
          const p = m.geometry.attributes.position;
          for (let i = 0; i < p.count; i += 9) {
            v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(back);
            if (v.y < floor[0]) floor.splice(0, 2, v.y, `${hero.state} ${hero.t.toFixed(1)}`);
            if (Math.abs(v.x) < 1.6 && v.y < 0.9 && v.z - face < wall[0])
              wall.splice(0, 2, v.z - face, `${hero.state} ${hero.t.toFixed(1)}`);
          }
        }
      };
      const play = seconds => {
        for (let t = 0; t < seconds; t += 0.15) {
          for (let i = 0; i < 9; i++) app.step(1 / 60);
          measure();
        }
      };
      flip.goal = 1;
      play(20);
      hero.on('near');
      play(2);
      for (const held of [0.1, 3]) {
        hero.on('press');
        play(held);
        hero.on('release');
        play(5);
      }
      hero.tired = 1;
      hero.on('leave');
      play(16);
      return { wall, floor, seen: [...seen] };
    });
    ok('헬멧과 손이 단추를 뚫지 않는다', wall[0] > -0.03, `${wall[0].toFixed(3)} ${wall[1]}`);
    ok('손발이 바닥을 뚫지 않는다', floor[0] > -0.03, `${floor[0].toFixed(3)} ${floor[1]}`);
    ok('여러 동작을 모두 거쳤다', seen.length >= 9, seen.join());
  });

  await visit('뒷면이 없을 때', { viewport: { width: 1280, height: 800 } }, async page => {
    await page.getByRole('button', { name: '지금 시작하기' }).click();
    ok('WebGL이 없어도 앞면의 단추는 작동한다', (await page.locator('.said.on').count()) === 1 && !(await page.locator('#corner').isVisible()));
  }, { before: page => page.addInitScript(() => (HTMLCanvasElement.prototype.getContext = (get => function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); })(HTMLCanvasElement.prototype.getContext))) }); // prettier-ignore

  // 진짜 빠르기로: 열자마자 뒤집고 눌러 본다. 준비하는 동안에도 멈추면 안 된다
  await visit(
    '재생',
    { viewport: { width: 1440, height: 900 } },
    async page => {
      await page.locator('#corner').click();
      await page.waitForFunction(() => app.flip.k === 1);
      await page.waitForTimeout(3000);
      await page.evaluate(() => (app.hero.on('near'), app.hero.on('press'), setTimeout(() => app.hero.on('release'), 100)));
      await page.waitForTimeout(3000);
      const { long, slow, all } = await page.evaluate(() => ({
        long: window.long,
        slow: window.gaps.filter(g => g > 50).length,
        all: window.gaps.length,
      }));
      ok('재생: 화면을 멈추는 긴 작업이 없다', !long.some(d => d > 120), `가장 긴 것 ${Math.max(0, ...long)}ms`);
      ok('재생: 50ms 넘게 멈춘 장면이 드물다', slow <= 3, `${all}장 가운데 ${slow}장`);
    },
    {
      query: '',
      before: page =>
        page.addInitScript(() => {
          window.long = [];
          window.gaps = [];
          new PerformanceObserver(list => list.getEntries().forEach(e => window.long.push(Math.round(e.duration)))).observe({
            entryTypes: ['longtask'],
          });
          let last = 0;
          const tick = t => (last && window.gaps.push(t - last), (last = t), requestAnimationFrame(tick));
          requestAnimationFrame(tick);
        }),
    },
  );
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
