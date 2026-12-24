// 여러 방이 함께 쓰는 물건: 눌린 횟수를 적는 판.
import * as THREE from 'three';
import { random } from '../util.js';
import { drawn } from './surfaces.js';
import { PAST } from './opening.js';

// 판에 적힌 횟수
export function createTally({ M, std }) {
  const slate = drawn(1024, 640, () => {}, { repeat: false });
  M.slate = std({ map: slate });
  let written = -1;
  function tally(count) {
    if (count === written) return;
    written = count;
    const c = slate.image.getContext('2d'),
      { width: w, height: h } = slate.image,
      q = random(12);
    c.fillStyle = '#2d3a36';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      c.strokeStyle = `rgb(220 230 224 / ${0.02 + q() * 0.04})`;
      c.lineWidth = 20 + q() * 60;
      c.beginPath();
      const [x, y] = [q() * w, q() * h];
      c.moveTo(x, y);
      c.lineTo(x + (q() - 0.5) * 420, y + (q() - 0.5) * 130);
      c.stroke();
    }
    c.lineCap = 'round';
    const total = Math.min(PAST + count, 5 * 9 * 5),
      cols = 9;
    const mark = (x0, y0, x1, y1, fresh) => {
      for (let k = 0; k < 3; k++) {
        c.strokeStyle = `rgb(246 244 234 / ${fresh ? 0.62 : 0.34})`;
        c.lineWidth = 3 + q() * 4;
        c.beginPath();
        c.moveTo(x0 + (q() - 0.5) * 4, y0 + (q() - 0.5) * 4);
        c.lineTo(x1 + (q() - 0.5) * 4, y1 + (q() - 0.5) * 4);
        c.stroke();
      }
    };
    for (let i = 0; i < total; i++) {
      const group = Math.floor(i / 5),
        x = 54 + (group % cols) * 104 + (q() - 0.5) * 7,
        y = 56 + Math.floor(group / cols) * 114,
        k = i % 5;
      if (k < 4) mark(x + k * 17, y + q() * 7, x + k * 17 + (q() - 0.5) * 8, y + 68, i >= PAST);
      else mark(x - 14, y + 54, x + 66, y + 12, i >= PAST);
    }
    slate.needsUpdate = true;
  }
  return tally;
}
