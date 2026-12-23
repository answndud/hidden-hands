// 앞면을 내용 파일대로 짓는다. 진짜 HTML이라 뒷면이 없어도 평범한 웹페이지로 쓸 수 있다.
import { parts } from './parts/index.js';

export function buildFront(root, content) {
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const title = make('h1');
  content.title.forEach((line, i) => title.append(...(i ? [' ', document.createElement('br')] : []), line));
  root.append(make('p', 'brand', content.name), title, make('p', 'lead', content.lead));
  return content.parts.map(spec => {
    const kind = parts[spec.kind],
      front = kind.front(spec);
    root.append(front.el);
    return { spec, kind, front };
  });
}
