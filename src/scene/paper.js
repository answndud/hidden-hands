// 앞면의 글자가 거꾸로 비치는 종이 벽. 앞면의 HTML에서 줄마다 자리와 글꼴을 재서, 뒤에서 본 대로 그린다.
import { random } from '../util.js';
import { PAPER } from './shell.js';

const pen = document.createElement('canvas').getContext('2d');
export function readInk(root, skip = '[data-dry]') {
  const lines = [],
    walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    range = document.createRange();
  for (let node; (node = walker.nextNode());) {
    const parent = node.parentElement;
    if (!node.data.trim() || parent.closest(skip)) continue;
    const style = getComputedStyle(parent);
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const rise = pen.measureText('가').fontBoundingBoxAscent; // 글자 상자의 위에서 글자가 앉는 선까지
    let line = null;
    for (let i = 0; i < node.data.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (!r.width) continue;
      if (!line || Math.abs(r.top - line.top) > 3) {
        line = { text: '', top: r.top, x: r.left, y: r.top + rise, h: r.height, size: parseFloat(style.fontSize), font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, spacing: style.letterSpacing }; // prettier-ignore
        lines.push(line);
      }
      line.text += node.data[i];
    }
  }
  return lines;
}

// at은 방의 원점이 앞면의 어디인가(px)
export function drawPaper(canvas, lines, { at, unit, paper: { x: half, mid = 0, down, up } = PAPER }) {
  const scale = canvas.width / (half * 2), // 길이 1의 점 수
    c = canvas.getContext('2d'),
    { width: w, height: h } = canvas,
    r = random(31),
    X = x => (x - mid + half) * scale,
    Y = y => (up - y) * scale;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#e9e4da';
  c.fillRect(0, 0, w, h);
  // 닥종이의 섬유
  for (let i = 0; i < 5200; i++) {
    const x = r() * w,
      y = r() * h,
      a = r() * 7,
      l = 5 + r() * 16;
    c.strokeStyle = r() < 0.5 ? `rgb(150 128 96 / ${0.04 + r() * 0.09})` : `rgb(255 255 255 / ${0.1 + r() * 0.2})`;
    c.lineWidth = 0.6 + r() * 1.1;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.25) * l * 2.2, y + Math.sin(a + 0.25) * l * 2.2);
    c.stroke();
  }
  // 물 얼룩과 그을음
  for (let i = 0; i < 46; i++) {
    const x = r() * w,
      y = r() * h,
      s = scale * (0.3 + r() * 1.3),
      g = c.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, `rgb(150 112 62 / ${0.03 + r() * 0.07})`);
    g.addColorStop(0.86, `rgb(150 112 62 / ${0.03 + r() * 0.05})`);
    g.addColorStop(1, 'rgb(150 112 62 / 0)');
    c.fillStyle = g;
    c.fillRect(x - s, y - s, s * 2, s * 2);
  }
  // 종이를 이어 붙인 자리는 두 겹이라 어둡다
  c.fillStyle = 'rgb(120 98 66 / 0.12)';
  for (let y = -down; y < up; y += 1.28) c.fillRect(0, Y(y), w, 0.05 * scale);
  for (let y = -down, k = 0; y < up; y += 1.28, k++)
    for (let x = mid - half + (k % 2) * 1.1; x < mid + half; x += 2.2) c.fillRect(X(x), Y(y + 1.28), 0.05 * scale, 1.28 * scale);

  // 앞면의 글자. 뒤에서 보므로 좌우가 바뀐다
  c.save();
  c.translate(X(0), Y(0));
  c.scale(-scale / unit, scale / unit);
  c.translate(-at.x, -at.y);
  c.textBaseline = 'alphabetic';
  for (const l of lines) {
    c.font = l.font;
    c.letterSpacing = l.spacing === 'normal' ? '0px' : l.spacing;
    // 큰 글자는 먹이 두꺼워 더 진하게 배어 나온다
    c.fillStyle = `rgb(44 48 62 / ${Math.min(0.62, 0.3 + l.size / 260)})`;
    c.fillText(l.text, l.x, l.y);
  }
  c.restore();

  // 찢어진 곳을 덧댄 자국
  const patch = (x, y, s, a, color) => {
    c.save();
    c.translate(X(x), Y(y));
    c.rotate(a);
    c.fillStyle = color;
    c.fillRect((-s / 2) * scale, -s * 0.35 * scale, s * scale, s * 0.7 * scale);
    c.strokeStyle = 'rgb(90 70 40 / 0.28)';
    c.lineWidth = 2;
    c.strokeRect((-s / 2) * scale, -s * 0.35 * scale, s * scale, s * 0.7 * scale);
    c.restore();
  };
  patch(-5.0, 3.35, 0.7, 0.1, 'rgb(196 168 120 / 0.5)');
  patch(3.95, 3.15, 0.55, -0.16, 'rgb(206 184 142 / 0.55)');
  patch(2.45, 0.95, 0.42, 0.22, 'rgb(188 160 112 / 0.5)');
}
