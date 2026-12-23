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
async function visit(name, options, test, before, query = '') {
  if (process.argv[2] && !name.includes(process.argv[2])) return; // 하나만 골라 본다: npm run test:page -- 결말
  const context = await browser.newContext(options),
    page = await context.newPage(),
    outside = [];
  page.setDefaultTimeout(9000);
  page.on('request', r => !r.url().startsWith(site) && !/^(data|blob):/.test(r.url()) && outside.push(r.url()));
  page.on('pageerror', e => ok(`${name}: 오류 ${e.message}`, false));
  page.on('console', m => m.type() === 'error' && ok(`${name}: 콘솔 ${m.text().slice(0, 300)}`, false));
  await before?.(page);
  await page.goto(`${site}old.html?still${query.includes('at=') ? '' : '&at=10:00'}${query}`);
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
    return Object.fromEntries(app.parts.toReversed().map(p => [p.spec.kind, p.back.act.state]));
  }, seconds);
const turned = page => page.evaluate(() => app.flip.k);
const LABEL = '지금 시작하기';

try {
  await visit('가로 1440', { viewport: { width: 1440, height: 900 } }, async page => {
    const button = page.getByRole('button', { name: LABEL }),
      input = page.locator('#write'),
      said = page.locator('.hero .done'),
      corner = page.locator('#corner'),
      { x, y, width, height } = await button.boundingBox(),
      cx = x + width / 2,
      cy = y + height / 2;
    const crew = await page.evaluate(() => app.parts.map(p => [p.spec.kind, p.back.act.workers.length]));
    const people = crew.reduce((n, [, k]) => n + k, 0);
    ok(
      '부품마다 일꾼이 있고 모두 마흔 명 안팎이다',
      crew.every(([, n]) => n > 0) && people >= 36 && people <= 46,
      `부품 ${crew.length}개, 일꾼 ${people}명`,
    );
    const empty = await page.evaluate(() => {
      const at = el => el.getBoundingClientRect(),
        spots = app.parts.filter(p => p.rect).map(p => p.front.el);
      return [...document.querySelectorAll('#front :is(button, a, input, select, textarea, [tabindex], h1, h2, .figure)')]
        .filter(el => at(el).width && !spots.some(s => s.contains(el)))
        .map(el => el.className || el.tagName);
    });
    ok('앞면의 단추, 입력창, 제목 뒤에 빈 자리가 없다', !empty.length, empty.join());
    const twins = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
      return ids.filter((id, i) => ids.indexOf(id) !== i);
    });
    ok('같은 id가 두 번 나오지 않는다', !twins.length, twins.join());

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
    ok('앞면의 글이 나온다', (await said.textContent()).startsWith('자동으로'));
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
    while (!(await input.evaluate(i => i === document.activeElement))) await page.keyboard.press('Tab');
    ok('탭으로 입력창까지 간다', true);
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
      const i = document.querySelector('#write'),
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
    await page.evaluate(() =>
      scrollTo({ top: document.getElementById('write').getBoundingClientRect().top + scrollY - 400, behavior: 'instant' }),
    );
    await step(page, 0.5);

    /* 모서리를 끌어 뒤집기, 첫 장면 */
    const c = await corner.boundingBox();
    await page.mouse.move(c.x + 70, c.y + 70);
    await page.mouse.down();
    await page.mouse.move(c.x - 300, c.y, { steps: 5 });
    ok('모서리를 끄는 만큼 돈다', (await turned(page)) > 0.2, (await turned(page)).toFixed(2));
    await page.mouse.up();
    await step(page, 1.6);
    ok('놓으면 마저 뒤집힌다', (await turned(page)) === 1);
    ok(
      '첫 장면이 시작된다',
      await page.evaluate(() =>
        app.parts.filter(p => ['input', 'scroll'].includes(p.spec.kind)).every(p => p.back.act.scene?.first && p.back.act.scene.t < 4),
      ),
    );
    ok('뒤집은 뒤에도 치던 입력창이 골라져 있다', await input.evaluate(i => i === document.activeElement));
    await page.keyboard.type('?');
    ok('뒤집자마자 친 글자도 들어간다', (await input.inputValue()).endsWith('hand?'));
    await step(page, 7);

    /* 뒷면에서 가리키고 누르고 치기 */
    const spot = kind => page.evaluate(k => {
      const r = app.parts.find(p => p.spec.kind === k).rect;
      return app.back.project(r.left + r.width / 2, r.top + r.height / 2);
    }, kind); // prettier-ignore
    await page.evaluate(() => (scrollTo({ top: 0, behavior: 'instant' }), (document.querySelector('.done').textContent = '')));
    await step(page, 9);
    const [bx, by] = await spot('button');
    await page.mouse.move(bx, by);
    ok('뒷면에서 가리켜도 긴장한다', (await step(page, 0.6)).button === 'tense');
    await page.mouse.down();
    ok('뒷면에서 눌러도 밀려난다', (await step(page, 0.3)).button === 'hit');
    await page.mouse.up();
    ok('뒷면에서 눌러도 앞면의 일이 일어난다', (await said.textContent()).startsWith('자동으로'));
    await page.evaluate(() =>
      scrollTo({ top: document.getElementById('write').getBoundingClientRect().top + scrollY - 400, behavior: 'instant' }),
    );
    await step(page, 0.5);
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
    await page.evaluate(() => scrollTo({ top: 99999, behavior: 'instant' }));
    await page.waitForTimeout(80);
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 100);
    await page.waitForTimeout(80);
    await step(page, 1.6);
    ok('맨 아래를 지나 계속 내리면 넘어간다', (await turned(page)) === 1);
  });

  // 부품마다 앞면에서 한 번, 뒷면에서 한 번 쓴다. 값은 늘 쓴 사람의 것이다
  await visit('부품 쓰기', { viewport: { width: 1440, height: 900 } }, async page => {
    const $ = sel => page.locator(sel).first(),
      text = sel => $(sel).textContent();
    const state = () => page.evaluate(() => Object.fromEntries(app.parts.toReversed().map(p => [p.spec.kind, p.back.act.state])));
    await page.locator('.icon').press('Enter');
    await step(page, 0.3);
    const early = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await step(page, 0.8);
    ok(
      '어두운 화면: 일꾼이 전구를 뺀 뒤에 어두워진다',
      !early && (await page.evaluate(() => document.documentElement.classList.contains('dark'))),
    );
    await page.locator('.icon').press('Enter');
    await step(page, 3);
    ok('어두운 화면: 다시 누르면 밝아진다', !(await page.evaluate(() => document.documentElement.classList.contains('dark'))));

    await page.locator('#memo').fill('오늘 할 일');
    ok('자동 저장: 적는 동안 저장 중이다', (await step(page, 0.1)) && (await text('.state')) === '저장 중…');
    await step(page, 3);
    ok('자동 저장: 다 옮겨 적으면 저장됨', (await text('.state')) === '저장됨');
    await page.getByRole('button', { name: '세모' }).click();
    await step(page, 0.3);
    const [one, two] = await page.evaluate(() =>
      [...document.querySelectorAll('.screen polyline')].map(l => l.getAttribute('points').length),
    );
    ok('동기화: 둘째 기기가 조금 늦다', one > two * 1.5, `${one}, ${two}`);
    await page.getByRole('button', { name: '최적화 시작' }).click();
    await step(page, 3.8);
    ok('진행 막대: 99%에서 멈춘다', (await text('.progress .note')).endsWith('99%'), await text('.progress .note'));
    await step(page, 2.5);
    ok('진행 막대: 끝난다', (await text('.progress .note')).includes('마쳤습니다'));
    await page.locator('#level').press('ArrowRight');
    ok('슬라이더: 화살표로 움직이면 밧줄을 당긴다', (await step(page, 0.1)).slider === 'drag' && (await text('output')) === '71%');
    await page.locator('#role').selectOption('퇴근');
    ok('고르기: 두루마리를 끌어내린다', (await step(page, 0.2)).select === 'pull');
    await page.getByRole('checkbox').check();
    await step(page, 1);
    ok(
      '체크박스: 표시가 칠해진다',
      (await page.getByRole('checkbox').isChecked()) && (await $('.tick polyline').getAttribute('points')).length > 50,
    );
    await page.getByRole('switch').click();
    await step(page, 0.1);
    const before = await page.locator('.amount strong').allTextContents();
    await step(page, 2);
    const after = await page.locator('.amount strong').allTextContents();
    ok('요금: 가격표를 갈아 끼운 뒤에 바뀐다', before[1] === '19,000원' && after.join() === '0원,15,200원,39,200원', after.join());
    await page.getByRole('button', { name: '다음 후기' }).click();
    await step(page, 2);
    ok('후기: 다음 손님으로 바뀐다', (await text('.who')).startsWith('이고객'));
    await page.locator('#ask').fill('거기 사람 있어요?');
    await page.locator('#ask').press('Enter');
    await step(page, 1);
    const part = await page.locator('.log .bot').last().textContent();
    await step(page, 4);
    const whole = await page.locator('.log .bot').last().textContent();
    ok('상담: 답을 한 글자씩 친다', whole.startsWith('저는 사람이 아닙니다') && whole.length > part.length && whole.startsWith(part), part);
    await page.getByRole('button', { name: '거부' }).click();
    ok('쿠키: 거부하면 풀이 죽는다', (await step(page, 0.2)).notice === 'sulk');
    await page.locator('.paper').evaluate(p => (p.scrollTop = 100));
    await page.waitForTimeout(80);
    ok('약관: 내리면 두루마리 위에서 뛴다', (await step(page, 0.3)).terms === 'run');
    const links = await page.locator('.board').evaluateAll(a => a.map(x => [x.target, x.rel, new URL(x.href).protocol].join(' ')));
    ok('게시판: 두 작품으로 가는 문이 새 창으로 열린다', links.length === 2 && links.every(l => l === '_blank noopener noreferrer https:'));

    /* 뒷면에서 */
    await page.locator('#corner').click();
    await step(page, 9);
    const go = async (kind, sel) => {
      const at = await page.evaluate(([k, sel]) => {
        const p = app.parts.find(p => p.spec.kind === k),
          mid = r => scrollTo({ top: r.top + r.height / 2 + scrollY - 430, behavior: 'instant' });
        const el = sel ? document.querySelector(sel) : p.front.box ?? p.front.target;
        mid(el.getBoundingClientRect());
        app.step(1 / 60);
        app.draw(true);
        const r = el.getBoundingClientRect();
        return app.back.project(r.left + r.width / 2, r.top + scrollY + r.height / 2);
      }, [kind, sel]); // prettier-ignore
      await page.mouse.click(...at);
      await step(page, 0.15);
    };
    const back = [
      ['toggle', null, () => page.getByRole('switch').getAttribute('aria-checked').then(v => v === 'false')],
      ['check', '.tick', () => page.getByRole('checkbox').isChecked().then(v => !v)],
      ['select', null, () => page.locator('#role').inputValue().then(v => v === '고객 응대')],
      ['slider', null, () => page.locator('#level').inputValue().then(v => Math.abs(v - 50) < 3)],
      ['sync', '.picks button', () => $('.picks button').getAttribute('aria-pressed').then(v => v === 'true')],
      ['progress', '.progress .soft', async () => (await state()).progress !== 'rest'],
      ['save', null, () => page.evaluate(() => document.activeElement.id === 'memo')],
      ['review', null, () => step(page, 1.5).then(() => text('.who')).then(v => v.startsWith('박손님'))],
      ['chat', '#ask', () => page.evaluate(() => document.activeElement.id === 'ask')],
      ['notice', '.cookie .soft', async () => (await state()).notice === 'feast'],
      ['score', null, async () => (await state()).score !== 'rest'],
      ['orb', null, async () => (await state()).orb === 'knocked'],
      ['theme', null, () => page.locator('.icon').getAttribute('aria-pressed').then(v => v === 'true')],
      ['sound', null, () => text('#mute').then(v => v === '소리 꺼짐')],
    ]; // prettier-ignore
    const deaf = [];
    for (const [kind, sel, done] of back) {
      await go(kind, sel);
      if (!(await done())) deaf.push(kind);
    }
    ok(`뒷면에서도 부품 ${back.length}가지를 쓸 수 있다`, !deaf.length, deaf.join());
  });

  await visit('창 너비 바꾸기', { viewport: { width: 1280, height: 800 } }, async page => {
    await page.locator('#write').fill('무인');
    await step(page, 1);
    await page.setViewportSize({ width: 800, height: 800 });
    await page.waitForTimeout(400);
    await step(page, 1);
    const [text, off] = await page.evaluate(() => {
      const { rect } = app.parts.find(p => p.spec.kind === 'input'),
        r = document.querySelector('.part.input .box').getBoundingClientRect();
      return [[...document.querySelectorAll('.ink i')].map(i => i.style.opacity + i.textContent).join(), Math.abs(rect.left - r.left)];
    });
    ok('친 글자가 남는다', text === '1무,1인', text);
    ok('일꾼의 자리도 다시 잡는다', off < 1, `${off}px`);
  });

  await visit('큰 창', { viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 2 }, async page => {
    const dots = await page.evaluate(() => document.getElementById('view').width * document.getElementById('view').height);
    ok('5K 화면에서도 4K보다 적게 그린다', dots > 3e6 && dots < 8.3e6, `${(dots / 1e6).toFixed(1)}백만 점`);
    const left = await page.evaluate(() => {
      for (let i = 0; i < 400; i++) if (app.back.warm()) return i;
      return -1;
    });
    ok('층을 미리 모두 그려 둔다', left > 20, `${left}번`);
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
        scrollTo({ top: r.top + r.height / 2 - 420, behavior: 'instant' });
        app.step(0);
        const a = app.back.project(r.left, r.top + r.height), b = app.back.project(r.left, r.top), c = app.back.project(r.left + r.width, r.top);
        return Math.hypot(a[0] - b[0], a[1] - b[1]) > 44 && c[0] > -30 && b[0] < 420 && a[1] < 844;
      }),
    ); // prettier-ignore
    ok('뒷면의 부품이 화면 안에 있고 일꾼의 키가 44px를 넘는다', seen);
  });

  await visit('딴짓과 사원증', { viewport: { width: 1440, height: 900 } }, async page => {
    await page.mouse.move(700, 300);
    await step(page, 20);
    await page.mouse.move(1400, 860, { steps: 6 });
    await page.locator('#corner').click();
    const lazy = await page.evaluate(() =>
      app.parts.filter(p => p.rect && p.rect.top < innerHeight && app.day.lazy(p)).map(p => p.spec.kind),
    );
    await step(page, 1.7);
    const caught = await page.evaluate(() => app.parts.filter(p => p.act.scene?.first && p.act.scene.t < 1.25).length);
    ok('20초 동안 조작하지 않고 뒤집으면 딴짓하던 일꾼이 보인다', lazy.length >= 3 && caught > 30, lazy.join());
    const cards = page.locator('#cards');
    ok('아직 아무도 만나지 않았다', (await cards.textContent()).endsWith('0/24'));
    await step(page, 8);
    const at = await page.evaluate(() => {
      const r = app.parts.find(p => p.spec.kind === 'button').rect;
      return app.back.project(r.left + r.width / 2, r.top + r.height / 2);
    });
    await page.mouse.move(...at, { steps: 3 });
    await step(page, 0.6);
    ok('뒷면에서 곁에 머물면 만난다', await page.evaluate(() => app.roster.has('button')));
    const met = await cards.textContent();
    await cards.click();
    await page.waitForSelector('#album[open] li canvas');
    const card = await page.evaluate(() => {
        const c = document.querySelector('#album canvas'),
          { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height),
          colors = new Set();
        for (let i = 0; i < data.length; i += 400) colors.add(data.slice(i, i + 3).join());
        return { colors: colors.size, blank: document.querySelectorAll('#album .blank').length, said: document.querySelector('#album .unseen').textContent };
      }); // prettier-ignore
    ok(
      '만난 일꾼만 카드가 있고 증명사진이 찍혀 있다',
      card.colors > 30 && card.blank === 24 - parseInt(met.split(' ')[1]),
      JSON.stringify(card),
    );
    await page.keyboard.press('Escape');
    ok('Esc는 사원증만 닫는다', !(await page.locator('#album').evaluate(d => d.open)) && (await page.evaluate(() => app.flip.goal)) === 1);
    await page.reload();
    await page.waitForSelector('html.ready');
    ok('다시 와도 사원증이 남아 있다', (await cards.textContent()) === met, met);
  });

  await visit(
    '결말',
    { viewport: { width: 1440, height: 900 } },
    async page => {
      await step(page, 3);
      ok('다 만나면 앞면으로 그림이 밀려 나온다', await page.locator('#gift').isVisible());
      await page.waitForTimeout(2400);
      await page.getByRole('button', { name: '불 끄기' }).click();
      await step(page, 4.5);
      ok('불을 끄면 뒤집혀 모두 퇴근한다', await page.evaluate(() => app.flip.k === 1 && app.parts.every(p => p.act.scene?.home)));
      await step(page, 6);
      ok('앞면은 영업 종료가 된다', (await page.locator('.shut').isVisible()) && (await turned(page)) === 0);
      ok('닫힌 동안 앞면의 단추는 숨는다', !(await page.locator('.hero button').first().isVisible()));
      await page.locator('#corner').click();
      await step(page, 1.6);
      ok('닫혀도 뒷면은 볼 수 있다', (await turned(page)) === 1);
      const home = await page.evaluate(() => {
        let n = 0;
        for (const p of app.parts) p.back.group.traverse(m => m.userData.band && m.visible && n++);
        return n;
      });
      ok('뒷면에는 아무도 없다', home === 0, `${home}명`);
      await page.locator('#corner').click();
      await step(page, 1.6);
      await page.getByRole('button', { name: '다시 켜기' }).click();
      await step(page, 4);
      ok(
        '다시 켜면 앞면이 돌아온다',
        (await page.locator('.hero button').first().isVisible()) && !(await page.locator('.shut').isVisible()),
      );
      ok('미리 보기는 기록을 남기지 않는다', (await page.evaluate(() => localStorage.length)) === 0);
    },
    null,
    '&ending',
  );

  await visit(
    '저장이 막힌 브라우저, 밤',
    { viewport: { width: 1280, height: 800 } },
    async page => {
      await page.locator('#corner').click();
      await step(page, 4);
      ok('저장할 수 없어도 뒤집힌다', (await turned(page)) === 1);
      ok('밤에는 라디오를 듣는 일꾼이 있다', await page.evaluate(() => app.parts.some(p => p.act.workers[0].body.toy === 'radio')));
    },
    page => page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('막힘'); } })), // prettier-ignore
    '&at=23:00',
  );

  await visit(
    'WebGL 없음',
    { viewport: { width: 1280, height: 800 } },
    async page => {
      await page.getByRole('button', { name: LABEL }).click();
      ok('뒷면 없이도 단추가 작동한다', (await page.locator('.hero .done').textContent()).startsWith('자동으로'));
      await page.locator('#write').fill('무인');
      ok('뒷면 없이도 친 글자가 보인다', (await page.locator('.inked').count()) === 0);
      await page.locator('.icon').click();
      ok('뒷면 없이도 어두워진다', await page.evaluate(() => document.documentElement.classList.contains('dark')));
      await page.getByRole('switch').click();
      ok('뒷면 없이도 요금이 바뀐다', (await page.locator('.amount strong').nth(1).textContent()) === '15,200원');
      await page.getByRole('checkbox').check();
      ok('뒷면 없이도 체크 표시가 보인다', !!(await page.locator('.tick polyline').getAttribute('points')));
      await page.getByRole('button', { name: '최적화 시작' }).click();
      ok('뒷면 없이도 최적화가 끝난다', (await page.locator('.progress .note').textContent()).includes('마쳤습니다'));
      await page.locator('#ask').fill('안녕');
      await page.locator('#ask').press('Enter');
      ok('뒷면 없이도 답이 온다', (await page.locator('.log .bot').count()) === 2);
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
