// 앞면을 내용 파일대로 짓는다. 진짜 HTML이라 뒷면이 없어도 평범한 웹페이지로 쓸 수 있다.
import { parts } from './parts/index.js';

export function buildFront(root, content) {
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const built = [];
  const add = (spec, parent) => {
    const kind = parts[spec.kind],
      front = kind.front(spec);
    if (front.el) parent.append(front.el);
    built.push({ spec, kind, front });
  };
  const header = make('header');
  header.append(make('p', 'brand', content.name));
  root.append(header);
  content.sections.forEach((spec, i) => {
    const section = make('section', spec.kind);
    if (spec.title) {
      const title = make(i ? 'h2' : 'h1');
      spec.title.forEach((line, n) => title.append(...(n ? [' ', document.createElement('br')] : []), line));
      section.append(title);
    }
    if (spec.figure) section.append(make('p', 'figure', spec.figure));
    if (spec.text) section.append(make('p', 'text', spec.text));
    for (const part of spec.parts ?? []) add(part, section);
    root.append(section);
  });
  for (const part of content.parts ?? []) add(part, root);
  return { header, parts: built };
}

// 앞면의 글을 줄마다 나눠 자리와 글꼴을 잰다. 뒷면의 벽에 비치는 글자를 그리는 데 쓴다. 부품의 글은 부품이 스스로 그린다
export function readInk(root, origin) {
  const lines = [],
    walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    range = document.createRange();
  for (let node; (node = walker.nextNode());) {
    const parent = node.parentElement;
    if (!node.data.trim() || parent.closest('button, .box, .done')) continue;
    const style = getComputedStyle(parent);
    let line = null;
    for (let i = 0; i < node.data.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (!r.width) continue;
      if (!line || Math.abs(r.top - line.top) > 3) {
        line = { text: '', top: r.top, x: r.left - origin.left, y: r.top + r.height / 2 - origin.top, style };
        lines.push(line);
      }
      line.text += node.data[i];
    }
  }
  return lines.map(({ text, x, y, style }) => ({
    text,
    x,
    y,
    font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
    spacing: style.letterSpacing,
  }));
}
