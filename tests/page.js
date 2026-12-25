// 화면 검사. 낮은 순위로, 브라우저 하나에서 한 번에 한 쪽만 연다: npm run test:page
import { readFile } from 'node:fs/promises';
import { getPriority, setPriority } from 'node:os';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, SOFT } from './browser.js';
import { KINDS } from '../src/scene/sounds.js';

// BUILT=1이면 올릴 파일(dist/)을 Cloudflare Pages처럼 내보내 검사한다: npm run test:built
const BUILT = !!process.env.BUILT,
  ROOT = fileURLToPath(new URL(BUILT ? '../dist/' : '..', import.meta.url)),
  TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const server = createServer(async (request, response) => {
  let path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
  // Pages는 .html을 떼어 다시 보낸다. 물음표 뒤가 남는지는 적혀 있지 않으므로 가장 나쁜 경우로 버린다
  if (BUILT && path.endsWith('.html')) return response.writeHead(308, { location: path.replace(/(index)?\.html$/, '') }).end();
  if (BUILT && path === '/404') path = '/404.html';
  const file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path);
  try {
    if (!file.startsWith(ROOT)) throw 0;
    const data = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(data);
  } catch {
    // 실제 서버처럼, 없는 주소에는 404.html을 준다
    const page = !extname(file) && (await readFile(join(ROOT, '404.html')));
    response.writeHead(404, page ? { 'content-type': TYPES['.html'] } : {}).end(page || '');
  }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const site = `http://127.0.0.1:${server.address().port}/`;
if (getPriority() < 15) setPriority(15); // 다른 일에 지장이 없게 뒤로 물러난다. 브라우저도 이 순위를 물려받는다
const browser = await launch();

let failed = 0;
const ok = (name, value, note = '') => {
  if (!value) failed++;
  console.log(value ? '통과' : '실패', name, note);
};
const only = process.argv[2]; // 일부만: node tests/page.js 운영
async function visit(name, options, test, { query = '?still', before } = {}) {
  if (only && !name.includes(only)) return;
  const context = await browser.newContext(options),
    page = await context.newPage(),
    outside = [];
  page.setDefaultTimeout(SOFT ? 120000 : 15000);
  page.on('request', r => !r.url().startsWith(site) && !/^(data|blob):/.test(r.url()) && outside.push(r.url()));
  page.on('pageerror', e => ok(`${name}: 오류 ${e.message}`, false));
  page.on(
    'console',
    m =>
      m.type() === 'error' &&
      !(name.startsWith('없는 주소') && /status of 404/.test(m.text()) && !extname(new URL(m.location().url).pathname)) &&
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
    const page = app.page(),
      hero = page.actor.hero ?? page.actor,
      { body, state, depth, presses } = hero,
      { set } = page;
    return {
      state,
      depth,
      presses,
      head: set.project(body.x, 1, body.z),
      foot: set.project(body.x, 0, body.z),
      button: set.project(body.x + 0.6, 1.3, 0.3),
      calls: app.stage.renderer.info.render.calls,
      k: app.flip.k,
    };
  }, seconds);

try {
  for (const [name, viewport, least] of [
    ['가로 1440', { width: 1440, height: 900 }, 60],
    ['세로 390', { width: 390, height: 844 }, 40],
  ])
    await visit(name, { viewport }, async page => {
      const start = page.getByRole('button', { name: '지금 시작하기' }),
        inside = await page.evaluate(() => ['h1', '.opening .lead', '#start', '.state', '#corner', '#scenes'].filter(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1; })); // prettier-ignore
      ok(`${name}: 앞면의 글과 단추가 화면 안에 있다`, !inside.length, inside.join());
      const sizes = await page.evaluate(() => new Set([...document.querySelectorAll('.opening h1, .opening .lead, #start, .opening .said, .state span, #jobs, #corner .label')].map(e => getComputedStyle(e).fontSize).filter(s => parseFloat(s))).size); // prettier-ignore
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
        await page.locator('.opening .said').evaluate(e => getComputedStyle(e).visibility === 'hidden'),
      );
      const tall = now.foot[1] - now.head[1];
      ok(`${name}: 뒤집으면 주인공이 알아볼 크기로 보인다`, now.k === 1 && tall >= least, `${tall.toFixed(0)}px`);
      ok(`${name}: 주인공이 화면 안에 있다`, now.head[0] > 0 && now.head[0] < viewport.width && now.foot[1] < viewport.height);
      ok(`${name}: 한 장에 그리는 명령이 250번 이하다`, now.calls <= 250, now.calls);
      // 뒷면에서도 비치는 단추를 누를 수 있다
      await page.mouse.move(...now.button);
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

  // 첫 화면의 큰 글자. 앞면의 획마다 뒤에 있는 물건의 네 변과 견준다. 가만히 있을 때와 눌려서 흔들리는 도중 모두 본다
  for (const [name, viewport] of [
    ['획 1440', { width: 1440, height: 900 }],
    ['획 390', { width: 390, height: 844 }],
    ['획 844', { width: 844, height: 390 }],
  ])
    await visit(name, { viewport }, async page => {
      const got = await page.evaluate(async () => {
        const { lay } = await import('/src/sheet.js'),
          root = document.documentElement,
          section = document.querySelector('.opening'),
          out = [],
          now = app.page(),
          box = id => {
            // 뒤의 물건: 겉에 칠한 판을 둘러싼 네모의 네 귀퉁이를 종이에 대고 본다. 앞면의 네모도 귀퉁이로 잰다
            const group = now.set.room.getObjectByName(id),
              v = group.position.clone(),
              own = [9e9, 9e9, -9e9, -9e9],
              r = [9e9, 9e9, -9e9, -9e9],
              grow = (b, x, y) => ((b[0] = Math.min(b[0], x)), (b[1] = Math.min(b[1], y)), (b[2] = Math.max(b[2], x)), (b[3] = Math.max(b[3], y))); // prettier-ignore
            group.updateMatrix();
            group.traverse(m => {
              if (!m.isMesh || (id !== 'bar' && m.name !== 'ink')) return;
              const p = m.geometry.attributes.position;
              for (let i = 0; i < p.count; i++) grow(own, p.getX(i), p.getY(i));
            });
            for (const x of [own[0], own[2]])
              for (const y of [own[1], own[3]]) {
                v.set(x, y, 0).applyMatrix4(group.matrix);
                const [a, b] = now.set.project(v.x, v.y, 0);
                grow(r, innerWidth - a, b);
              }
            return r;
          },
          measure = when => {
            root.classList.add('jump');
            now.set.show();
            now.set.look(lay(1, { yaw: 0, pitch: 0, scale: 1, width: innerWidth }), 0, { x: 0, y: 0 });
            now.set.pose(now.actor, 0);
            for (const e of section.querySelectorAll('[data-stroke]')) {
              const q = e.getBoundingClientRect(),
                b = box(e.dataset.stroke);
              out.push([when, e.dataset.stroke, Math.max(...[q.left, q.top, q.right, q.bottom].map((v, i) => Math.abs(v - b[i])))]);
            }
          };
        measure('평소');
        // 넘어가는 도중에도 같은 종이 위에 있다. 이때는 앞면도 같이 돌므로 좌우를 바꾸지 않고 견준다
        root.classList.remove('jump');
        app.flip.goal = 1;
        while (app.sheet().pose.turn < 55) app.step(1 / 60);
        app.draw(true);
        for (const e of section.querySelectorAll('[data-stroke]')) {
          const q = e.getBoundingClientRect(),
            [r, t, l, b] = box(e.dataset.stroke).map((v, i) => (i % 2 ? v : innerWidth - v));
          out.push(['뒤집는 도중', e.dataset.stroke, Math.max(Math.abs(q.left - l), Math.abs(q.top - t), Math.abs(q.right - r), Math.abs(q.bottom - b))]); // prettier-ignore
        }
        app.flip.k = app.flip.goal = 0;
        app.step(1 / 60);
        app.draw(true);
        now.actor.on('press');
        for (let i = 0; i < 8; i++) app.step(1 / 60);
        const { tilt } = now.actor.sway.strokes.mieum;
        now.actor.on('release');
        app.draw(true);
        measure('눌린 순간');
        return { out, tilt };
      });
      for (const when of ['평소', '뒤집는 도중', '눌린 순간']) {
        const list = got.out.filter(o => o[0] === when),
          worst = list.reduce((a, b) => (b[2] > a[2] ? b : a));
        ok(`${name}: ${when}, 앞뒤의 획 여섯이 겹친다`, list.length === 6 && worst[2] <= 3, `${worst[1]} ${worst[2].toFixed(1)}px`);
      }
      ok(`${name}: 누르면 앞면의 글자도 기운다`, Math.abs(got.tilt) > 0.004, got.tilt.toFixed(3));
      // 글과 획, 글과 글이 서로 겹치지 않는다
      const hit = await page.evaluate(() => {
        for (let i = 0; i < 1500; i++) app.step(1 / 60);
        app.draw(true);
        document.querySelector('#start').click(); // 안내 문구도 함께 본다
        const ink = q => {
            const range = document.createRange();
            range.selectNodeContents(document.querySelector(q));
            return [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1).map(r => ({ q, left: r.left, right: r.right, top: r.top + r.height * 0.12, bottom: r.bottom - r.height * 0.12 })); // prettier-ignore
          },
          texts = ['h1', '.opening .lead', '.opening .said', '.state', '#corner .label'].flatMap(ink),
          // 획에서 속이 찬 곳만: 테두리는 네 변, 꺾인 것은 두 토막으로 나눈다
          solid = [...document.querySelectorAll('.opening [data-stroke]')].flatMap(e => {
            const { left, right, top, bottom } = e.getBoundingClientRect(),
              c = getComputedStyle(e),
              u = (right - left) / +c.getPropertyValue('--w'),
              [t, s] = [c.getPropertyValue('--t') * u, c.getPropertyValue('--s') * u],
              q = e.dataset.stroke;
            if (q === 'mieum') return [{ q, left, right, top, bottom: top + t }, { q, left, right, top: bottom - t, bottom }, { q, left, right: left + s, top, bottom }, { q, left: right - s, right, top, bottom }]; // prettier-ignore
            if (q === 'nieun')
              return [
                { q, left, right, top: bottom - t, bottom },
                { q, left, right: left + s, top, bottom },
              ];
            return [{ q, left, right, top, bottom }];
          }),
          cross = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5,
          bad = new Set();
        for (const a of texts) for (const b of [...solid, ...texts]) if (a.q !== b.q && cross(a, b)) bad.add(`${a.q}/${b.q}`);
        for (const [i, a] of solid.entries()) for (const b of solid.slice(i + 1)) if (a.q !== b.q && cross(a, b)) bad.add(`${a.q}/${b.q}`);
        for (const b of [...solid, ...texts])
          if (b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight) bad.add(`${b.q} 잘림`);
        return [...bad];
      });
      ok(`${name}: 획과 글이 겹치거나 잘리지 않는다`, !hit.length, hit.join());
    });

  // 둘째 화면의 숫자판과 막대. 졸 때, 거꾸로 돌 때, 넘기다 걸렸을 때, 막대를 끌 때 앞뒤가 같은 자세인가
  for (const [name, viewport] of [
    ['1204 1440', { width: 1440, height: 900 }],
    ['1204 390', { width: 390, height: 844 }],
    ['1204 844', { width: 844, height: 390 }],
  ])
    await visit(name, { viewport }, async page => {
      const got = await page.evaluate(async () => {
        const { lay } = await import('/src/sheet.js'),
          now = app.page(),
          { set, def } = now,
          crew = () => now.actor,
          out = [],
          bad = new Set(),
          until = f => { for (let i = 0; i < 1800 && !f(); i++) app.step(1 / 60); return f(); }, // prettier-ignore
          { d0 } = def.strokes,
          axis = d0.y + d0.h / 2;
        // 뒤의 장 하나가 선 각도. 위가 0, 앞으로 넘어갈수록 커진다
        const back = id => {
          const p = set.room.getObjectByName('flaps').geometry.attributes.position,
            mid = [2, 3, 6, 7].map(c => id * 24 + c);
          let [y, z] = [0, 0];
          for (const i of mid) ((y += p.getY(i) / 4), (z += p.getZ(i) / 4));
          return ((Math.atan2(0.1 - z, y - axis) * 180) / Math.PI + 360) % 360;
        };
        const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
        const look = (when, reached) => {
          app.draw(true);
          set.pose(crew(), 0); // 앞면만 보일 때는 뒤를 그리지 않는다
          let far = 0,
            wrong = '';
          [...document.querySelectorAll('.product .card')].reverse().forEach((e, place) => {
            const [, down, front] = e.children,
              n = +down.textContent,
              turn = front.style.visibility === 'hidden' ? 0 : -parseFloat(front.style.transform.slice(8));
            // 보이는 숫자의 장은 앞에서 넘어가는 만큼, 그 앞 숫자의 장은 맨 아래에 있다
            far = Math.max(far, apart(back(place * 10 + n), turn), front.style.visibility === 'hidden' ? apart(back(place * 10 + ((n + 9) % 10)), 180) : 0); // prettier-ignore
            if (turn && +front.textContent !== n) wrong += n;
          });
          const main = document.querySelector('#front'),
            was = main.style.transform;
          document.documentElement.classList.add('jump');
          main.style.transform = 'none';
          set.show();
          set.look(lay(1, { yaw: 0, pitch: 0, scale: 1, width: innerWidth }), 0, { x: 0, y: 0 });
          const top = document.querySelector('#today').getBoundingClientRect().top,
            y = set.project(def.place.TODAY.x, set.room.getObjectByName('today').position.y, 0)[1];
          const list = [...document.querySelectorAll('.product :is(h2, .lead, .note, .said, [data-stroke])')].map(e => {
            const g = document.createRange();
            g.selectNodeContents(e);
            const { left, right, top, bottom } = (e.dataset.stroke ? e : g).getBoundingClientRect();
            return { q: e.dataset.stroke ?? e.className ?? 'h2', left, right, top, bottom };
          });
          list.forEach((a, i) => {
            if (a.right > a.left && (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight)) bad.add(`${when} ${a.q} 잘림`);
            for (const b of list.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.add(`${when} ${a.q}/${b.q}`); // prettier-ignore
          });
          main.style.transform = was;
          document.documentElement.classList.remove('jump');
          out.push([when, reached, far, wrong, Math.abs(top - y)]);
        };
        look('처음', true);
        look('졸 때', until(() => crew().sag > 0.09));
        document.querySelector('#order').click();
        look('거꾸로 돌 때', until(() => crew().count < 1203.6));
        look('넘기다 걸렸을 때', until(() => crew().snag > 0.2 && crew().snag < 0.5));
        look('다 세었을 때', until(() => crew().counted === 1 && crew().drawn === 1 && document.querySelector('.product .said.on')));
        for (const n of ['near', 'grab']) crew().on(n);
        crew().on('drag', 0.4);
        look('막대를 끌어내렸을 때', until(() => crew().bar < 0.45));
        crew().on('drag', 9);
        look('막대를 끝까지 올렸을 때', until(() => crew().bar > 2.4));
        return { out, bad: [...bad] };
      });
      for (const [when, reached, far, wrong, gap] of got.out)
        ok(`${name}: ${when}, 앞뒤의 숫자판과 막대가 같은 자세다`, reached && far < 0.6 && !wrong && gap <= 3, `${far.toFixed(2)}도 ${gap.toFixed(1)}px ${wrong}`); // prettier-ignore
      ok(`${name}: 획과 글이 겹치거나 잘리지 않는다`, !got.bad.length, got.bad.join());
    }, { query: '?still#2' }); // prettier-ignore

  // 셋째 화면의 글자판, ㅇ, 체크 표시. 처질 때, 다 적었을 때, 끌 때, 들고 있을 때 앞뒤가 같은 자세인가
  for (const [name, viewport] of [
    ['친 말 1440', { width: 1440, height: 900 }],
    ['친 말 390', { width: 390, height: 844 }],
    ['친 말 844', { width: 844, height: 390 }],
  ])
    await visit(name, { viewport }, async page => {
      const got = await page.evaluate(async () => {
        const { lay } = await import('/src/sheet.js'),
          now = app.page(),
          gang = () => now.actor,
          text = document.querySelector('#text'),
          out = [],
          bad = new Set(),
          sizes = new Set(),
          main = document.querySelector('#front'),
          until = (f, most = 30) => { for (let i = 0; i < most * 60 && !f(); i++) app.step(1 / 60); return !!f(); }, // prettier-ignore
          put = v => ((text.value = v), text.dispatchEvent(new Event('input'))),
          box = e => {
            const g = document.createRange();
            g.selectNodeContents(e);
            const { left, right, top, bottom } = (e.dataset.stroke ? e : g).getBoundingClientRect(),
              thin = e.dataset.stroke ? 0 : (bottom - top) * 0.12;
            return { q: e.dataset.stroke ?? (e.className || e.textContent), left, right, top: top + thin, bottom: bottom - thin };
          };
        const look = (when, reached) => {
          now.paint();
          const was = main.style.transform;
          document.documentElement.classList.add('jump');
          main.style.transform = 'none';
          now.set.show();
          now.set.look(lay(1, { yaw: 0, pitch: 0, scale: 1, width: innerWidth }), 0, { x: 0, y: 0 });
          now.set.pose(gang(), 0);
          const { CELLS, CHECK, TRACK } = now.def.place,
            gap = (e, x, y) => {
              const r = e.getBoundingClientRect(),
                [a, b] = now.set.project(x, y, 0);
              return Math.hypot(r.left + r.width / 2 - innerWidth + a, r.top + r.height / 2 - b);
            },
            plates = [];
          now.set.room.traverse(m => m.name === 'plate' && m.visible && m.position.z < 0.2 && plates.push(m));
          let far = 0,
            turn = 0,
            wrong = '';
          document.querySelectorAll('.trial .slab').forEach((b, i) => {
            const m = plates.find(p => Math.abs(p.position.x - CELLS.first + i * CELLS.gap) < 0.4 && Math.abs(p.position.y - CELLS.y) < 0.2);
            if (!!m !== b.classList.contains('on')) wrong += i;
            if (!m) return;
            const css = new DOMMatrix(getComputedStyle(b.firstChild).transform);
            far = Math.max(far, gap(b.firstChild, m.position.x, m.position.y));
            // 뒤에서 왼쪽으로 돈 것은 앞에서 오른쪽으로 돈 것이다
            turn = Math.max(turn, (Math.abs(Math.atan2(css.b, css.a) - m.rotation.z) * 180) / Math.PI);
          });
          const cart = now.set.room.getObjectByName('ring').parent.position.x,
            tick = now.set.room.getObjectByName('tick').position,
            lift = document.querySelector('.human svg').getBoundingClientRect(),
            [a, b] = now.set.project(tick.x, tick.y, 0);
          far = Math.max(far, gap(document.querySelector('#level i'), cart, TRACK.y) - (0.07 * now.place.unit), Math.hypot(lift.left - innerWidth + a, lift.top - b)); // prettier-ignore
          if (!gang().checked && gang().plate <= CHECK.rest + 0.01) {
            const [seen, hole] = ['.human polyline', '.human i'].map(q => document.querySelector(q).getBoundingClientRect());
            if (seen.top < hole.bottom - 1) wrong += '체크';
          }
          // 글과 획이 겹치거나 잘리지 않는다. 처진 판만 제 칸을 벗어난다
          const list = [...document.querySelectorAll('.trial :is(h2, .lead, .said.on), .trial [data-stroke]')].map(box),
            ring = document.querySelector('#level i').getBoundingClientRect(),
            label = box(document.querySelector('#level > span'));
          list.push({ q: 'ring', left: ring.left, right: ring.right, top: ring.top, bottom: ring.bottom + now.place.unit * 0.08 });
          list.forEach((a, i) => {
            if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) bad.add(`${when} ${a.q} 잘림`);
            for (const b of list.slice(i + 1)) if (`${a.q}${b.q}` !== 'levelring' && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.add(`${when} ${a.q}/${b.q}`); // prettier-ignore
          });
          if (label.left < ring.right && ring.left < label.right) bad.add(`${when} 이름/ㅇ`);
          const [say, upper] = [document.querySelector('.human span'), document.querySelector('.human')].map(e => e.getBoundingClientRect());
          if (say.right > upper.right) bad.add(`${when} 로봇 글 잘림`);
          for (const e of document.querySelectorAll('.state, .trial :is(h2, .lead, .said, .amount, .slab i, .human span, #level > span), #corner .label')) sizes.add(getComputedStyle(e).fontSize); // prettier-ignore
          main.style.transform = was;
          document.documentElement.classList.remove('jump');
          out.push([when, reached, far, turn, wrong]);
        };
        look('처음', gang().sample);
        look('글자 하나가 처질 때', until(() => gang().cells.some((_, i) => gang().shown(i).sag > 0.06)));
        until(() => gang().hero.state === 'fix');
        look('바로잡은 뒤', until(() => gang().cells.every((_, i) => !gang().shown(i).tilt)));
        put('안녕하세요');
        look('뽑고 끼우는 도중', until(() => gang().cells.some(c => c.tile?.ch === '안' || c.tile?.ch === '녕')));
        look('다 적었을 때', until(() => document.querySelector('.trial .said.on')));
        const seen = [...document.querySelectorAll('.trial .slab')].map(b => b.textContent).join('');
        for (const n of ['near', 'grab']) gang().on(n);
        for (const v of [100, 50, 0]) (gang().on('drag', v), look(`${v}%`, until(() => Math.abs(gang().value - v) < 1, 4)));
        gang().on('drop');
        document.querySelector('#human').click();
        look('체크를 들었을 때', until(() => gang().plate > now.def.place.CHECK.y - 0.06));
        look('오래 들어 처졌을 때', until(() => gang().plate < now.def.place.CHECK.y - 0.2, 40));
        document.querySelector('#human').click();
        look('내렸을 때', until(() => gang().plate < now.def.place.CHECK.rest + 0.01));
        return { out, bad: [...bad], seen, sizes: [...sizes] };
      });
      for (const [when, reached, far, turn, wrong] of got.out)
        ok(`${name}: ${when}, 앞뒤의 글자판과 ㅇ, 체크가 같은 자세다`, reached && far <= 3 && turn < 0.5 && !wrong, `${far.toFixed(1)}px ${turn.toFixed(2)}도 ${wrong}`); // prettier-ignore
      ok(`${name}: 획과 글이 겹치거나 잘리지 않는다`, !got.bad.length, got.bad.join());
      ok(`${name}: 친 말이 그대로 선다`, got.seen === '안녕하세요', got.seen);
      ok(`${name}: 글자 크기가 여섯 단계를 넘지 않는다`, got.sizes.length <= 6, got.sizes.join());
      // 화면을 돌려도 앞뒤가 맞고, 적은 말이 남는다
      if (name !== '친 말 390') return;
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForFunction(() => app.page().def.kind === 'wide' && app.page().set?.ready, null, { timeout: 60000 });
      const after = await page.evaluate(async () => {
        const { lay } = await import('/src/sheet.js'),
          now = app.page();
        for (let i = 0; i < 1200; i++) app.step(1 / 60);
        now.set.show();
        now.set.look(lay(1, { yaw: 0, pitch: 0, scale: 1, width: innerWidth }), 0, { x: 0, y: 0 });
        const r = document.querySelector('.human').getBoundingClientRect(),
          { x, y, h } = now.def.strokes.human,
          [a, b] = now.set.project(-x, y + h / 2, 0);
        return [Math.hypot(innerWidth - a - r.left - r.width / 2, b - r.top - r.height / 2), [...document.querySelectorAll('.trial .slab.set')].map(e => e.textContent).join('')]; // prettier-ignore
      });
      ok('친 말: 휴대폰을 돌려도 앞뒤가 겹치고 적은 말이 남는다', after[0] <= 3 && after[1] === '안녕하세요', after.join());
    }, { query: '?still#3' }); // prettier-ignore

  // 넷째 화면의 0, 요금판, 스위치. 기울 때, 들 때, 파업할 때 앞뒤가 같은 자세인가
  for (const [name, viewport] of [
    ['0 1440', { width: 1440, height: 900 }],
    ['0 390', { width: 390, height: 844 }],
    ['0 844', { width: 844, height: 390 }],
  ])
    await visit(name, { viewport }, async page => {
      const got = await page.evaluate(async () => {
        const { lay } = await import('/src/sheet.js'),
          now = app.page(),
          gang = () => now.actor,
          out = [],
          bad = new Set(),
          sizes = new Set(),
          tilts = [],
          main = document.querySelector('#front'),
          $ = q => document.querySelector(q),
          until = (f, most = 40) => { for (let i = 0; i < most * 60 && !f(); i++) app.step(1 / 60); return !!f(); }, // prettier-ignore
          part = n => now.set.room.getObjectByName(n);
        const look = (when, reached) => {
          now.paint();
          const was = main.style.transform;
          document.documentElement.classList.add('jump');
          main.style.transform = 'none';
          now.set.show();
          now.set.look(lay(1, { yaw: 0, pitch: 0, scale: 1, width: innerWidth }), 0, { x: 0, y: 0 });
          now.set.pose(gang(), 0);
          const zero = part('zero'),
            r = $('.zero').getBoundingClientRect(),
            [a, b] = now.set.project(zero.position.x, zero.position.y, 0),
            css = new DOMMatrix(getComputedStyle($('.zero')).transform),
            turn = (Math.abs(Math.atan2(css.b, css.a) - zero.rotation.z) * 180) / Math.PI,
            boards = [];
          tilts.push(zero.rotation.z);
          now.set.room.traverse(m => m.name === 'board' && boards.push(m.position.y));
          // 앞면의 값은 뒤의 판이 오른 만큼 올라가 있다
          const { PLANS, BOARD } = now.def.place,
            rise = Math.max(...boards.map((y, i) => Math.abs((y - PLANS[i].up - BOARD.low) / BOARD.row + new DOMMatrix(getComputedStyle(document.querySelectorAll('.cost i')[i]).transform).f / document.querySelectorAll('.cost')[i].offsetHeight))), // prettier-ignore
            far = Math.hypot(r.left + r.width / 2 - innerWidth + a, r.top + r.height / 2 - b);
          // 기운 0은 네모가 아니라 알약이다. 가장 오른쪽인 점은 bounding rect보다 안쪽에 있다
          const { w, h } = now.def.strokes.zero,
            u = now.place.unit,
            [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2],
            sx = Math.abs(Math.sin(zero.rotation.z)) * ((h - w) / 2) * u + (w / 2) * u,
            sy = Math.cos(zero.rotation.z) * ((h - w) / 2) * u + (w / 2) * u,
            list = [...document.querySelectorAll('.price :is(h2, .lead, .said.on), .price [data-stroke]')].map(e => {
              if (e.classList.contains('zero')) return { q: 'zero', left: cx - sx, right: cx + sx, top: cy - sy, bottom: cy + sy };
              const g = document.createRange();
              g.selectNodeContents(e);
              const { left, right, top, bottom } = (e.dataset.stroke ? e : g).getBoundingClientRect(),
                thin = e.dataset.stroke ? 0 : (bottom - top) * 0.08;
              return { q: e.dataset.stroke ?? e.className ?? e.textContent, left, right, top: top + thin, bottom: bottom - thin };
            });
          list.forEach((a, i) => {
            if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) bad.add(`${when} ${a.q} 잘림`);
            for (const b of list.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.add(`${when} ${a.q}/${b.q}`); // prettier-ignore
          });
          // 0의 구멍 안에 글이 들어 있다
          for (const e of document.querySelectorAll('.zero span, .zero b')) if (e.offsetWidth > $('.zero').clientWidth) bad.add(`${when} 구멍/${e.textContent}`);
          for (const e of document.querySelectorAll('.state, .price :is(h2, .lead, .said, .zero span, .zero b, #term span, .tag, .spec, .cost b), #corner .label')) sizes.add(getComputedStyle(e).fontSize); // prettier-ignore
          main.style.transform = was;
          document.documentElement.classList.remove('jump');
          out.push([when, reached, far, turn, rise]);
        };
        look('처음', true);
        $('#more').click();
        look('한 사람만큼 기울 때', until(() => gang().count > 0.9));
        look('되밀 때', until(() => gang().hero.state === 'haul' && gang().count < 0.6));
        until(() => gang().hero.state === 'hold');
        $('#term').click();
        look('요금판을 드는 도중', until(() => gang().lifters.some(w => w.h > 0.4)));
        look('다 들었을 때', until(() => gang().lifters.every(w => w.h > 0.97)));
        gang().flipped();
        look('파업할 때', until(() => gang().all.every(w => w.state === 'march')));
        look('혼자 세울 때', until(() => gang().hero.state === 'haul' && gang().count < 2.5));
        look('다 세웠을 때', until(() => gang().mode === 'work' && gang().hero.state === 'hold'));
        return { out, bad: [...bad], sizes: [...sizes], tilts };
      });
      for (const [when, reached, far, turn, rise] of got.out)
        ok(`${name}: ${when}, 앞뒤의 0과 요금판이 같은 자세다`, reached && far <= 3 && turn < 0.1 && rise < 0.02, `${far.toFixed(1)}px ${turn.toFixed(2)}도 ${rise.toFixed(3)}`); // prettier-ignore
      ok(`${name}: 가만히 있어도 0이 조금 기울어 있고, 파업하면 크게 기운다`, got.tilts[0] > 0.02 && got.tilts[5] > 0.15 && got.tilts.at(-1) < 0.06, got.tilts.map(t => t.toFixed(2)).join()); // prettier-ignore
      ok(`${name}: 획과 글이 겹치거나 잘리지 않는다`, !got.bad.length, got.bad.join());
      ok(`${name}: 글자 크기가 여섯 단계를 넘지 않는다`, got.sizes.length <= 6, got.sizes.join());
      if (name !== '0 390') return;
      // 화면을 돌려도 앞뒤가 맞는다
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForFunction(() => app.page().def.kind === 'wide' && app.page().set?.ready, null, { timeout: 60000 });
      const gap = await page.evaluate(async () => {
        const { lay } = await import('/src/sheet.js'),
          now = app.page();
        now.set.show();
        now.set.look(lay(1, { yaw: 0, pitch: 0, scale: 1, width: innerWidth }), 0, { x: 0, y: 0 });
        now.set.pose(now.actor, 0);
        now.paint();
        const r = document.querySelector('.zero').getBoundingClientRect(),
          { x, y } = now.set.room.getObjectByName('zero').position,
          [a, b] = now.set.project(x, y, 0);
        return Math.hypot(innerWidth - a - r.left - r.width / 2, b - r.top - r.height / 2);
      });
      ok('0: 휴대폰을 돌려도 앞뒤가 겹친다', gap <= 3, `${gap.toFixed(1)}px`);
    }, { query: '?still#4' }); // prettier-ignore

  // 없는 주소의 "문". 가만히 있을 때, 두드릴 때, 누르고 있을 때, 열릴 때 앞뒤가 같은 자세인가
  for (const [name, viewport] of [
    ['없는 주소 문 1440', { width: 1440, height: 900 }],
    ['없는 주소 문 390', { width: 390, height: 844 }],
    ['없는 주소 문 844', { width: 844, height: 390 }],
  ])
    await visit(name, { viewport }, async page => {
      const gaps = () =>
        page.evaluate(async () => {
          const { lay } = await import('/src/sheet.js'),
            now = app.page(),
            { strokes } = now.def,
            $ = q => document.querySelector(q),
            main = $('#front'),
            out = [];
          const look = when => {
            now.paint();
            const was = main.style.transform;
            document.documentElement.classList.add('jump');
            main.style.transform = 'none';
            now.set.show();
            now.set.look(lay(1, { yaw: 0, pitch: 0, scale: 1, width: innerWidth }), 0, { x: 0, y: 0 });
            now.set.pose(now.actor, 0);
            const door = now.set.room.getObjectByName('door'),
              corner = now.set.room.getObjectByName('nieun'),
              r = $('[data-stroke=mieum]').getBoundingClientRect(),
              n = $('[data-stroke=nieun]').getBoundingClientRect(),
              { x, y } = corner.position,
              c = Math.cos(corner.rotation.z),
              s = Math.sin(corner.rotation.z),
              h = strokes.nieun.h / 2,
              [a, b] = now.set.project(0, door.position.y + strokes.mieum.h / 2, 0),
              [d, e] = now.set.project(x - h * s, y + h * c, 0);
            out.push([when, Math.hypot(innerWidth - a - r.left - r.width / 2, b - r.top - r.height / 2), Math.hypot(innerWidth - d - n.left - n.width / 2, e - n.top - n.height / 2), now.actor.sway.strokes.mieum.y, Math.abs(now.actor.sway.strokes.nieun.y)]); // prettier-ignore
            main.style.transform = was;
            document.documentElement.classList.remove('jump');
          };
          const until = f => { for (let i = 0; i < 1200 && !f(); i++) app.step(1 / 60); }, // prettier-ignore
            who = () => now.actor;
          look('처음');
          who().on('near');
          until(() => Math.abs(who().sway.strokes.nieun.y) > 0.012);
          look('두드릴 때');
          who().on('press');
          for (let i = 0; i < 20; i++) app.step(1 / 60);
          look('누르고 있을 때');
          who().on('release');
          return out;
        });
      const first = await gaps();
      for (const [when, door, corner, up, shake] of first)
        ok(`${name}: ${when}, 앞뒤의 ㅁ과 ㄴ이 겹친다`, door <= 3 && corner <= 3 && (when !== '두드릴 때' || shake > 0.012) && (when === '누르고 있을 때') === up > 0.05, `${door.toFixed(1)}px ${corner.toFixed(1)}px ${up.toFixed(3)} ${shake.toFixed(3)}`); // prettier-ignore
      const front = await page.evaluate(() => {
        const bad = [],
          text = e => {
            const g = document.createRange();
            g.selectNodeContents(e);
            const { left, right, top, bottom } = g.getBoundingClientRect(),
              thin = (bottom - top) * 0.08;
            return { q: e.className || e.tagName, left, right, top: top + thin, bottom: bottom - thin };
          },
          { t, s } = app.page().def.strokes.mieum,
          u = app.page().place.unit,
          m = document.querySelector('.lost .hold').getBoundingClientRect(),
          hole = { left: m.left + s * u, right: m.right - s * u, top: m.top + (t + 0.13) * u, bottom: m.bottom - (t + 0.13) * u },
          [h1, lead, label] = ['h1', '.lead', '#home span'].map(q => text(document.querySelector(q)));
        const inside = (a, b, n) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom || bad.push(n); // prettier-ignore
        inside(h1, hole, '제목이 구멍 밖');
        inside(label, { ...m.toJSON(), left: m.left, right: m.right, top: hole.bottom, bottom: m.bottom }, '단추 이름이 획 밖');
        for (const e of document.querySelectorAll('.lost .word i')) {
          const r = e.getBoundingClientRect(),
            corner = e.dataset.stroke === 'nieun',
            top = corner && lead.left > r.left + s * u ? r.bottom - app.page().def.strokes.nieun.t * u : r.top;
          if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) bad.push(`${e.dataset.stroke} 잘림`);
          if (lead.left < r.right && lead.right > r.left && lead.top < r.bottom && lead.bottom > top) bad.push(`설명/${e.dataset.stroke}`);
        }
        const c = document.elementFromPoint(hole.left + 5, hole.bottom - 5);
        if (!c.closest('#home')) bad.push('구멍이 눌리지 않는다');
        const sizes = new Set([...document.querySelectorAll('.state, .lost :is(h1, .lead), #home span, #corner .label')].map(e => getComputedStyle(e).fontSize)); // prettier-ignore
        return [bad, [...sizes]];
      });
      ok(`${name}: 글이 획과 겹치거나 잘리지 않고, 구멍까지 눌린다`, !front[0].length, front[0].join());
      ok(`${name}: 글자 크기가 여섯 단계를 넘지 않는다`, front[1].length <= 6, front[1].join());
      if (!name.endsWith('390')) return;
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForFunction(() => app.page().def.kind === 'wide' && app.page().set?.ready, null, { timeout: 60000 });
      const [[, door, corner]] = await gaps();
      ok(`${name}: 휴대폰을 돌려도 앞뒤가 겹친다`, door <= 3 && corner <= 3, `${door.toFixed(1)}px ${corner.toFixed(1)}px`);
    }, { query: '없는/길?still' }); // prettier-ignore

  // 마지막 화면의 큰 글자. 처졌을 때, 내려놓았을 때, 내려앉는 도중과 끝까지 앞뒤가 같은 자세인가
  for (const [name, viewport] of [
    ['끔 1440', { width: 1440, height: 900 }],
    ['끔 390', { width: 390, height: 844 }],
    ['끔 844', { width: 844, height: 390 }],
  ])
    await visit(name, { viewport }, async page => {
      const got = await page.evaluate(async () => {
        const { lay } = await import('/src/sheet.js'),
          now = app.page(),
          night = now.actor,
          strokes = [...document.querySelectorAll('.night [data-stroke]')],
          out = [];
        const corners = id => {
          const group = now.set.room.getObjectByName(id),
            v = group.position.clone(),
            own = [9e9, 9e9, -9e9, -9e9],
            r = [9e9, 9e9, -9e9, -9e9],
            grow = (b, x, y) => ((b[0] = Math.min(b[0], x)), (b[1] = Math.min(b[1], y)), (b[2] = Math.max(b[2], x)), (b[3] = Math.max(b[3], y))); // prettier-ignore
          group.updateMatrix();
          group.traverse(m => {
            if (!m.isMesh || (id !== 'bar' && m.name !== 'ink')) return;
            const p = m.geometry.attributes.position;
            for (let i = 0; i < p.count; i++) grow(own, p.getX(i), p.getY(i));
          });
          for (const x of [own[0], own[2]])
            for (const y of [own[1], own[3]]) {
              v.set(x, y, 0).applyMatrix4(group.matrix);
              const [a, b] = now.set.project(v.x, v.y, 0);
              grow(r, innerWidth - a, b);
            }
          return r;
        };
        const measure = when => {
          now.paint();
          now.set.show();
          now.set.look(lay(1, { yaw: 0, pitch: 0, scale: 1, width: innerWidth }), 0, { x: 0, y: 0 });
          now.set.pose(night, 0);
          const list = strokes.map(e => {
            const q = e.getBoundingClientRect(),
              b = corners(e.dataset.stroke);
            return [e.dataset.stroke, Math.max(...[q.left, q.top, q.right, q.bottom].map((v, i) => Math.abs(v - b[i])))];
          });
          const cut = strokes.filter(e => (r => r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)(e.getBoundingClientRect())); // prettier-ignore
          out.push([when, list.length, ...list.reduce((a, b) => (b[1] > a[1] ? b : a)), cut.length]);
        };
        const until = f => { for (let i = 0; i < 12000 && !f(); i++) night.step(1 / 120); }; // prettier-ignore
        document.documentElement.classList.add('jump');
        measure('평소');
        // 글과 획이 겹치지 않는다
        const ink = ['.night h2', '.night .lead', '.state', '#corner .label'].flatMap(q => {
            const range = document.createRange();
            range.selectNodeContents(document.querySelector(q));
            return [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1).map(r => ({ q, left: r.left, right: r.right, top: r.top + r.height * 0.12, bottom: r.bottom - r.height * 0.12 })); // prettier-ignore
          }),
          solid = strokes.flatMap(e => {
            const { left, right, top, bottom } = e.getBoundingClientRect(),
              c = getComputedStyle(e),
              u = (right - left) / +c.getPropertyValue('--w'),
              [t, s] = [c.getPropertyValue('--t') * u, c.getPropertyValue('--s') * u],
              q = e.dataset.stroke;
            if (q === 'mieum') return [{ q, left, right, top, bottom: top + t }, { q, left, right, top: bottom - t, bottom }, { q, left, right: left + s, top, bottom }, { q, left: right - s, right, top, bottom }]; // prettier-ignore
            if (q !== 'bar') return [{ q, left, right, top, bottom: top + t }, { q, left: right - s, right, top, bottom }]; // prettier-ignore
            return [{ q, left, right, top, bottom }];
          }),
          cross = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5,
          bad = new Set();
        for (const a of ink) {
          for (const b of [...solid, ...ink]) if (a.q !== b.q && cross(a, b)) bad.add(`${a.q}/${b.q}`);
          if (a.left < 0 || a.right > innerWidth || a.top < 0 || a.bottom > innerHeight) bad.add(`${a.q} 잘림`);
        }
        until(() => night.sway.strokes.bar.y < -0.13);
        measure('처졌을 때');
        night.on('press');
        until(() => night.low > 0.5);
        measure('내려놓는 도중');
        until(() => night.fall > 0.35);
        measure('내려앉는 도중');
        until(() => night.done);
        measure('내려앉은 뒤');
        return { out, bad: [...bad] };
      });
      for (const [when, count, id, far, cut] of got.out)
        ok(`${name}: ${when}, 앞뒤의 획 넷이 겹치고 화면 안에 있다`, count === 4 && far <= 3 && !cut, `${id} ${far.toFixed(1)}px ${cut}`);
      ok(`${name}: 획과 글이 겹치거나 잘리지 않는다`, !got.bad.length, got.bad.join());
    }, { query: '?still#5' }); // prettier-ignore

  // 앞면을 정면으로 뒤집었을 때 같은 자리에 비치는가. 앞면 부품의 한가운데와 뒤의 물건의 한가운데를 px로 견준다
  for (const [name, viewport, most] of [
    ['앞뒤 1440', { width: 1440, height: 900 }, 6],
    ['앞뒤 1280', { width: 1280, height: 720 }, 6],
    ['앞뒤 390', { width: 390, height: 844 }, 8],
  ])
    await visit(name, { viewport }, async page => {
      const gaps = await page.evaluate(async () => {
        const out = [],
          { lay } = await import('/src/sheet.js'),
          main = document.querySelector('#front'),
          root = document.documentElement;
        for (const i of [1, 2, 3]) {
          app.go(i);
          for (let k = 0; k < 90; k++) app.step(1 / 60);
          const now = app.page(),
            { set, def, actor } = now,
            u = now.place.unit;
          root.classList.add('jump');
          void main.offsetWidth;
          set.show();
          set.look(lay(1, { yaw: 0, pitch: 0, scale: 1, width: innerWidth }), 0, { x: 0, y: 0 });
          const mid = q => {
              const r = (typeof q === 'string' ? now.section.querySelector(q) : q).getBoundingClientRect();
              return [r.left + r.width / 2, r.top + r.height / 2];
            },
            pair = (what, q, x, y, z) => {
              const [a, b] = set.project(x, y, z),
                [c, d] = mid(q);
              out.push([what, Math.hypot(innerWidth - a - c, b - d)]);
            },
            all = q => [...now.section.querySelectorAll(q)];
          if (i === 1) {
            for (const [id, { x, y, h }] of Object.entries(def.strokes)) pair(id, `[data-stroke="${id}"]`, -x, y + (id === 'today' ? actor.bar : h) / 2, 0); // prettier-ignore
          }
          if (i === 2) {
            for (const [id, { x, y, h }] of Object.entries(def.strokes)) pair(id, `[data-stroke="${id}"]`, -x, y + h / 2, 0);
          }
          if (i === 3) {
            const { rollOf } = await import('/src/scene/price-letters.js'),
              r = rollOf(def.kind, actor.count);
            for (const [id, { x, y, h }] of Object.entries(def.strokes)) pair(id, `[data-stroke="${id}"]`, -x - (id === 'zero' ? r.x : 0), y + h / 2 + (id === 'zero' ? r.y : 0), 0); // prettier-ignore
          }
          root.classList.remove('jump');
        }
        return out;
      });
      for (const [what, gap] of gaps) ok(`${name}: ${what}, 앞뒤가 겹친다`, gap <= most, `${gap.toFixed(1)}px`);
    });

  // 뒤집어도 다가가지 않는다. 일하는 동안 그 화면 전체와 사람들이 모두 보인다
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [390, 844],
    [360, 640],
    [844, 390],
  ])
    for (const [query, buttons] of [
      ['?still', ['#start', '#order', '#human', '#more', '#off']],
      ['없는/길?still', ['']],
    ]) {
      const name = `${query === '?still' ? '' : '없는 주소 '}모두 ${width}×${height}`;
      await visit(name, { viewport: { width, height } }, async page => {
        await page.evaluate(() => (app.flip.goal = 1));
        for (const [i, button] of buttons.entries()) {
          const got = await page.evaluate(([i, button]) => {
            const go = s => { for (let t = 0; t < s; t += 1 / 30) app.step(1 / 30); }, // prettier-ignore
              out = {};
            if (i) app.go(i);
            go(i ? 4 : 7);
            const { set, actor, place } = app.page(),
              [a, b] = [set.project(0, 1), set.project(1, 1)],
              close = Math.abs(a[0] - b[0]) / place.unit;
            for (let n = 0; n < 220; n++) {
              if (n === 30 && button) document.querySelector(button).click();
              if (n === 60) document.querySelector(button || '#home').click(); // 거듭 눌러 바쁘게 한다
              go(0.1);
              set.pose(actor, 0);
              set.room.updateWorldMatrix(true, false);
              set.props.dolls.forEach((doll, k) => {
                if (!doll.group.visible || document.documentElement.classList.contains('coming')) return;
                const { x, y, z } = doll.hip,
                  head = set.project(x, y + 0.7, z),
                  foot = set.project(x, y - 0.3, z);
                if (head[0] < 0 || head[0] > innerWidth || head[1] < 0 || foot[1] > innerHeight) out[k] ??= `${k}번 ${(n / 10).toFixed(1)}초 ${head.map(Math.round)}`; // prettier-ignore
              });
            }
            // 종이의 네 귀퉁이. 가로로 넓은 방은 양쪽 벽까지
            const { kind, WIDE } = app.page().def,
              ends = kind === 'wide' ? [Math.max(WIDE[1], place.x / place.unit), Math.min(-WIDE[0], (place.x - innerWidth) / place.unit)] : [place.x / place.unit, (place.x - innerWidth) / place.unit], // prettier-ignore
              rows = [place.y / place.unit, (place.y - innerHeight) / place.unit],
              cut = ends.flatMap(x => rows.map(y => set.project(x, y))).filter(p => p[0] < 0 || p[0] > innerWidth || p[1] < 0 || p[1] > innerHeight).map(p => p.map(Math.round)); // prettier-ignore
            return { out: Object.values(out), cut, close, people: set.props.dolls.length, at: app.pages.indexOf(app.page()) };
          }, [i, button]); // prettier-ignore
          ok(`${name}: ${i + 1}번 화면의 ${got.people}명이 모두 보인다`, got.at === i && !got.out.length, got.out.join(' / '));
          ok(`${name}: ${i + 1}번 화면에서 다가가지 않고 전체가 보인다`, got.close < 0.95 && !got.cut.length, `${got.close.toFixed(2)} ${got.cut.join(' / ')}`); // prettier-ignore
        }
      }, { query }); // prettier-ignore
    }
  // 여는 중에 돌렸다가 되돌려도 뒷면이 모두 준비된다
  await visit('여는 중에 돌리기', { viewport: { width: 390, height: 844 } }, async page => {
    const ready = () => page.waitForFunction(() => app.pages.every(p => p.set?.ready), null, { timeout: 60000 }).then(() => true, () => false); // prettier-ignore
    const back = await ready();
    ok('여는 중에 돌리기: 되돌리면 세로의 방이 모두 준비된다', back && (await page.evaluate(() => app.pages.every(p => p.set.def.kind === 'tall'))));
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForFunction(() => app.pages.every(p => p.def.kind === 'wide'));
    ok('여는 중에 돌리기: 다시 눕히면 가로의 방도 모두 준비된다', await ready());
  }, { before: page => void page.waitForSelector('html.first', { state: 'attached' }).then(async () => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(400);
    await page.setViewportSize({ width: 390, height: 844 });
  }) }); // prettier-ignore
  await visit('모서리 끌기', { viewport: { width: 960, height: 600 } }, async page => {
    const seen = () => page.evaluate(() => { const { actor } = app.page(), was = actor.flipped; app.seen ??= 0; actor.flipped = () => (app.seen++, was.call(actor)); }); // prettier-ignore
    await seen();
    const box = await page.locator('#corner').boundingBox();
    await page.mouse.move(box.x + box.width - 12, box.y + box.height - 12);
    await page.mouse.down();
    await page.mouse.move(200, 500, { steps: 6 });
    await run(page, 0.3);
    const held = await page.evaluate(() => [app.flip.k, app.seen]);
    await page.mouse.up();
    await run(page, 2);
    const after = await page.evaluate(() => [app.flip.k, app.seen]);
    ok(
      '모서리 끌기: 반을 넘게 끌어 놓아도 뒤에서 한 번 알아챈다',
      held[0] > 0.6 && !held[1] && after[0] === 1 && after[1] === 1,
      `${held} ${after}`,
    );
  });
  await visit('뒤에서 만지기', { viewport: { width: 1440, height: 900 } }, async page => {
    const go = i => page.evaluate(i => { app.flip.k = app.flip.goal = 0; app.go(i); app.flip.goal = 1; }, i), // prettier-ignore
      where = (q, z = 0.2) =>
        page.evaluate(([q, z]) => {
          const now = app.page(),
            r = now.section.querySelector(q).getBoundingClientRect(),
            p = now.set.toRoom({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
          return now.set.project(p.x, p.y, z);
        }, [q, z]), // prettier-ignore
      seen = ([x, y]) => x > 0 && x < 1440 && y > 0 && y < 900;
    await go(1);
    await run(page, 9);
    for (const q of ['#order', '[data-stroke="d3"]', '#today']) ok(`뒤에서 만지기: ${q}가 화면 안에 있다`, seen(await where(q)));
    await page.mouse.click(...(await where('#order')));
    ok('뒤에서 만지기: 주문 넣기를 누르면 주문이 들어간다', (await page.evaluate(() => app.page().actor.orders)) === 1);
    await run(page, 18); // 처음에는 도시락부터 챙겨 넣느라 늦다
    const word = await page.evaluate(() => {
      let m;
      app.page().set.room.traverse(o => (m = o.name === 'word' ? o : m));
      return [m.visible, m.position.y, app.page().section.querySelector('.said').textContent];
    });
    ok('뒤에서 만지기: 앞면의 말이 종이에 비친다', word[0] && word[1] > 0.1, word.join());
    await go(3);
    await run(page, 9);
    for (const q of ['#term', '.zero', '#more', '#less']) ok(`뒤에서 만지기: ${q}가 화면 안에 있다`, seen(await where(q)));
    await page.mouse.click(...(await where('#more')));
    await page.mouse.click(...(await where('#less')));
    const push = await page.evaluate(() => app.page().actor.push);
    ok('뒤에서 만지기: 사람 늘리기와 줄이기가 저마다 눌린다', push[0] > 0.5 && push[1] > 0.5, push.join());
    await page.mouse.click(...(await where('#term')));
    ok('뒤에서 만지기: 스위치를 누르면 연간이 된다', await page.evaluate(() => app.page().actor.annual));
  });

  // 세로로 긴 화면에서 뒤집는 동안 상자가 비어 보이거나, 앞면 옆으로 뒤의 물건이 삐져나오지 않는다
  await visit('세로 상자', { viewport: { width: 390, height: 844 } }, async page => {
    const seen = await page.evaluate(() => {
      const gl = document.querySelector('#view').getContext('webgl2'),
        out = [],
        // 화면의 한 줄에서 배경보다 밝은 점의 비율
        lit = (x0, x1, y) => {
          const { width: W, height: H } = gl.canvas,
            n = Math.max(1, Math.round(((x1 - x0) / innerWidth) * W)),
            d = new Uint8Array(n * 4);
          gl.readPixels(Math.round((x0 / innerWidth) * W), Math.round((1 - y / innerHeight) * H), n, 1, gl.RGBA, gl.UNSIGNED_BYTE, d);
          let k = 0;
          for (let i = 0; i < n; i++) k += Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 26;
          return k / n;
        };
      for (let i = 0; i < 5; i++) {
        app.flip.k = app.flip.goal = 0;
        app.go(i);
        for (let k = 0; k < 90; k++) app.step(1 / 60);
        app.flip.goal = 1;
        while (app.sheet().pose.turn < 60) app.step(1 / 60);
        app.draw(true);
        const r = document.querySelector('#front').getBoundingClientRect();
        let out1 = 0;
        for (let y = 60; y < 800; y += 6) out1 = Math.max(out1, lit(r.right + 3, innerWidth, y));
        while (app.flip.k < 1) app.step(1 / 60);
        app.draw(true);
        let gap = 0,
          empty = 0;
        for (let y = 130; y < 760; y += 6) empty = Math.max(empty, (gap = lit(60, 280, y) < 0.3 ? gap + 6 : 0));
        out.push([out1, empty]);
      }
      return out;
    });
    seen.forEach(([side, empty], i) => {
      ok(`세로 상자 ${i + 1}: 앞면 옆으로 삐져나오는 것이 없다`, side < 0.02, side.toFixed(2));
      ok(`세로 상자 ${i + 1}: 비어 보이는 곳이 없다`, empty <= 40, `${empty}px`);
    });
  });

  // 손짓 하나에 한 장. 트랙패드의 관성으로 두 장이 넘어가거나 저절로 뒤집히지 않고, 두 손가락으로 확대해도 넘어가지 않는다
  await visit('관성', { viewport: { width: 1280, height: 720 } }, async page => {
    const flick = (from, wheels) => page.evaluate(async ([from, wheels]) => {
      app.go(from);
      await new Promise(r => setTimeout(r, 600));
      for (const start = performance.now(); performance.now() - start < 1900; ) {
        const k = (performance.now() - start) / 1900;
        dispatchEvent(new WheelEvent('wheel', { deltaY: wheels ? 100 : 140 * Math.exp(-3.2 * k) }));
        await new Promise(r => setTimeout(r, wheels ? 110 : 16));
      }
      return [app.pages.indexOf(app.page()), app.flip.goal];
    }, [from, wheels]); // prettier-ignore
    const once = await flick(0),
      last = await flick(3),
      mouse = await flick(1, true);
    ok('관성: 한 번 튕기면 한 장만 넘어간다', once[0] === 1, once.join());
    ok('관성: 마지막 화면에 와서 저절로 뒤집히지 않는다', last[0] === 4 && !last[1], last.join());
    ok('관성: 마우스 휠은 계속 굴리면 계속 넘어간다', mouse[0] > 2, mouse.join());
    const pinch = await page.evaluate(() => {
      const point = (identifier, clientY) => new Touch({ identifier, target: document.body, clientX: 600 + identifier * 50, clientY }),
        send = (name, touches) => document.body.dispatchEvent(new TouchEvent(name, { touches, bubbles: true })),
        was = app.pages.indexOf(app.page());
      send('touchstart', [point(0, 400)]);
      send('touchstart', [point(0, 400), point(1, 300)]);
      for (let i = 1; i < 12; i++) send('touchmove', [point(0, 400 - i * 10), point(1, 300 + i * 10)]);
      return app.pages.indexOf(app.page()) === was;
    });
    ok('확대: 두 손가락으로 벌려도 화면이 넘어가지 않는다', pinch);
  }, { query: '' }); // prettier-ignore
  // 화면을 넘기려고 쓸 때 손가락 밑에 있던 부품은 눌리지 않는다. 제자리에서 톡 치면 눌린다
  await visit('쓸기', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async page => {
    const touch = await page.context().newCDPSession(page),
      send = (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const parts = [
      ['끄기(앞)', 4, 0, '#off', () => app.pages[4].actor.hero.state === 'sink'],
      ['끄기(뒤)', 4, 1, '#off', () => app.pages[4].actor.hero.state === 'sink'],
      ['글자 칸(뒤)', 2, 1, '#text', () => document.activeElement.id === 'text'],
      ['사람 늘리기(뒤)', 3, 1, '#more', () => app.pages[3].actor.count > 0.05 || !!app.pages[3].actor.kick],
    ];
    for (const [name, i, back, q, pressed] of parts)
      for (const swiped of [true, false]) {
        const spot = await page.evaluate(([i, back, q]) => {
          app.flip.k = app.flip.goal = 0;
          app.go(i ? 0 : 1);
          app.page().renew();
          app.go(i);
          app.page().renew();
          app.flip.k = app.flip.goal = back;
          for (let k = 0; k < 400; k++) app.step(1 / 60);
          app.draw(true);
          // 창 전체를 훑어 그 부품 위에 놓이는 자리를 찾는다
          const r = document.querySelector(q).getBoundingClientRect();
          if (!back) return [r.left + r.width / 2, r.top + r.height / 2];
          let best = null;
          for (let y = 60; y < innerHeight - 60; y += 8)
            for (let x = 8; x < innerWidth; x += 8) {
              const p = document.elementFromPoint(x, y)?.id === 'view' && app.page().set.at({ clientX: x, clientY: y }),
                far = p && Math.max(Math.abs(p.x - r.left - r.width / 2) / r.width, Math.abs(p.y - r.top - r.height / 2) / r.height);
              if (p && far < (best?.far ?? 0.45)) best = { far, x, y };
            }
          return best && [best.x, best.y];
        }, [i, back, q]); // prettier-ignore
        if (!spot) {
          ok(`쓸기: ${name}가 화면에 있다`, false);
          continue;
        }
        const [x, y] = spot;
        await send('touchStart', x, y);
        // 화면이 넘어가기 전까지만 쓸고, 다시 돌아오지 않은 채 뗀다
        if (swiped) for (let k = 1; k <= 4; k++) await send('touchMove', x, y + k * 12);
        await send('touchEnd');
        await run(page, 0.3);
        const hit = await page.evaluate(pressed);
        ok(`쓸기: ${name} ${swiped ? '위를 쓸면 눌리지 않는다' : '를 톡 치면 눌린다'}`, hit !== swiped);
        await page.evaluate(() => document.activeElement.blur());
      }
  }); // prettier-ignore
  // 뒤에서 창을 좁히면 화면 바깥에서 벽을 붙들던 사람이 떠밀려 들어오고, 넓히면 엎어진다. 불을 끄면 아무도 없다
  await visit('창 크기', { viewport: { width: 1280, height: 720 } }, async page => {
    const states = () => page.evaluate(() => app.edge.sides.map(w => w.state).join()),
      wide = async width => {
        // 크기가 바뀐 값보다 알림이 늦게 올 수 있다. 페이지가 알림을 받은 뒤까지 기다린다
        await page.evaluate(w => ((window.told = false), addEventListener('resize', function heard() { if (innerWidth === w) ((window.told = true), removeEventListener('resize', heard)); })), width); // prettier-ignore
        await page.setViewportSize({ width, height: 720 });
        await page.waitForFunction(() => window.told);
      };
    await wide(1200);
    ok('창 크기: 앞면에서는 아무도 나오지 않는다', !(await page.evaluate(() => app.edge.busy)));
    await page.evaluate(() => (app.flip.goal = 1));
    await run(page, 14);
    await wide(1080);
    await run(page, 0.2);
    ok('창 크기: 좁히면 떠밀린다', (await states()) === 'hold,hold', await states());
    // 떠밀려 들어온 사람이 화면 안에 보인다
    const spot = await page.evaluate(() => app.page().set.project(app.edge.sides[1].body.x, 0.3, app.edge.sides[1].body.z));
    ok('창 크기: 떠밀린 사람이 보인다', spot[0] > 0 && spot[0] < 1080 && spot[1] > 0 && spot[1] < 720, spot.map(Math.round).join());
    await run(page, 5);
    ok('창 크기: 도로 밀어내고 사라진다', !(await page.evaluate(() => app.edge.busy)), await states());
    await wide(1200);
    await run(page, 0.2);
    ok('창 크기: 넓히면 엎어진다', (await states()).includes('fall'), await states());
    await page.waitForTimeout(700);
    const fresh = await page.evaluate(() => [document.querySelector('#view').width / innerWidth, app.pages.every(p => p.place.unit > 0)]);
    ok('창 크기: 멈추면 그림판도 다시 맞는다', Number.isInteger(fresh[0]) && fresh[1], fresh.join());
    // 가장 붐비는 요금 화면에 끝을 붙드는 두 사람까지 나와도 넘치지 않는다
    await page.evaluate(() => app.go(3));
    await run(page, 8);
    await wide(1100);
    const busy = await run(page, 0.3);
    ok('창 크기: 두 사람이 나와도 그리는 명령이 250번 이하다', (await states()).includes('hold') && busy.calls <= 250, busy.calls);
    await page.evaluate(() => app.go(4));
    await run(page, 8);
    await page.evaluate(() => document.querySelector('#off').click());
    await run(page, 5);
    await wide(1000);
    await run(page, 0.2);
    ok('창 크기: 불을 끈 뒤에는 막을 사람이 없다', !(await page.evaluate(() => app.edge.busy)));
  });
  // 새 아침에는 어제 적은 것이 남지 않는다
  await visit('새 아침', { viewport: { width: 960, height: 600 } }, async page => {
    const left = await page.evaluate(() => {
      const run = s => { for (let t = 0; t < s; t += 1 / 60) app.step(1 / 60); },
        text = document.querySelector('#text');
      app.go(2);
      text.value = '안녕';
      text.dispatchEvent(new Event('input'));
      run(20);
      const wrote = document.querySelector('.trial .said').classList.contains('on');
      app.go(4);
      document.querySelector('#off').click();
      run(5);
      document.querySelector('#off').click(); // 글자가 다 내려앉기 전에는 켜지지 않는다
      const early = app.pages.indexOf(app.page()) === 4;
      for (let i = 0; i < 90 && !app.page().actor.done; i++) run(1);
      document.querySelector('#off').click();
      return [wrote && early, app.pages.indexOf(app.page()), text.value, [...document.querySelectorAll('.letters .slab')].map(b => b.textContent).join('|'), document.querySelectorAll('.said.on').length]; // prettier-ignore
    }); // prettier-ignore
    ok('새 아침: 어제 적은 것이 남지 않는다', left.join() === 'true,0,,아|무| |말|,0', left.join());
  });
  // 뒤집거나 방을 옮기는 중에 만져도 꼬이지 않는다
  await visit('도중', { viewport: { width: 960, height: 600 } }, async page => {
    const got = await page.evaluate(() => {
      const run = s => { for (let t = 0; t < s; t += 1 / 60) app.step(1 / 60); },
        dot = i => document.querySelectorAll('#scenes button')[i].click(),
        corner = document.querySelector('#corner'),
        at = () => app.pages.indexOf(app.page());
      app.go(1);
      corner.click();
      run(0.4);
      dot(3);
      run(3);
      const picked = at();
      dot(2);
      run(0.1);
      corner.click();
      run(0.12);
      const held = app.flip.k;
      run(3);
      const back = [at(), app.flip.k, document.querySelector('#view').style.opacity];
      const key = o => dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', ...o }));
      key({ shiftKey: true });
      key({ metaKey: true });
      return { picked, held, back, keys: at() };
    }); // prettier-ignore
    ok('도중: 뒤집는 중에 고른 화면으로 간다', got.picked === 3, String(got.picked));
    ok('도중: 방을 다 옮긴 다음에 돌아온다', got.held === 1 && got.back.join() === '2,0,', `${got.held} ${got.back}`);
    ok('도중: Shift나 Command와 함께 누른 화살표는 넘기지 않는다', got.keys === 2, String(got.keys));
  });
  // 그래픽 장치가 끊기면 앞면으로 돌아온다
  await visit('끊김', { viewport: { width: 960, height: 600 } }, async page => {
    const k = await page.evaluate(async () => {
      app.flip.k = app.flip.goal = 1;
      app.stage.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
      await new Promise(r => setTimeout(r, 300));
      app.step(1 / 60);
      return app.flip.k;
    });
    ok('끊김: 그래픽 장치가 끊기면 앞면으로 돌아온다', k === 0, String(k));
  });
  // 작은 휴대폰에서 안내 문구가 소리 단추에 가리지 않는다
  await visit('안내 문구', { viewport: { width: 360, height: 640 } }, async page => {
    const gap = await page.evaluate(() => {
      const said = document.querySelector('.opening .said'),
        range = document.createRange();
      document.querySelector('#sound').hidden = false;
      document.querySelector('#start').click();
      range.selectNodeContents(said);
      const b = document.querySelector('#sound').getBoundingClientRect();
      // 옆으로든 위아래로든 떨어진 거리
      return Math.min(
        ...[...range.getClientRects()].map(r => Math.max(r.left - b.right, b.left - r.right, r.top - b.bottom, b.top - r.bottom)),
      );
    });
    ok('안내 문구: 소리 단추에 가리지 않는다', gap > 0, `${gap.toFixed(0)}px`);
  });

  // 판 위의 글과 부품이 판 밖으로 나가지 않는다
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [844, 390],
    [667, 375],
    [820, 1180],
    [390, 844],
    [360, 740],
  ])
    // prettier-ignore
    await visit(`판 ${width}`, { viewport: { width, height } }, async page => {
      const out = await page.evaluate(() => {
        const bad = [],
          inside = (card, list) => {
            for (const e of list) {
              if (!e.getClientRects().length) continue; // 좁은 화면에서 숨긴 글
              const r = e.getBoundingClientRect();
              if (r.left < card.left - 1 || r.right > card.right + 1 || r.top < card.top - 1 || r.bottom > card.bottom + 1) bad.push(e.id || e.className || e.textContent); // prettier-ignore
            }
          };
        app.go(3);
        for (const plan of app.page().section.querySelectorAll('.plan')) inside(plan.getBoundingClientRect(), plan.querySelectorAll('p'));
        return bad;
      });
      ok(`판 ${width}: 글과 부품이 판 안에 있다`, !out.length, out.join());
    });

  // 머리가 크고 팔이 짧아 자세를 고칠 때마다 헬멧이 단추를 뚫기 쉽다. 연기 한 바퀴를 돌며 겉면의 점으로 잰다
  await visit('몸', { viewport: { width: 1000, height: 700 } }, async page => {
    const { wall, floor, seen } = await page.evaluate(() => {
      const { flip } = app,
        hero = app.page().actor,
        { group } = app.page().set.props.dolls[0],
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
        const face = 0.28 + hero.depth * 0.62;
        back.copy(group.matrixWorld).invert();
        for (const m of parts) {
          const p = m.geometry.attributes.position;
          for (let i = 0; i < p.count; i += 9) {
            m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(back);
            if (v.y < floor[0]) floor.splice(0, 2, v.y, `${hero.state} ${hero.t.toFixed(1)}`);
            if (Math.abs(v.x) < 3.4 && v.y > 0.72 + hero.sway.strokes.bar.y && v.y < 1.9 && v.z - face < wall[0])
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

  /* ---------- 두 번째 화면 ---------- */
  for (const [name, viewport, least] of [
    ['운영 가로', { width: 1440, height: 900 }, 60],
    ['운영 세로', { width: 390, height: 844 }, 40],
  ])
    await visit(name, { viewport }, async page => {
      await page.mouse.move(viewport.width / 2, 20);
      await page.mouse.wheel(0, 120);
      await page.waitForFunction(() => app.pages.indexOf(app.page()) === 1, null, { timeout: 3000 }).catch(() => {});
      ok(`${name}: 휠을 내리면 다음 화면으로 넘어간다`, await page.evaluate(() => app.pages.indexOf(app.page()) === 1 && !location.hash)); // prettier-ignore
      ok(`${name}: 지나간 화면은 키보드로 닿지 않는다`, await page.evaluate(() => document.querySelector('.opening').inert && !document.querySelector('.product').inert)); // prettier-ignore
      const inside = await page.evaluate(() => [...document.querySelectorAll('.product :is(h2, .lead, .note, [data-stroke])')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1; }).map(e => e.dataset.stroke ?? e.className)); // prettier-ignore
      ok(`${name}: 글과 판이 화면 안에 있다`, !inside.length, inside.join());
      const digits = () => page.evaluate(() => [...document.querySelectorAll('.product .card')].map(e => e.children[1].textContent).join('')); // prettier-ignore
      await run(page, 0.1);
      ok(`${name}: 앞면의 숫자는 뒤에서 세는 수다`, (await digits()) === '1204', await digits());
      await page.getByRole('button', { name: '주문 넣기' }).click();
      await run(page, 9);
      ok(`${name}: 주문을 넣으면 숫자가 오르고 다 되었다는 말이 뜬다`, (await digits()) === '1205' && (await page.locator('.product .said.on').count()) === 1, await digits()); // prettier-ignore

      // 앞면에서 막대를 끌어내린다
      const box = await page.locator('#today').boundingBox(),
        grab = [box.x + box.width / 2, box.y + 8];
      await page.mouse.move(...grab);
      await page.mouse.down();
      await page.mouse.move(grab[0], grab[1] + box.height * 0.6, { steps: 4 });
      let now = await run(page, 0.8);
      const short = await page.locator('#today').boundingBox();
      ok(`${name}: 막대를 끌면 뒤에서 주인공이 매달린다`, now.state === 'hang' && short.height < box.height * 0.6, now.state);
      await page.mouse.up();
      now = await run(page, 2);
      ok(`${name}: 놓으면 막대가 돌아온다`, (await page.locator('#today').boundingBox()).height > box.height * 0.95, now.state);

      await page.evaluate(() => (app.flip.goal = 1));
      now = await run(page, 9);
      const tall = now.foot[1] - now.head[1];
      ok(`${name}: 뒤집으면 주인공이 알아볼 크기로 보인다`, now.k === 1 && tall >= least && now.head[0] > 0 && now.foot[0] < viewport.width && now.foot[1] < viewport.height, `${tall.toFixed(0)}px`); // prettier-ignore
      ok(`${name}: 한 장에 그리는 명령이 250번 이하다`, now.calls <= 250, now.calls);
      // 뒤에서도 막대를 끌 수 있다
      const [bar, end] = await page.evaluate(() => { const { set, def, actor } = app.page(), { x } = def.place.TODAY; return [actor.bar - 0.1, 0.4].map(y => set.project(x, y, 0.1)); }); // prettier-ignore
      await page.mouse.move(...bar);
      await page.mouse.down();
      await page.mouse.move(...end, { steps: 4 });
      now = await run(page, 0.8);
      ok(`${name}: 뒤에서도 막대를 끌 수 있다`, now.state === 'hang', now.state);
      await page.mouse.up();
      await run(page, 5);
      await page.locator('#order').focus();
      await page.keyboard.press('Enter');
      ok(`${name}: 뒤집힌 채 키보드로 주문을 넣는다`, await page.evaluate(() => app.page().actor.orders === 2));
      await page.keyboard.press('PageUp');
      now = await run(page, 1.5);
      ok(`${name}: 뒤에서도 화면을 옮긴다`, now.k === 1 && (await page.evaluate(() => app.pages.indexOf(app.page()) === 0 && !document.querySelector('canvas').style.opacity))); // prettier-ignore
    });

  /* ---------- 세 번째 화면 ---------- */
  for (const [name, viewport, least] of [
    ['체험 가로', { width: 1440, height: 900 }, 60],
    ['체험 세로', { width: 390, height: 844 }, 40],
  ])
    await visit(name, { viewport }, async page => {
      const line = () => page.evaluate(() => [...document.querySelectorAll('.letters b')].map(b => (b.classList.contains('set') ? b.textContent : '_')).join(''));

      // 어디를 잡지 않고 쳐도 들어간다
      await page.keyboard.press('h');
      await page.keyboard.type('i');
      ok(`${name}: 바로 쳐도 입력창에 들어간다`, (await page.locator('#text').inputValue()) === 'hi');
      await run(page, 6);
      ok(`${name}: 앞면에는 뒤에서 끼운 글자가 보인다`, (await line()) === 'hi___', await line());

      // 다섯 자까지만 받는다
      await page.keyboard.type('gh!!');
      ok(`${name}: 다섯 자까지만 적힌다`, (await page.locator('#text').inputValue()) === 'high!');
      for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
      const track = await page.locator('#level').boundingBox(),
        ring = (await page.locator('#level i').boundingBox()).width,
        spot = v => [track.x + ring / 2 + (track.width - ring) * v, track.y + track.height / 2];
      await page.mouse.move(...spot(0.7));
      await page.mouse.down();
      await page.mouse.move(...spot(0.3), { steps: 4 });
      let now = await run(page, 0.8);
      await page.mouse.up();
      const value = () => page.evaluate(() => +document.querySelector('#level').getAttribute('aria-valuenow'));
      ok(`${name}: 손잡이를 끌면 수레가 따라온다`, Math.abs((await value()) - 30) < 3, await value());
      await page.locator('#level').focus();
      await page.keyboard.press('ArrowRight');
      now = await run(page, 0.6);
      ok(`${name}: 손잡이는 방향키로도 움직이고 화면은 그대로다`, Math.abs((await value()) - 35) < 3 && (await page.evaluate(() => app.pages.indexOf(app.page()) === 2)), await value()); // prettier-ignore
      await page.waitForFunction(() => app.page().actor.drag === null, null, { timeout: 3000, polling: 100 });
      await page.locator('.human label').click();
      await run(page, 1);
      ok(`${name}: 체크하면 뒤에서 표시를 들어 올린다`, await page.evaluate(() => app.page().actor.checked && app.page().actor.plate > app.page().def.place.CHECK.y - 0.3));

      await page.locator('#text').focus();
      await page.evaluate(() => (app.flip.goal = 1));
      now = await run(page, 14);
      const tall = now.foot[1] - now.head[1];
      ok(`${name}: 뒤집으면 주인공이 알아볼 크기로 보인다`, now.k === 1 && tall >= least && now.head[0] > 0 && now.head[0] < viewport.width, `${tall.toFixed(0)}px`);
      ok(`${name}: 한 장에 그리는 명령이 250번 이하다`, now.calls <= 250, now.calls);
      // 뒤집은 채로 계속 친다
      await page.keyboard.type('!');
      await run(page, 5);
      const at = (x, y, z) => page.evaluate(p => app.page().set.project(...p), [x, y, z]);
      ok(`${name}: 뒤에서 친 글자가 끼워진다`, (await page.locator('#text').inputValue()) === 'hi!' && (await line()) === 'hi!__', await line());
      // 수레가 카메라에 들어온 자리에서 ㅇ의 파란 테 안쪽을 잡는다
      const hold = await page.evaluate(() => {
          const { TRACK } = app.page().def.place;
          for (let i = 0; i < 1200 && app.page().actor.hero.state !== 'rest'; i++) app.step(1 / 60);
          for (let i = 0; i < 120; i++) app.step(1 / 60);
          app.draw(true);
          return [app.page().actor.cart, TRACK.y, (TRACK.zero - TRACK.full) * 0.15];
        }),
        grip = [hold[0] + 0.8, hold[1] - 0.2, 0.1];
      await page.mouse.move(...(await at(...grip)));
      await page.mouse.down();
      const from = await value();
      await page.mouse.move(...(await at(grip[0] + hold[2], grip[1], 0.1)), { steps: 4 });
      await run(page, 0.6);
      await page.mouse.up();
      ok(`${name}: 뒤에서도 손잡이를 끈다`, Math.abs(Math.abs((await value()) - from) - 15) < 4, `${from} → ${await value()}`);
      await page.locator('#human').focus();
      await page.keyboard.press('Space');
      await run(page, 1);
      ok(`${name}: 뒤집힌 채 키보드로 체크를 푼다`, await page.evaluate(() => !app.page().actor.checked && app.page().actor.plate < app.page().def.place.CHECK.rest + 0.1));
      await page.keyboard.press('Escape');
      await run(page, 2.5);
      ok(`${name}: 돌아와도 글자가 남아 있다`, (await line()) === 'hi!__', await line());
    }, { query: '?still#3' }); // prettier-ignore

  for (const [name, viewport, least] of [
    ['요금 가로', { width: 1440, height: 900 }, 60],
    ['요금 세로', { width: 390, height: 844 }, 40],
  ])
    await visit(name, { viewport }, async page => {
      const inside = await page.evaluate(() => ['.price h2', '.price .lead', '.zero', '#term', '.plan', '#more', '#less'].filter(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1; })); // prettier-ignore
      ok(`${name}: 글과 부품이 화면 안에 있다`, !inside.length, inside.join());
      const crowd = await page.evaluate(() => {
        const list = [...document.querySelectorAll('.price h2, .price .lead, .zero, #term, .plan .tag, .plan .spec, .cost, #more, #less')].map(e => { const g = document.createRange(); g.selectNodeContents(e); const cost = e.matches('.cost, .zero, #more, #less, #term'); return [e.id || e.textContent, (cost ? e : g).getBoundingClientRect()]; }); // prettier-ignore
        return list.flatMap(([a, p], i) => list.slice(i + 1).filter(([, q]) => p.left < q.right && q.left < p.right && p.top < q.bottom - 3 && q.top < p.bottom - 3).map(([b]) => `${a}/${b}`)); // prettier-ignore
      });
      ok(`${name}: 글이 서로 겹치지 않는다`, !crowd.length, crowd.join());
      const cut = await page.evaluate(() => [...document.querySelectorAll('.cost b')].filter(b => { const g = document.createRange(); g.selectNodeContents(b); return g.getBoundingClientRect().right > b.closest('.plan').getBoundingClientRect().right - 2; }).map(b => b.textContent)); // prettier-ignore
      ok(`${name}: 값이 카드 밖으로 나가지 않는다`, !cut.length, cut.join());
      const sizes = await page.evaluate(() => new Set([...document.querySelectorAll('.brand, .state span, .price h2, .price .lead, .price .said, .price .tag, .price .spec, .price b, #term span, .zero span, #corner .label')].map(e => getComputedStyle(e).fontSize).filter(s => parseFloat(s))).size); // prettier-ignore
      ok(`${name}: 글자 크기가 여섯 단계를 넘지 않는다`, sizes <= 6, sizes);

      // 창에 보이는 값과 수를 그대로 읽는다
      const shown = q => page.evaluate(q => [...document.querySelectorAll(q)].map(w => { const a = w.getBoundingClientRect(), mid = a.top + a.height / 2; return [...w.querySelectorAll('b')].find(b => { const r = b.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; })?.textContent; }).join(), q); // prettier-ignore
      const need = () => page.locator('.zero b').textContent();
      ok(`${name}: 월간 값과 0명이 보인다`, (await shown('.cost')) === '0원,19,000원,49,000원' && (await need()) === '0명');
      await page.locator('#term').click();
      let now = await run(page, 3.5);
      ok(`${name}: 연간으로 바꾸면 할인된 값이 올라온다`, (await shown('.cost')) === '0원,15,200원,39,200원', await shown('.cost'));
      await page.locator('#more').click();
      now = await run(page, 0.5);
      ok(`${name}: 사람을 늘리면 1명이 된다`, (await need()) === '1명' && (await page.locator('#people').textContent()) === '필요한 사람 1명');
      now = await run(page, 6);
      ok(`${name}: 뒤에서 0명으로 되돌린다`, (await need()) === '0명', await need());
      await page.locator('#term').focus();
      await page.keyboard.press('Space');
      await run(page, 4);
      ok(`${name}: 키보드로 월간으로 되돌린다`, (await shown('.cost')) === '0원,19,000원,49,000원', await shown('.cost'));

      await page.evaluate(() => (app.flip.goal = 1));
      now = await run(page, 5);
      const tall = now.foot[1] - now.head[1];
      ok(`${name}: 뒤집으면 주인공이 알아볼 크기로 보인다`, now.k === 1 && tall >= least && now.head[0] > 0 && now.head[0] < viewport.width, `${tall.toFixed(0)}px`);
      ok(`${name}: 한 장에 그리는 명령이 250번 이하다`, now.calls <= 250, now.calls);
      // 아무것도 누르지 않아도 파업하고, 그동안 앞면에는 진짜 인원이 샌다
      const until = test => page.evaluate(test => { const f = new Function('u', `return ${test}`); for (let i = 0; i < 3600; i++) { if (f(app.page().actor)) return i / 60; app.step(1 / 60); } return -1; }, test); // prettier-ignore
      const began = await until("u.all.every(w => w.state === 'march') && u.t > 6");
      ok(`${name}: 뒤집어 두면 파업하고 앞면에 4명이 샌다`, began >= 0 && (await need()) === '4명', `${began.toFixed(1)}초, ${await need()}`);
      ok(`${name}: 앞면은 사람이 없다고 우긴다`, (await page.locator('.price .said').textContent()).includes('사람은 없습니다'));
      const folded = await until("u.folded === 2 && u.mode === 'work' && u.hero.state === 'hold' && u.lifters.every(w => w.state === 'sit')");
      ok(`${name}: 팻말을 접고 모두 돌아온다`, folded >= 0 && (await need()) === '0명', folded.toFixed(1));
      ok(`${name}: 돌아오면 변명도 사라진다`, !(await page.evaluate(() => document.querySelector('.price .said').classList.contains('on'))));

      // 뒤에서 더하기와 스위치를 누른다. 눌리지 않는 요금판은 파랗지 않다
      await run(page, 2);
      const press = async id => {
        await page.mouse.click(...(await page.evaluate(id => { const { x, y, h } = app.page().def.strokes[id]; return app.page().set.project(-x, y + h / 2, 0.2); }, id))); // prettier-ignore
      };
      await press('more');
      await run(page, 0.5);
      ok(`${name}: 뒤에서 더하기를 누르면 한 사람만큼 기운다`, (await need()) === '1명', await need());
      await run(page, 6);
      await page.locator('#term').focus();
      await page.keyboard.press('Space');
      await run(page, 3.5);
      ok(`${name}: 뒤집힌 채 키보드로 값을 바꾼다`, (await shown('.cost')) === '0원,15,200원,39,200원', await shown('.cost'));
      if (viewport.width > 500) {
        await press('term');
        await run(page, 3);
        ok(`${name}: 뒤에서 스위치를 누르면 바뀐다`, (await shown('.cost')) === '0원,19,000원,49,000원', await shown('.cost'));
      }
      await page.keyboard.press('Escape');
      now = await run(page, 2.5);
      ok(`${name}: Esc로 돌아온다`, now.k === 0);
    }, { query: '?still#4' }); // prettier-ignore

  /* ---------- 마지막 화면 ---------- */
  for (const [name, viewport, least] of [
    ['결말 가로', { width: 1440, height: 900 }, 60],
    ['결말 세로', { width: 390, height: 844 }, 38], // 오른쪽 끝의 동료까지 담느라 조금 더 물러난다
  ])
    await visit(name, { viewport }, async page => {
      const button = page.locator('#off'),
        state = () => page.evaluate(() => ({ at: app.go.at(), hero: app.pages[4].actor.hero.state, off: app.pages[4].actor.off, k: app.flip.k, dark: document.documentElement.classList.contains('lights-out') })); // prettier-ignore
      const inside = await page.evaluate(() => ['.night h2', '.night .lead', '#off'].filter(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1; })); // prettier-ignore
      ok(`${name}: 글과 단추가 화면 안에 있다`, !inside.length, inside.join());
      const sizes = await page.evaluate(() => new Set([...document.querySelectorAll('.brand, .state span, .night h2, .night .lead, .night .said, #off, #corner .label')].map(e => getComputedStyle(e).fontSize).filter(s => parseFloat(s))).size); // prettier-ignore
      ok(`${name}: 글자 크기가 여섯 단계를 넘지 않는다`, sizes <= 6, sizes);
      await page.evaluate(() => (app.flip.goal = 1));
      let now = await run(page, 7);
      const tall = now.foot[1] - now.head[1];
      ok(`${name}: 뒤집으면 주인공이 알아볼 크기로 보인다`, now.k === 1 && tall >= least, `${tall.toFixed(0)}px`);
      ok(`${name}: 한 장에 그리는 명령이 250번 이하다`, now.calls <= 250, now.calls);
      await button.focus();
      await page.keyboard.press('Enter');
      await run(page, 5);
      let s = await state();
      ok(`${name}: 뒤집힌 채 키보드로 끈다`, s.off && s.dark, s.hero);
      // 이야기 도중에 눌러도 끊기지 않는다
      await page.keyboard.press('Enter');
      await run(page, 1);
      s = await state();
      ok(`${name}: 이야기 도중에 눌러도 끊기지 않는다`, s.at === 4 && s.off, s.hero);
      const until = state => page.evaluate(state => { for (let i = 0; i < 6000 && app.page().actor.hero.state !== state; i++) app.step(1 / 60); app.draw(true); }, state); // prettier-ignore
      await until('gone');
      now = await run(page, 6);
      const ends = await page.evaluate(() => { const { set } = app.page(); const { left, right } = set.def.places.room; return [set.project(left * 0.72, 0, 0)[0], set.project(right * 0.72, 0, 0)[0]]; }); // prettier-ignore
      ok(`${name}: 카메라가 물러나 글자의 양 끝이 보인다`, ends[0] > 0 && ends[1] < viewport.width, ends.map(Math.round).join());
      // 카메라의 끝보다 멀어지면 방이 통째로 사라진다
      const lit = await page.evaluate(() => { app.draw(true); const c = document.createElement('canvas'); c.width = c.height = 60; const x = c.getContext('2d'); x.drawImage(document.querySelector('#view'), 0, 0, 60, 60); return x.getImageData(0, 0, 60, 60).data.filter((v, i) => i % 4 === 2 && v > 60).length; }); // prettier-ignore
      ok(`${name}: 물러난 방이 화면에 보인다`, lit > 60, lit);
      await page.evaluate(() => { for (let i = 0; i < 3000 && !(app.page().actor.done && !app.flip.k); i++) app.step(1 / 60); }); // prettier-ignore
      await page.waitForTimeout(900); // 글자가 밝아지는 동안
      s = await state();
      const lain = await page.evaluate(() => [...document.querySelectorAll('.night [data-stroke]')].map(e => e.getBoundingClientRect()).filter(r => r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight).length); // prettier-ignore
      ok(`${name}: 내려앉은 글자가 화면 안에 있다`, !lain, lain);
      ok(`${name}: 다 보고 나면 앞면으로 돌아오고 "다시 켜기"가 남는다`, s.k === 0 && s.dark && (await button.textContent()) === '다시 켜기');
      await button.click();
      await run(page, 1.5);
      s = await state();
      ok(`${name}: 다시 켜면 아침의 첫 화면이다`, s.at === 0 && !s.dark && !s.off && (await page.locator('#clock').textContent()) === '오전 9:00');
      ok(`${name}: 다시 켠 아침에는 "무인"이 누워 있다`, await page.evaluate(() => document.querySelector('.rising') && app.page().actor.heap));
      await run(page, 16);
      ok(`${name}: 앞에서 보고만 있어도 "무인"이 다 선다`, await page.evaluate(() => !document.querySelector('.rising') && !app.page().actor.heap));
      await page.evaluate(() => (app.go(4), app.step(1 / 60)));
      const lying = await page.evaluate(async () => { const { REST } = await import('/src/scene/price-letters.js'); return [...document.querySelectorAll('.hangul [data-stroke]')].filter(e => { const m = new DOMMatrix(getComputedStyle(e).transform); if (e.dataset.stroke === 'zero') return Math.abs(Math.atan2(m.b, m.a) - REST) > 0.002; // 0은 처음부터 조금 기울어 있다
 return Math.abs(m.b) > 0.002 || Math.abs(m.e) + Math.abs(m.f) > 2; }).length; }); // prettier-ignore
      ok(`${name}: 다시 켜면 모든 글자가 처음 자세로 서 있다`, !lying, lying);
      await button.click();
      await run(page, 3);
      ok(`${name}: 다시 켠 뒤에도 처음부터 다시 끌 수 있다`, (await state()).hero === 'sink' || (await state()).off);
      ok(`${name}: 기기에 아무것도 저장하지 않는다`, await page.evaluate(() => !localStorage.length && !sessionStorage.length && !document.cookie));
    }, { query: '?still#5' }); // prettier-ignore

  await visit('둘째 화면의 몸', { viewport: { width: 1000, height: 700 } }, async page => {
    const { floor, grip, reach, seen } = await page.evaluate(() => {
      const { flip } = app,
        crew = app.page().actor,
        { dolls } = app.page().set.props,
        floor = [9, ''],
        grip = [0, ''],
        reach = {},
        seen = new Set(),
        who = [crew.hero, crew.clerk, crew.counter],
        v = dolls[0].group.position.clone(),
        parts = dolls.map(d => {
          const list = [];
          d.group.traverse(m => m.isMesh && m.castShadow && list.push(m));
          return list;
        });
      const measure = () => {
        app.draw(true);
        const back = app.page().set.room.matrixWorld.clone().invert();
        who.forEach((w, d) => {
          seen.add(w.state);
          for (const m of parts[d]) {
            const p = m.geometry.attributes.position;
            for (let i = 0; i < p.count; i += 23) {
              m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(back);
              const y = v.y - (w.body.up ?? 0);
              if (y < floor[0]) floor.splice(0, 2, y, `${w.state} ${w.t.toFixed(1)}`);
            }
          }
          // 손이 잡기로 한 자리에 정말 닿는가
          w.hands.forEach((h, i) => {
            if (h.k < 0.95 || !h.used || w.state === 'catch' || w.t < 0.25) return; // 떨어지는 종이는 일부러 놓친다
            const p = dolls[d].hands[i],
              far = Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z);
            const key = `${w.state}${i}`;
            if (far > (reach[key] ?? 0.07)) reach[key] = +far.toFixed(2);
            if (far > grip[0]) grip.splice(0, 2, far, `${w.state} ${w.t.toFixed(1)} ${i}`);
          });
        });
      };
      const play = seconds => {
        for (let t = 0; t < seconds; t += 0.15) {
          for (let i = 0; i < 9; i++) app.step(1 / 60);
          measure();
        }
      };
      flip.goal = 1;
      play(14);
      for (let i = 0; i < 4; i++) crew.on('order');
      play(10);
      crew.on('grab');
      crew.on('drag', 0.5);
      play(2);
      crew.on('drop');
      play(3);
      crew.on('grab');
      crew.on('drag', 3);
      play(1.4);
      crew.on('drop');
      play(12);
      return { floor, grip, reach: JSON.stringify(reach), seen: [...seen] };
    });
    ok('손발이 바닥을 뚫지 않는다', floor[0] > -0.03, `${floor[0].toFixed(3)} ${floor[1]}`);
    ok('손이 줄과 손잡이와 도장에 닿는다', grip[0] < 0.13, `${grip[0].toFixed(3)} ${grip[1]} ${reach}`);
    ok('여러 동작을 모두 거쳤다', seen.length >= 13, seen.join());
  }, { query: '?still#2' }); // prettier-ignore

  await visit('뒷면이 없을 때', { viewport: { width: 1280, height: 800 } }, async page => {
    await page.getByRole('button', { name: '지금 시작하기' }).click();
    ok('WebGL이 없어도 앞면의 단추는 작동한다', (await page.locator('.said.on').count()) === 1 && !(await page.locator('#corner').isVisible()));
    await page.evaluate(() => app.go(4));
    await page.locator('#off').click();
    const tilts = () => page.evaluate(() => [...document.querySelectorAll('.night [data-stroke]')].map(e => e.style.transform).filter(Boolean).length); // prettier-ignore
    await page.evaluate(() => { for (let i = 0; i < 6000 && !app.page().actor.done; i++) app.step(1 / 60); }); // prettier-ignore
    ok('WebGL이 없어도 끄면 글자가 내려앉는다', (await tilts()) === 4 && (await page.locator('#off').textContent()) === '다시 켜기', await tilts()); // prettier-ignore
    await page.locator('#off').click();
    ok('WebGL이 없어도 다시 켜면 첫 화면이다', (await tilts()) === 0 && (await page.evaluate(() => app.go.at())) === 0, await tilts());
    await page.evaluate(() => { for (let i = 0; i < 1000; i++) app.step(1 / 60); }); // prettier-ignore
    ok('WebGL이 없어도 "무인"이 다시 선다', await page.evaluate(() => !document.querySelector('.rising, .shut') && Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('.opening [data-stroke=i], .opening .word i')).transform).b) < 0.002)); // prettier-ignore
  }, { before: page => page.addInitScript(() => (HTMLCanvasElement.prototype.getContext = (get => function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); })(HTMLCanvasElement.prototype.getContext))) }); // prettier-ignore

  // 진짜 빠르기로: 열자마자 뒤집고 눌러 본다. 준비하는 동안에도 멈추면 안 된다
  // 파란 것은 모두 만질 수 있고, 만질 수 있는 것은 모두 키보드로 닿고 이름이 있다
  await visit('만질 것', { viewport: { width: 1280, height: 800 } }, async page => {
    const found = await page.evaluate(() => {
      const blue = c => { const m = c.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/); return m && +m[3] > 170 && +m[1] < 90 && m[4] !== '0'; }, // prettier-ignore
        list = [];
      for (const { section } of app.pages) {
        for (const e of section.querySelectorAll('*'))
          for (const p of [null, '::before', '::after']) {
            const s = getComputedStyle(e, p);
            if (p && s.content === 'none') continue;
            const colors = [s.backgroundColor, ...(s.backgroundImage.match(/rgba?\([^)]*\)/g) ?? []), ...['Top', 'Left'].filter(k => parseFloat(s[`border${k}Width`])).map(k => s[`border${k}Color`])]; // prettier-ignore
            // 깜박이는 막대는 글을 치는 칸 위에 있다
            if (colors.some(blue) && !e.closest('.keep, label, .hold, .human, .slab.now'))
              list.push(`만질 수 없는 파랑 ${e.id || e.className || e.tagName}`);
          }
        for (const e of section.querySelectorAll('button, a, input, [role=slider]')) {
          if (!e.matches('.keep')) list.push(`규칙 밖의 단추 ${e.id}`);
          if (e.tabIndex !== 0) list.push(`키보드로 못 가는 ${e.id}`);
        }
      }
      return list;
    });
    ok('만질 것: 파란 것만, 파란 것은 모두 만질 수 있다', !found.length, found.join());
    const read = await page.locator('main').ariaSnapshot(),
      names = ['heading "아무도 없습니다."', 'button "지금 시작하기"', 'heading "가게가 스스로 움직입니다."', 'button "주문 넣기"', 'slider "오늘의 막대', 'heading "직접 써 보세요."', 'textbox "새길 말', 'slider "자동화 수준"', 'checkbox "저는 로봇이 아닙니다"', 'heading "요금은 단순합니다."', 'button "사람 늘리기"', 'button "사람 줄이기"', 'switch "연간 결제', 'heading "끄셔도 됩니다."', 'button "끄기"', 'link "채용"'], // prettier-ignore
      missing = names.filter(n => !read.includes(n));
    ok('만질 것: 화면 읽기 도구에 제목과 단추의 이름이 읽힌다', !missing.length, missing.join());
  });

  // 모두 떠난 뒤의 가게: 네 장면의 글자가 누워 있고, 눌리지도 뒤집히지도 않는다
  for (const [name, viewport] of [
    ['떠난 뒤 가로', { width: 1440, height: 900 }],
    ['떠난 뒤 세로', { width: 390, height: 844 }],
    ['떠난 뒤 눕힌', { width: 844, height: 390 }],
  ])
    await visit(name, { viewport }, async page => {
      const close = () => page.evaluate(() => { document.querySelector('#off').click(); for (let i = 0; i < 9000 && !app.page().actor.done; i++) app.step(1 / 60); app.step(1 / 60); }); // prettier-ignore
      await close();
      for (const [i, scene] of ['무인', '1204', '친 말', '0'].entries()) {
        await page.evaluate(i => (app.go(i), app.step(1 / 60)), i);
        await page.waitForTimeout(900);
        const look = () => page.evaluate(() => {
            const { section } = app.page(),
              strokes = [...section.querySelectorAll('[data-stroke], .word i')];
            return {
              lying: strokes.filter(e => Math.abs(new DOMMatrix(getComputedStyle(e).transform).b) > 0.03).length,
              out: strokes.map(e => [e, e.getBoundingClientRect()]).filter(([e, r]) => getComputedStyle(e).visibility !== 'hidden' && e.dataset.stroke !== 'zero' && /* 0은 모서리가 둥글어 네모로 재면 넘친다. 진짜 끝은 fallen.js가 잰다 */ r.width && (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1)).length,
              open: [...section.querySelectorAll('button, input, [role=slider]')].filter(e => !e.disabled && e.getAttribute('aria-disabled') !== 'true').length,
              pose: strokes.map(e => e.style.transform).join(),
            };
          }), // prettier-ignore
          before = await look(),
          corner = await page.locator('#corner').isVisible(),
          { hit, focus } = await page.evaluate(() => {
            // 화면을 촘촘히 눌러 본다. 손이 닿는 것은 채용, 소리, 장면을 옮기는 점뿐이다
            const hit = new Set();
            for (let x = 8; x < innerWidth; x += 24) for (let y = 8; y < innerHeight; y += 24) { const e = document.elementFromPoint(x, y)?.closest('button, a, input, label, [role=slider]'); if (e && !e.closest('#scenes, header')) hit.add(e.id || e.className || e.tagName); } // prettier-ignore
            const focus = [...app.page().section.querySelectorAll('*')].filter(e => (e.focus(), document.activeElement === e)).length;
            return { hit: [...hit], focus };
          });
        ok(`${name}: ${scene}이 누워 있다`, before.lying >= 1 && !before.out, JSON.stringify({ ...before, pose: '' }));
        ok(`${name}: ${scene}에는 누를 것이 없다`, !before.open && !focus && hit.every(id => id === 'sound'), `${before.open} ${focus} ${hit}`);
        ok(`${name}: ${scene}에는 모서리가 없다`, !corner);
        await page.mouse.click(viewport.width * 0.35, viewport.height * 0.6);
        await page.keyboard.press('Enter');
        await page.keyboard.type('k');
        await page.evaluate(() => { app.flip.goal = 1; for (let i = 0; i < 180; i++) app.step(1 / 60); }); // prettier-ignore
        const after = await look();
        ok(`${name}: ${scene}은 건드려도 그대로고 뒤집히지 않는다`, after.pose === before.pose && (await page.evaluate(() => !app.flip.k)));
        ok(`${name}: ${scene}에서도 시계가 멈춰 있다`, (await page.locator('#clock').textContent()) === '오후 9:40', await page.locator('#clock').textContent()); // prettier-ignore
      }
      // 화면의 크기가 바뀌어도 누워 있다
      await page.setViewportSize({ width: viewport.height, height: viewport.width });
      await page.waitForTimeout(700);
      ok(`${name}: 화면을 돌려도 누워 있다`, await page.evaluate(() => [...document.querySelectorAll('.price [data-stroke]')].some(e => Math.abs(new DOMMatrix(getComputedStyle(e).transform).b) > 0.03))); // prettier-ignore
      await page.setViewportSize(viewport);
      await page.waitForTimeout(700);
      // 뒤집을 수 있는 것은 마지막 방뿐이다. 거기서 다른 장면으로 가면 앞면으로 돌아온 뒤에 옮긴다
      await page.evaluate(() => { app.go(4); app.step(1 / 60); app.flip.goal = 1; for (let i = 0; i < 240; i++) app.step(1 / 60); }); // prettier-ignore
      ok(`${name}: 마지막 방은 뒤집힌다`, await page.evaluate(() => app.flip.k === 1));
      await page.evaluate(() => { app.go(2); for (let i = 0; i < 240; i++) app.step(1 / 60); }); // prettier-ignore
      ok(`${name}: 뒤에서 옮기면 앞면으로 돌아온다`, await page.evaluate(() => !app.flip.k && app.go.at() === 2));
      // 뒤에서 다시 켜면 뒤에서 아침을 맞는다
      await page.evaluate(() => { app.go(4); app.step(1 / 60); app.flip.goal = 1; for (let i = 0; i < 240; i++) app.step(1 / 60); document.querySelector('#off').click(); for (let i = 0; i < 200; i++) app.step(1 / 60); }); // prettier-ignore
      const dawn = await page.evaluate(() => ({ at: app.go.at(), k: app.flip.k, heap: app.page().actor.heap, state: app.page().actor.state, shut: document.documentElement.classList.contains('shut') })); // prettier-ignore
      ok(`${name}: 뒤에서 다시 켜면 사다리를 타고 내려온다`, !dawn.at && dawn.k === 1 && dawn.heap && !dawn.shut && ['come', 'rope'].includes(dawn.state), JSON.stringify(dawn)); // prettier-ignore
      const calls = [];
      for (let i = 0; i < 4; i++) calls.push((await run(page, 3)).calls);
      ok(`${name}: 세우는 동안에도 그리는 명령이 250번 이하다`, Math.max(...calls) <= 250, calls.join());
      const back = await page.evaluate(() => [...document.querySelectorAll('.keep')].filter(e => e.disabled || e.getAttribute('aria-disabled') === 'true').length); // prettier-ignore
      ok(`${name}: 다시 켜면 모두 다시 눌린다`, !back, back);
    }, { query: '?still#5' }); // prettier-ignore

  // 하루를 처음부터 끝까지, 키보드만으로. 많이 건드린 사람과 한 번도 건드리지 않은 사람이 같은 결말을 본다
  const ends = [];
  for (const busy of [false, true]) {
    const name = `하루 ${busy ? '많이' : '한 번도'}`;
    await visit(name, { viewport: busy ? { width: 390, height: 700 } : { width: 960, height: 600 } }, async page => {
      const at = () => page.evaluate(() => app.pages.indexOf(app.page())),
        clock = () => page.locator('#hour').textContent(),
        path = [];
      await page.locator('#corner').press('Enter');
      await run(page, 6);
      if (busy) {
        await page.locator('#start').press('Enter');
        await run(page, 5);
      }
      const clocks = [await clock()];
      for (let i = 1; i < 5; i++) {
        await page.keyboard.press('PageDown');
        await run(page, 0.8);
        const on = await clock();
        await run(page, 3);
        clocks.push(await clock());
        path.push(await at());
        if (i === 1) ok(`${name}: 옮기는 동안 시계가 흘러간다`, on !== clocks[0] && on !== clocks[1], on);
        if (!busy) continue;
        if (i === 1) await page.locator('#order').press('Enter');
        if (i === 2) (await page.keyboard.type('hey'), await page.locator('#human').press('Space'));
        if (i === 3) await page.locator('#term').press('Enter');
        await run(page, 1);
      }
      ok(`${name}: 뒤에서 끝까지 이어진다`, path.join() === '1,2,3,4', path.join());
      ok(`${name}: 뒤에서도 시각이 아침에서 밤으로 간다`, clocks.join() === '오전 9:00,오전 11:30,오후 2:30,오후 6:40,오후 9:40', clocks.join()); // prettier-ignore
      await page.locator('#off').press('Enter');
      const seen = await page.evaluate(() => {
        const night = app.page().actor,
          seen = [];
        for (let i = 0; i < 9000 && !(night.done && !app.flip.k); i++) {
          app.step(1 / 60);
          if (seen.at(-1) !== night.hero.state) seen.push(night.hero.state);
        }
        return seen;
      });
      ends.push(seen.join());
      ok(`${name}: 결말까지 보고 앞면으로 돌아온다`, seen.at(-1) === 'gone' && (await page.evaluate(() => app.flip.k === 0)), seen.join());
      await page.locator('#off').press('Enter');
      await run(page, 3);
      const dawn = await page.evaluate(() => ({
        at: app.pages.indexOf(app.page()),
        presses: app.pages[0].actor.presses,
        orders: app.pages[1].actor.orders,
        text: document.querySelector('#text').value,
        human: document.querySelector('#human').checked,
        year: document.querySelector('#term').getAttribute('aria-checked'),
        off: app.pages[4].actor.off,
      }));
      ok(`${name}: 다시 켜면 모두 새 아침이다`, !dawn.at && !dawn.orders && !dawn.text && !dawn.human && dawn.year === 'false' && !dawn.off, JSON.stringify(dawn)); // prettier-ignore
      ok(`${name}: 판에 적힌 횟수만 남는다`, dawn.presses === (busy ? 1 : 0), dawn.presses);
      ok(`${name}: 주소에 아무것도 남지 않는다`, await page.evaluate(() => !location.hash));
    });
  }
  if (ends.length === 2) ok('두 사람이 같은 결말을 본다', ends[0] === ends[1], ends.join(' / '));

  // 소리: 녹음 대신 짧은 시험 파일을 물려서, 자리마다 맞는 종류가 나는지 본다
  const wav = Buffer.alloc(44 + 44100);
  wav.write('RIFF', 0), wav.writeUInt32LE(36 + 44100, 4), wav.write('WAVEfmt ', 8); // prettier-ignore
  [[16, 4], [1, 2], [1, 2], [22050, 4], [44100, 4], [2, 2], [16, 2]].reduce((at, [v, n]) => (n === 4 ? wav.writeUInt32LE(v, at) : wav.writeUInt16LE(v, at)), 16); // prettier-ignore
  wav.write('data', 36), wav.writeUInt32LE(44100, 40); // prettier-ignore
  const kinds = Object.keys(KINDS);
  await visit(
    '소리',
    { viewport: { width: 960, height: 600 } },
    async page => {
      const counts = () => page.evaluate(() => ({ ...app.sound.counts })),
        played = () => page.evaluate(() => ({ ...app.sound.played })),
        button = page.locator('#sound');
      await button.waitFor();
      await page.locator('#start').click();
      await page.waitForTimeout(1200);
      if (SOFT) await page.waitForFunction(() => app.sound.counts.push, null, { timeout: 15000 }).catch(() => {}); // CPU로 그리면 한 장이 1초를 넘는다
      const front = await counts();
      ok('소리: 앞면에서 누르면 밀리는 소리가 난다', front.push === 1, JSON.stringify(front));
      // 둘째부터 넷째까지, 앞면에서 만진 일의 소리가 난다
      const more = async (i, act) => {
        await page.evaluate(i => app.go(i), i);
        await page.waitForTimeout(1000);
        const was = await played();
        await act();
        await page.waitForTimeout(3000);
        if (SOFT) await page.waitForFunction(was => Object.entries(app.sound.played).some(([k, n]) => n > (was[k] ?? 0)), was, { timeout: 15000 }).catch(() => {}); // prettier-ignore
        const now = await played();
        return Object.keys(now).filter(k => now[k] > (was[k] ?? 0));
      };
      for (const [name, i, act] of [
        ['주문을 넣으면', 1, () => page.locator('#order').click()],
        ['글자를 치면', 2, () => page.locator('#text').pressSequentially('hey', { delay: 90 })],
        ['요금을 바꾸면', 3, () => page.locator('#term').click()],
        ['사람을 늘리면', 3, () => page.locator('#more').click()],
      ]) {
        const heard = await more(i, act);
        ok(`소리: 앞면에서 ${name} 소리가 난다`, heard.length > 0, heard.join());
      }
      const all = await counts();
      const body = ['step', 'gasp', 'sigh', 'hold', 'cloth'].filter(k => all[k]);
      ok('소리: 몸에서 나는 소리는 앞면에서 나지 않는다', !body.length, JSON.stringify(all));
      await page.evaluate(() => app.go(0));
      ok('소리: 손짓이 있으면 소리 장치가 깨어난다', (await page.evaluate(() => app.sound.state)) === 'running');
      await page.locator('#corner').click();
      await page.waitForFunction(() => app.flip.k === 1);
      // 하루를 빨리 넘기며 연기를 두루 거친다
      await page.evaluate(() => {
        const run = s => { for (let i = 0; i < s * 60; i++) app.step(1 / 60); }; // prettier-ignore
        run(8);
        for (const [i, act] of [
          [1, a => a.on('order')],
          [2, a => a.on('text', 'hello')],
          [3, a => a.on('term', true)],
          [4, a => a.on('press')],
        ]) {
          // prettier-ignore
          app.go(i);
          run(2);
          act(app.page().actor);
          run(i === 4 ? 78 : 24);
        }
      });
      const back = await counts(),
        none = kinds.filter(k => k !== 'room' && !back[k]);
      ok('소리: 하루를 보면 모든 종류가 한 번은 난다', !none.length, none.join() || JSON.stringify(back));
      await button.click();
      ok('소리: 단추로 끈다', (await button.getAttribute('aria-pressed')) === 'false' && (await page.evaluate(() => app.sound.muted)));
      const now = state => page.waitForFunction(s => app.sound.state === s, state, { timeout: 5000 }).then(() => true, () => false); // prettier-ignore
      ok('소리: 꺼 두면 소리 장치도 쉰다', await now('suspended'));
      await button.click();
      ok('소리: 도로 켜면 깨어난다', await now('running'));
    },
    {
      query: '',
      before: page =>
        page.route('**/sound/*', r =>
          r.request().url().endsWith('list.json')
            ? r.fulfill({ json: Object.fromEntries(kinds.map(k => [k, [[0, 0.4], [0.4, 0.4]]])) }) // prettier-ignore
            : r.fulfill({ body: wav, contentType: 'audio/wav' }),
        ),
    },
  );
  await visit(
    '소리 하나',
    { viewport: { width: 960, height: 600 } },
    async page => {
      await page.locator('#sound').waitFor();
      await page.locator('#start').click();
      const heard = await page.waitForFunction(() => app.sound.played.push, null, { timeout: 20000 }).then(() => true, () => false); // prettier-ignore
      ok('소리 하나: 하나를 받지 못해도 나머지는 나고 끄는 단추도 있다', heard);
    },
    {
      query: '',
      before: page =>
        page.route('**/sound/*', r =>
          r.request().url().endsWith('list.json')
            ? r.fulfill({ json: Object.fromEntries(kinds.map(k => [k, [[0, 0.4], [0.4, 0.4]]])) }) // prettier-ignore
            : r.fulfill({ body: r.request().url().includes('gasp') ? Buffer.from('?') : wav, contentType: 'audio/wav' }),
        ),
    },
  );
  await visit('소리 없음', { viewport: { width: 960, height: 600 } }, async page => {
    ok('소리 없음: 녹음이 없으면 단추도 없다', !(await page.locator('#sound').isVisible()));
  }, { query: '', before: page => page.route('**/sound/list.json', r => r.fulfill({ json: {} })) }); // prettier-ignore

  // 여러 휴대폰 크기에서 앞면이 잘리지 않는다
  for (const [width, height] of [
    [844, 390],
    [667, 375],
    [360, 740],
    [820, 1180],
  ])
  // prettier-ignore
  { const name = `크기 ${width}×${height}`; await visit(name, { viewport: { width, height } }, async page => {
      const out = [];
      for (let i = 0; i < 5; i++) {
        await page.evaluate(i => app.go(i), i);
        await page.waitForTimeout(950);
        out.push(...(await page.evaluate(() => {
          const texts = [...app.page().section.querySelectorAll('h1, h2, .lead, button, label, input')];
          return [...document.querySelectorAll('.state, #corner'), ...texts]
            .filter(e => e.getClientRects().length)
            .filter(e => (r => r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)(e.getBoundingClientRect()))
            .map(e => e.id || e.className || e.tagName);
        })));
      }
      ok(`${name}: 다섯 화면의 글과 단추가 화면 안에 있다`, !out.length, out.join());
    }); }

  /* 다른 탭에 갔다 오기 */
  await visit('탭', { viewport: { width: 1280, height: 720 } }, async page => {
    await page.locator('#corner').click();
    await run(page, 16);
    const out = await page.evaluate(() => {
      const run = s => { for (let t = 0; t < s; t += 1 / 60) app.step(1 / 60); },
        { hero } = { hero: app.page().actor },
        was = hero.state,
        list = {};
      app.away();
      list.title = document.title;
      list.busy = app.slack.busy;
      run(0.8);
      list.nod = hero.body.now.nod;
      run(2.6);
      app.home();
      list.after = !app.slack.busy && hero.state !== undefined && document.title.startsWith('무인');
      list.same = hero.state === was;
      app.away();
      app.home();
      list.brief = !app.slack.busy;
      app.flip.goal = 0;
      run(3);
      app.away();
      list.front = !app.slack.busy;
      return list;
    }); // prettier-ignore
    ok('탭: 떠나면 제목이 바뀌고 모두 쉰다', out.busy && out.title.includes('쉬는 중') && out.nod > 0.4, JSON.stringify(out));
    ok('탭: 들키고 나면 하던 일로 돌아온다', out.after && out.same);
    ok('탭: 금방 돌아오면 아무 일도 없고, 앞면만 볼 때는 쉬지 않는다', out.brief && out.front);
  });

  /* 없는 주소 */
  // 뒷면이 12초 안에 준비되지 않으면 앞면을 연다. CPU로 그리면 바쁠 때 그보다 오래 걸리므로, 출근을 볼 때는 더 기다리게 한다
  const cover = times => page =>
      page.addInitScript(times => {
        const { setTimeout } = window;
        window.setTimeout = (f, ms, ...rest) => setTimeout(f, ms === 12000 ? ms * times : ms, ...rest);
      }, times),
    patient = cover(SOFT ? 10 : 1);
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
  ]) {
    // prettier-ignore
    const name = `없는 주소 ${width}×${height}`;
    await visit(name, { viewport: { width, height } }, async page => {
      const out = await page.evaluate(() => [...document.querySelectorAll('h1, .lead, .state, #home, .word i, #corner')].filter(e => (r => r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)(e.getBoundingClientRect())).map(e => e.id || e.className || e.tagName)); // prettier-ignore
      ok(`${name}: 글과 단추가 화면 안에 있다`, !out.length, out.join());
      await page.locator('#corner').click();
      let now = await run(page, 9);
      ok(`${name}: 일꾼이 화면 안에 있다`, now.head[0] > 0 && now.head[0] < width && now.head[1] > 0 && now.foot[1] < height, `${now.head} ${now.foot}`); // prettier-ignore
      ok(`${name}: 그리는 명령이 250번 이하다`, now.calls <= 250, now.calls);
      const floor = await page.evaluate(() => app.page().set.project(app.page().actor.body.x + 0.7, 0, 2.6));
      await page.mouse.click(...floor);
      now = await run(page, 0.4);
      ok(`${name}: 바닥을 누르면 따라간다`, now.state === 'follow', now.state);
      const got = await page.evaluate(() => { const b = app.page().actor.body.x; for (let i = 0; i < 180 && app.page().actor.state === 'follow'; i++) app.step(1 / 60); return [app.page().actor.body.z, app.page().actor.body.x - b]; }); // prettier-ignore
      ok(`${name}: 누른 자리에 선다`, Math.abs(got[0] - 2.6) < 0.2, got.map(v => v.toFixed(2)).join());
      await run(page, 3);
      await page.mouse.click(...(await page.evaluate(() => app.page().set.project(0, app.page().def.place.DOOR.y + 0.5, 0.3)))); // prettier-ignore
      now = await run(page, 0.3);
      ok(`${name}: 뒤에서 파란 문을 누르면 열린다`, now.state === 'door', now.state);
      await page.evaluate(() => { for (let i = 0; i < 780; i++) app.step(1 / 60); }).catch(() => {}); // prettier-ignore
      await page.waitForURL(site); // 없는 주소도 이 주소로 시작하므로, 꼭 첫 화면의 주소가 될 때까지 기다린다
      await page.waitForFunction(() => window.app?.flip.k === 1);
      const come = await page.evaluate(() => [app.page().actor.state, document.documentElement.classList.contains('coming'), location.hash]); // prettier-ignore
      ok(`${name}: 일꾼을 따라가면 첫 장면의 뒷면에서 출근한다`, come[0] === 'come' && !come[1] && !come[2], come.join());
    }, { query: '없는/길?still', before: patient }); // prettier-ignore
  }
  await visit('채용', { viewport: { width: 390, height: 844 } }, async page => {
    const fits = await page.locator('#jobs').evaluate(e => e.getBoundingClientRect().right <= innerWidth);
    await page.locator('#jobs').click();
    await page.waitForSelector('html.loaded');
    ok('채용: 앞면에서 누르면 자리가 없다고 한다', fits && (await page.locator('h1').innerText()).replace(/\s+/g, ' ') === '자리가 없습니다.'); // prettier-ignore
    await page.locator('#home').click();
    await page.waitForURL(site);
    ok('채용: 앞면의 단추로 가면 첫 화면의 앞면이다', await page.evaluate(() => !document.documentElement.classList.contains('coming')));
  }); // prettier-ignore
  await visit('출근', { viewport: { width: 390, height: 844 } }, async page => {
    await page.waitForFunction(() => app.flip.k === 1);
    for (const s of [1.4, 1.3, 1.2]) {
      const now = await run(page, s);
      ok(`출근: 일꾼이 화면 안에 있다 (${s}초 뒤)`, now.state === 'come' && now.head[0] > 0 && now.head[0] < 390 && now.head[1] > 0 && now.head[1] < 844, now.head.map(Math.round).join()); // prettier-ignore
    }
    const { state, k, head } = await run(page, 10);
    ok('출근: 끝나도 그대로 뒷면에서 일꾼이 보인다', k === 1 && state !== 'come' && head[0] > 0 && head[0] < 390, state);
    await page.keyboard.press('Escape');
    await run(page, 2);
    ok('출근: 되돌리면 앞면이다', await page.evaluate(() => app.flip.k === 0));
  }, { query: '?still#come', before: patient }); // prettier-ignore
  await visit('늦은 출근', { viewport: { width: 390, height: 844 } }, async page => {
    ok('늦은 출근: 뒷면이 오래 걸리면 덮개를 걷고 앞면을 연다', await page.evaluate(() => app.flip.k === 0 && !app.flip.goal && !document.documentElement.classList.contains('coming') && !location.hash)); // prettier-ignore
  }, { query: '?still#come', before: cover(0) }); // prettier-ignore
  await visit('없는 주소 앞면', { viewport: { width: 1280, height: 720 } }, async page => {
    await page.locator('#home').click();
    await page.waitForURL(site);
    ok('없는 주소 앞면: 누르면 바로 처음으로 간다', (await page.locator('#start').count()) === 1);
  }, { query: '없는/길/더/깊이?still' }); // prettier-ignore

  await visit(
    '재생',
    { viewport: { width: 1440, height: 900 } },
    async page => {
      await page.waitForFunction(() => app.flip.k === 1);
      await page.waitForTimeout(3000);
      await page.evaluate(
        () => (app.page().actor.on('near'), app.page().actor.on('press'), setTimeout(() => app.page().actor.on('release'), 100)),
      );
      await page.waitForTimeout(3000);
      await page.keyboard.press('PageDown');
      await page.waitForFunction(() => app.pages.indexOf(app.page()) === 1);
      await page.waitForTimeout(2500);
      const { long, slow, all } = await page.evaluate(() => ({
        long: window.long,
        slow: window.gaps.filter(g => g > 50).length,
        all: window.gaps.length,
      }));
      ok('재생: 화면을 멈추는 긴 작업이 없다', SOFT || !long.some(d => d > 120), `가장 긴 것 ${Math.max(0, ...long)}ms`);
      ok('재생: 50ms 넘게 멈춘 장면이 드물다', slow <= 3, `${all}장 가운데 ${slow}장`);
    },
    {
      query: '',
      before: page =>
        page.addInitScript(() => {
          window.long = [];
          window.gaps = [];
          // 둘째 방을 준비하는 동안에도 첫 방을 그리고 있도록, 앞면이 뜨자마자 뒤집는다
          const early = setInterval(() => document.querySelector('html.ready') && (clearInterval(early), document.querySelector('#corner').click()), 10); // prettier-ignore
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
