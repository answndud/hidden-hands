// AI 상담원. 뒤에서는 지친 타자수가 정해진 답을 친다.
import * as THREE from 'three';
import { createDoll } from '../worker/doll.js';
import { block, brass, fuse, paint } from '../worker/material.js';
import { createAct, DESK } from './chat-act.js';
import { html } from './dom.js';
import { ball, FONT, group, oak, pale, pane, put, rod, round, sheet } from './kit.js';

function front(spec) {
  const log = html('div', { className: 'log live', role: 'log', ariaLabel: spec.label }),
    field = html('input', {
      type: 'text',
      id: 'ask',
      placeholder: spec.placeholder,
      autocomplete: 'off',
      maxLength: 60,
      ariaLabel: spec.placeholder,
    }),
    form = html('form', {}, field, html('button', { type: 'submit' }, spec.send)),
    el = html('div', { className: 'part chat' }, log, form);
  let version = 0,
    send = null,
    asked = 0;
  const waiting = []; // 아직 다 치지 않은 답 [{ el, text }]
  const say = (who, text) => {
    const p = html('p', { className: who }, text);
    log.append(p);
    while (log.children.length > 12) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    version++;
    return p;
  };
  const answer = text =>
    spec.rules.find(([words]) => words.some(word => text.includes(word)))?.[1] ?? spec.others[asked++ % spec.others.length];
  say('bot', spec.hello);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = field.value.trim();
    if (!text) return;
    field.value = '';
    say('me', text);
    const reply = answer(text);
    if (!send) return void say('bot', reply);
    waiting.push({ el: say('bot wait', '…'), text: reply });
    send('ask', reply.length);
  });
  let done = 0,
    shown = -1;
  return {
    el,
    target: el,
    log,
    version: () => version,
    listen: emit => (send = emit),
    // 다시 지은 뒷면(너비가 바뀐 뒤)에는 치다 만 답을 처음부터 맡긴다
    start() {
      done = 0;
      shown = -1;
      for (const { text } of waiting) queueMicrotask(() => send?.('ask', text.length));
    },
    leak(act) {
      for (; done < act.answered; done++) {
        const w = waiting.shift();
        if (!w) continue;
        w.el.textContent = w.text;
        w.el.className = 'bot';
        version++;
        shown = 0;
      }
      if (act.typed === shown || !waiting.length) return;
      shown = act.typed;
      waiting[0].el.textContent = shown ? waiting[0].text.slice(0, shown) : '…';
      log.scrollTop = log.scrollHeight;
      version++;
    },
  };
}
function back({ w, h, unit, front: f }) {
  const high = Math.max(1.5, f.log.offsetHeight / unit),
    act = createAct({ x: w * 0.12 }),
    x = w * 0.12,
    dolls = [createDoll({ band: '#6c5ce7', size: [1.1, 1.04] }), createDoll({ band: '#6c5ce7', size: [0.86, 1] })];
  const paper = put(
    pane(w, high, unit, (c, pw, ph) => {
      c.fillStyle = '#eef3fd';
      c.fillRect(0, 0, pw, ph);
      c.font = `500 15px ${FONT}`;
      c.textBaseline = 'middle';
      const top = f.log.getBoundingClientRect().top;
      for (const p of f.log.children) {
        const r = p.getBoundingClientRect(),
          mine = p.className === 'me',
          y = r.top - top,
          left = mine ? pw - r.width - 16 : 16;
        c.fillStyle = mine ? '#9db8ff' : '#d3dcec';
        c.beginPath();
        c.roundRect(left, y, r.width, r.height, 14);
        c.fill();
        // 줄 수만큼 나눠 적는다
        c.fillStyle = '#31405e';
        let row = '',
          line = 0;
        const room = r.width - 26;
        const put = () => (c.fillText(row.trim(), left + 14, y + 21 + line * 23), line++, (row = ''));
        for (const word of p.textContent.split(/(?<= )/)) {
          if (row && c.measureText(row + word).width > room) put();
          row += word;
        }
        put();
      }
    }),
    0,
    h - high,
    0,
  );
  const desk = fuse(
      group(
        block(0.95, 0.06, 0.55, x, DESK, 1.02, pale),
        ...[-1, 1].flatMap(s => [-1, 1].map(z => block(0.06, DESK, 0.06, x + s * 0.42, DESK / 2, 1.02 + z * 0.2, oak))),
        block(0.34, 0.28, 0.32, x, 0.14, 0.44, oak),
      ),
    ),
    ink = paint('#2a3040', 0.4),
    writer = fuse(
      group(
        block(0.42, 0.11, 0.3, x, DESK + 0.08, 1.02, ink),
        block(0.36, 0.1, 0.12, x, DESK + 0.17, 1.13, ink),
        ...[0, 1, 2, 3, 4, 5].map(i => block(0.04, 0.03, 0.04, x - 0.125 + i * 0.05, DESK + 0.15, 0.92, pale)),
      ),
    ),
    roller = put(round(0.035, 0.5, brass()), x, DESK + 0.24, 1.15),
    page = put(
      sheet(0.3, 0.26, unit, (c, pw, ph) => ((c.fillStyle = '#fff'), c.fillRect(0, 0, pw, ph))),
      x,
      DESK + 0.38,
      1.17,
    ),
    // 헤드셋
    band = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.016, 8, 24, Math.PI), ink),
    mic = rod(0.009, ink).span([0.16, 0.08, 0.02], [0.05, 0.03, 0.17]),
    book = group(
      block(0.2, 0.26, 0.03, 0.1, 0, 0, paint('#e2452f', 0.8)),
      block(0.2, 0.26, 0.03, -0.1, 0, 0, paint('#e2452f', 0.8)),
      block(0.36, 0.23, 0.03, 0, 0, 0.02, paint('#fffaf0', 1)),
    );
  roller.rotation.z = Math.PI / 2;
  page.rotation.x = -0.15;
  put(band, 0, 0.11, 0);
  dolls[0].head.add(
    band,
    mic,
    put(ball(0.02, ink), 0.05, 0.03, 0.17),
    ...[-1, 1].map(s => {
      const cup = put(round(0.06, 0.04, ink), s * 0.17, 0.09, 0);
      cup.rotation.z = Math.PI / 2;
      return cup;
    }),
  );
  let was = f.version();
  const at = new THREE.Vector3();
  const draw = () => {
    if (was !== f.version()) {
      was = f.version();
      paper.print();
    }
    dolls.forEach((d, i) => d.pose(act.workers[i].body, 0));
    roller.position.x = x + 0.1 - ((act.typed * 0.02) % 0.2);
    page.position.x = roller.position.x;
    book.position.copy(dolls[1].palms(at));
    book.position.y += 0.06;
    book.rotation.set(-0.4, act.workers[1].body.now.turn + Math.PI, 0, 'YXZ');
  };
  return {
    group: group(paper, desk, writer, roller, page, book, ...dolls.map(d => d.group)),
    act,
    on: act.on,
    step: act.step,
    draw,
    face: () => 0.11,
  };
}
export const chat = { front, back };
