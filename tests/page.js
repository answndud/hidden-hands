// 화면 검사. 낮은 순위로, 브라우저 하나에서 한 번에 한 쪽만 연다: npm run test:page
import { readFile } from 'node:fs/promises';
import { getPriority, setPriority } from 'node:os';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url)),
  TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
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
async function visit(name, options, test, before) {
  const context = await browser.newContext(options),
    page = await context.newPage(),
    outside = [];
  page.setDefaultTimeout(9000);
  page.on('request', r => !r.url().startsWith(site) && !/^(data|blob):/.test(r.url()) && outside.push(r.url()));
  page.on('pageerror', e => ok(`${name}: 오류 ${e.message}`, false));
  page.on('console', m => m.type() === 'error' && ok(`${name}: 콘솔 ${m.text().slice(0, 300)}`, false));
  await before?.(page);
  await page.goto(`${site}?still`);
  await page.waitForSelector('html.ready');
  await test(page);
  ok(`${name}: 바깥으로 나가는 요청 없음`, !outside.length, outside.join());
  await context.close();
}
const step = (page, seconds) => page.evaluate(s => (app.step(s), app.draw(), app.parts[0].back.act.state), seconds);
// 일꾼의 발바닥과 헬멧 끝이 화면에서 몇 px 떨어져 있나
const tall = page =>
  page.evaluate(() => {
    const { camera } = app.back,
      { body } = app.parts[0].back.act,
      at = y => ((1 - camera.position.clone().set(body.x, y, body.z).project(camera).y) / 2) * document.getElementById('view').clientHeight;
    return at(0) - at(1);
  });

try {
  await visit('가로 1440', { viewport: { width: 1440, height: 900 } }, async page => {
    const button = page.getByRole('button', { name: '지금 시작하기' }),
      { x, y, width, height } = await button.boundingBox(),
      cx = x + width / 2,
      cy = y + height / 2;
    const size = await tall(page);
    ok('일꾼의 키가 단추 높이만 하다', Math.abs(size / height - 1) < 0.08, `${size.toFixed(1)}px, 단추 ${height}px`);
    await page.mouse.move(cx, y - 200);
    ok('멀리 있으면 쉰다', (await step(page, 0.3)) === 'rest');
    await page.mouse.move(cx, y - 40);
    ok('마우스가 다가가면 긴장한다', (await step(page, 0.6)) === 'tense');
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    ok('누르면 밀려난다', (await step(page, 0.3)) === 'hit');
    ok('앞면의 단추도 눌려 있다', (await button.evaluate(b => Number(b.style.getPropertyValue('--in')))) > 0.9);
    await page.mouse.up();
    ok('앞면의 글이 나온다', (await page.getByRole('status').textContent()).startsWith('자동으로'));
    ok('돌아서서 도로 민다', (await step(page, 1)) === 'push');
    await step(page, 2);
    ok('단추가 다 돌아온다', (await button.evaluate(b => Number(b.style.getPropertyValue('--in')))) < 0.01);
    await page.mouse.move(cx, y - 300);
    ok('떠나면 한숨을 쉰다', (await step(page, 1.2)) === 'sigh');
    ok('다시 쉰다', (await step(page, 3)) === 'rest');

    await page.mouse.click(cx, y - 300); // 단추에 남은 초점을 치운다
    await page.keyboard.press('Tab');
    ok('키보드로 다가가도 긴장한다', (await step(page, 0.6)) === 'tense');
    await page.keyboard.down('Enter');
    ok('키보드로 눌러도 밀려난다', (await step(page, 0.3)) === 'hit');
    await page.keyboard.up('Enter');
    await step(page, 3);
    await page.keyboard.press('Tab');
    ok('키보드가 떠나면 한숨을 쉰다', (await step(page, 1.2)) === 'sigh');
  });

  await visit('세로 390', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async page => {
    const button = page.getByRole('button', { name: '지금 시작하기' }),
      wide = await page.evaluate(() => document.documentElement.scrollWidth);
    ok('옆으로 넘치지 않는다', wide <= 390, `${wide}px`);
    await button.tap();
    ok('손가락으로 눌러도 밀려난다', (await step(page, 0.3)) === 'hit');
    await page.waitForTimeout(700);
    await step(page, 2.2);
    ok('손가락을 떼면 한숨까지 이어진다', ['sigh', 'rest'].includes(await step(page, 0.5)));
  });

  await visit(
    'WebGL 없음',
    { viewport: { width: 1280, height: 800 } },
    async page => {
      await page.getByRole('button', { name: '지금 시작하기' }).click();
      ok('뒷면 없이도 단추가 작동한다', (await page.getByRole('status').textContent()).startsWith('자동으로'));
      ok('뒷면 자리를 비워 두지 않는다', !(await page.locator('#back').isVisible()));
    },
    page =>
      page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
          return kind.startsWith('webgl') ? null : get.call(this, kind, ...rest);
        };
        console.error = () => {}; // three.js가 알리는 WebGL 오류는 여기서 당연하다
      }),
  );
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
