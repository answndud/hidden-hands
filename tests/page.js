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
const step = (page, seconds) =>
  page.evaluate(s => {
    for (let t = 0; t < s - 1e-6; t += 1 / 60) app.step(1 / 60);
    app.draw();
    app.label();
    return Object.fromEntries(app.parts.map(p => [p.spec.kind, p.back.act.state]));
  }, seconds);
const turned = page => page.evaluate(() => app.flip.k);
const LABEL = '지금 시작하기';

try {
  await visit('가로 1440', { viewport: { width: 1440, height: 900 } }, async page => {
    const button = page.getByRole('button', { name: LABEL }),
      input = page.getByRole('textbox'),
      corner = page.locator('#corner'),
      { x, y, width, height } = await button.boundingBox(),
      cx = x + width / 2,
      cy = y + height / 2;
    ok('일꾼이 다섯 명이다', (await page.evaluate(() => app.parts.flatMap(p => p.back.act.workers).length)) === 5);

    /* 단추 */
    const depth = () => button.evaluate(b => Number(b.style.getPropertyValue('--in')));
    await page.mouse.move(cx, y - 200);
    ok('멀리 있으면 쉰다', (await step(page, 0.3)).button === 'rest');
    await page.mouse.move(cx, y - 40);
    ok('마우스가 다가가면 긴장한다', (await step(page, 0.6)).button === 'tense');
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    ok('누르면 밀려난다', (await step(page, 0.3)).button === 'hit');
    ok('앞면의 단추도 눌려 있다', (await depth()) > 0.9);
    await page.mouse.up();
    ok('앞면의 글이 나온다', (await page.getByRole('status').textContent()).startsWith('자동으로'));
    await step(page, 1.1);
    const half = await depth();
    ok('낌새: 단추가 한 번에 돌아오지 않는다', half > 0.1 && half < 0.9, half.toFixed(2));
    await step(page, 2);
    ok('단추가 다 돌아온다', (await depth()) < 0.01);
    await page.mouse.move(cx, y - 300);
    ok('떠나면 한숨을 쉰다', (await step(page, 1.2)).button === 'sigh');
    await step(page, 3);

    /* 키보드 */
    await page.mouse.click(cx, y - 300);
    await page.keyboard.press('Tab');
    while (!(await button.evaluate(b => b === document.activeElement))) await page.keyboard.press('Tab');
    ok('키보드로 다가가도 긴장한다', (await step(page, 0.6)).button === 'tense');
    await page.keyboard.down('Enter');
    ok('키보드로 눌러도 밀려난다', (await step(page, 0.3)).button === 'hit');
    await page.keyboard.up('Enter');
    await step(page, 3);
    await page.keyboard.press('Tab');
    ok('다음 탭은 입력창이다', await input.evaluate(i => i === document.activeElement));
    const states = await step(page, 0.8);
    ok(
      '키보드가 옮겨 가면 앞의 일꾼은 한숨, 다음 일꾼은 긴장',
      states.button === 'sigh' && states.input === 'tense',
      JSON.stringify(states),
    );

    /* 입력창 */
    let upside = false;
    for (const ch of 'Hello 무인 works by hand') {
      await page.keyboard.type(ch);
      await step(page, 0.1);
      upside ||= await page.evaluate(() => [...document.querySelectorAll('.ink i')].some(i => /rotate\(1[78]/.test(i.style.transform)));
    }
    ok('낌새: 글자가 거꾸로 찍혔다가 고쳐진다', upside);
    await step(page, 1.5);
    const ink = await page.evaluate(() =>
      [...document.querySelectorAll('.ink i')].map(i => [i.textContent, i.style.opacity, i.getBoundingClientRect().left]),
    );
    ok('친 글자가 그대로 남는다', (await input.inputValue()) === 'Hello 무인 works by hand' && ink.map(i => i[0]).join('') === 'Hello 무인 works by hand' && ink.every(i => i[1] === '1')); // prettier-ignore
    const drift = await page.evaluate(() => {
      // 보이는 글자의 폭과 진짜 입력창의 글자 폭이 같아야 커서가 어긋나지 않는다
      const i = document.querySelector('.box input'),
        c = document.createElement('canvas').getContext('2d'),
        s = getComputedStyle(i);
      c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      c.fontKerning = 'none';
      return Math.abs(document.querySelector('.ink span').getBoundingClientRect().width - c.measureText(i.value).width);
    });
    ok('찍힌 글자와 입력 커서가 어긋나지 않는다', drift < 1.5, `${drift.toFixed(2)}px`);

    /* 스크롤 */
    await page.keyboard.press('Tab');
    await page.mouse.move(200, 500);
    await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
    await page.waitForTimeout(80);
    ok('스크롤하면 바퀴를 돌린다', ['haul', 'ride'].includes((await step(page, 0.05)).scroll));
    let jolt = 0;
    for (let i = 0; i < 60; i++) {
      await step(page, 1 / 60);
      jolt = Math.max(
        jolt,
        await page.evaluate(() => Math.abs(parseFloat(document.getElementById('front').style.getPropertyValue('--jolt')))),
      );
    }
    ok('낌새: 빨리 내리면 앞면이 덜컥한다', jolt > 3, `${jolt}px`);

    /* 뒤집기: 앞뒤가 한 장인가 */
    let apart = 0;
    for (const k of [0.1, 0.3, 0.45, 0.55]) {
      apart = Math.max(apart, await page.evaluate(k => {
        app.flip.k = app.flip.goal = k;
        app.step(0);
        const out = [];
        for (const el of [document.getElementById('front')]) {
          // 앞면의 네 귀퉁이에 점을 놓고 잰다
          const { size } = app.sheet();
          for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) {
            const dot = document.createElement('i');
            dot.style.cssText = `position:absolute;width:0;height:0;left:${x * size.w}px;top:${y * size.h}px`;
            el.append(dot);
            const r = dot.getBoundingClientRect(), p = app.back.project(x * size.w, y * size.h);
            dot.remove();
            out.push(Math.hypot(r.left - p[0], r.top - p[1]));
          }
        }
        return Math.max(...out);
      }, k)); // prettier-ignore
    }
    ok('도는 동안 HTML과 3D가 어긋나지 않는다', apart < 0.5, `${apart.toFixed(3)}px`);
    await page.evaluate(() => {
      app.flip.k = app.flip.goal = 0;
      scrollTo({ top: 0, behavior: 'instant' });
    });
    await step(page, 6);

    /* 모서리를 끌어 뒤집기, 첫 장면 */
    const c = await corner.boundingBox();
    await page.mouse.move(c.x + 70, c.y + 70);
    await page.mouse.down();
    await page.mouse.move(c.x - 300, c.y, { steps: 5 });
    ok('모서리를 끄는 만큼 돈다', (await turned(page)) > 0.2, (await turned(page)).toFixed(2));
    await page.mouse.up();
    await step(page, 1.6);
    ok('놓으면 마저 뒤집힌다', (await turned(page)) === 1);
    ok('첫 장면이 시작된다', await page.evaluate(() => app.parts.every(p => p.back.act.scene?.first && p.back.act.scene.t < 4)));
    ok('뒤집은 뒤에도 치던 입력창이 골라져 있다', await input.evaluate(i => i === document.activeElement));
    await page.keyboard.type('?');
    ok('뒤집자마자 친 글자도 들어간다', (await input.inputValue()).endsWith('hand?'));
    await step(page, 7);

    /* 뒷면에서 가리키고 누르고 치기 */
    const spot = kind => page.evaluate(k => {
      const r = app.parts.find(p => p.spec.kind === k).rect;
      return app.back.project(r.left + r.width / 2, r.top + r.height / 2);
    }, kind); // prettier-ignore
    await page.evaluate(() => (document.querySelector('.done').textContent = ''));
    const [bx, by] = await spot('button');
    await page.mouse.move(bx, by);
    ok('뒷면에서 가리켜도 긴장한다', (await step(page, 0.6)).button === 'tense');
    await page.mouse.down();
    ok('뒷면에서 눌러도 밀려난다', (await step(page, 0.3)).button === 'hit');
    await page.mouse.up();
    ok('뒷면에서 눌러도 앞면의 일이 일어난다', (await page.getByRole('status').textContent()).startsWith('자동으로'));
    await page.mouse.click(...(await spot('input')));
    await page.keyboard.press('End');
    await page.keyboard.type('!');
    ok('뒷면에서도 글자를 칠 수 있다', (await input.inputValue()).endsWith('hand?!'));
    await step(page, 1);
    await page.keyboard.press('Escape');
    await step(page, 1.6);
    ok('Esc로 돌아온다', (await turned(page)) === 0);

    /* 키보드로, 그리고 맨 아래를 지나 뒤집기 */
    await corner.focus();
    await page.keyboard.press('Enter');
    await step(page, 1.6);
    ok('키보드로 뒤집는다', (await turned(page)) === 1);
    ok('두 번째부터는 짧게 들킨다', await page.evaluate(() => app.parts.every(p => p.back.act.scene?.first !== true)));
    await page.keyboard.press('Enter');
    await step(page, 1.6);
    ok('같은 단추로 돌아온다', (await turned(page)) === 0);
    await page.mouse.move(400, 400);
    await page.evaluate(() => scrollTo({ top: 9999, behavior: 'instant' }));
    await page.waitForTimeout(80);
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 100);
    await page.waitForTimeout(80);
    await step(page, 1.6);
    ok('맨 아래를 지나 계속 내리면 넘어간다', (await turned(page)) === 1);
  });

  await visit('창 너비 바꾸기', { viewport: { width: 1280, height: 800 } }, async page => {
    await page.getByRole('textbox').fill('무인');
    await step(page, 1);
    await page.setViewportSize({ width: 800, height: 800 });
    await page.waitForTimeout(400);
    await step(page, 1);
    const [text, off] = await page.evaluate(() => {
      const { rect } = app.parts.find(p => p.spec.kind === 'input'),
        r = document.querySelector('.box').getBoundingClientRect();
      return [[...document.querySelectorAll('.ink i')].map(i => i.style.opacity + i.textContent).join(), Math.abs(rect.left - r.left)];
    });
    ok('친 글자가 남는다', text === '1무,1인', text);
    ok('일꾼의 자리도 다시 잡는다', off < 1, `${off}px`);
  });

  await visit('동작 줄이기', { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }, async page => {
    await page.locator('#corner').click();
    await step(page, 0.3);
    ok('회전만 짧아진다', (await turned(page)) === 1);
    ok('연기는 그대로다', await page.evaluate(() => app.parts.every(p => p.back.act.scene?.first)));
  });

  await visit('세로 390', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async page => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    ok('옆으로 넘치지 않는다', wide <= 390, `${wide}px`);
    await page.getByRole('button', { name: LABEL }).tap();
    ok('손가락으로 눌러도 밀려난다', (await step(page, 0.3)).button === 'hit');
    await page.waitForTimeout(600);
    await step(page, 2.2);
    ok('손가락을 떼면 한숨까지 이어진다', ['sigh', 'rest'].includes((await step(page, 0.5)).button));
    await page.locator('#corner').tap();
    await step(page, 1.6);
    ok('손가락으로 뒤집는다', (await turned(page)) === 1);
    const seen = await page.evaluate(() =>
      app.parts.filter(p => p.rect).every(({ rect: r }) => {
        const a = app.back.project(r.left, r.top + r.height), b = app.back.project(r.left, r.top), c = app.back.project(r.left + r.width, r.top);
        return Math.hypot(a[0] - b[0], a[1] - b[1]) > 44 && c[0] > -10 && b[0] < 400 && a[1] < 844;
      }),
    ); // prettier-ignore
    ok('뒷면의 부품이 화면 안에 있고 일꾼의 키가 44px를 넘는다', seen);
  });

  await visit(
    'WebGL 없음',
    { viewport: { width: 1280, height: 800 } },
    async page => {
      await page.getByRole('button', { name: LABEL }).click();
      ok('뒷면 없이도 단추가 작동한다', (await page.getByRole('status').textContent()).startsWith('자동으로'));
      await page.getByRole('textbox').fill('무인');
      ok('뒷면 없이도 친 글자가 보인다', (await page.locator('.inked').count()) === 0);
      ok('뒤집는 모서리를 숨긴다', !(await page.locator('#corner').isVisible()));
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
