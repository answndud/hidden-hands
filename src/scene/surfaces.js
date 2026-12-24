// 재료의 무늬. 색은 재료가 정하고, 여기서는 결과 흠집만 밝기로 그린다. 같은 그림을 요철로도 쓴다.
import * as THREE from 'three';
import { random } from '../util.js';

export function drawn(width, height, draw, { color = true, repeat = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const t = new THREE.CanvasTexture(canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// 글자 사이를 벌리거나 좁혀 쓴다. 그림판이 글자 사이를 모르는 브라우저(사파리)에서는 한 자씩 놓는다
export function spell(c, text, x, y, gap) {
  if ('letterSpacing' in c) {
    c.letterSpacing = `${gap}px`;
    return c.fillText(text, x, y);
  }
  const wide = ch => c.measureText(ch).width + gap;
  if (c.textAlign === 'right') x -= [...text].reduce((sum, ch) => sum + wide(ch), 0);
  const { textAlign } = c;
  c.textAlign = 'left';
  for (const ch of text) (c.fillText(ch, x, y), (x += wide(ch)));
  c.textAlign = textAlign;
}
const grey = (v, a = 1) => `rgb(${v} ${v} ${v} / ${a})`;
// 이어 붙여도 끊기지 않게 가장자리를 넘는 붓질을 반대쪽에도 그린다
const wrap = (c, w, h, paint) => {
  for (const x of [-w, 0, w])
    for (const y of [-h, 0, h]) {
      c.save();
      c.translate(x, y);
      paint();
      c.restore();
    }
};

export const grain = (seed, { rings = 90, wear = 1 } = {}) =>
  drawn(512, 1024, (c, w, h) => {
    const r = random(seed);
    c.fillStyle = grey(226);
    c.fillRect(0, 0, w, h);
    const knots = Array.from({ length: 3 }, () => [r() * w, r() * h, 7 + r() * 12]);
    const line = (x, wave, phase) => {
      c.beginPath();
      for (let y = 0; y <= h; y += 8) {
        let at = x + Math.sin((y / h) * Math.PI * 2 + phase) * wave + Math.sin((y / h) * Math.PI * 6 + phase * 2) * wave * 0.2;
        for (const [kx, ky, s] of knots) {
          const dy = Math.min(Math.abs(y - ky), h - Math.abs(y - ky));
          at += Math.sign(at - kx || 1) * s * 1.1 * Math.exp(-(((at - kx) / (s * 2.4)) ** 2) - (dy / (s * 3.4)) ** 2);
        }
        c.lineTo(at, y);
      }
      c.stroke();
    };
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = r() < 0.6 ? grey(150, 0.1) : grey(255, 0.14);
      c.lineWidth = 14 + r() * 50;
      line(r() * w, 14, r() * 6);
    }
    for (let i = 0; i < rings; i++) {
      c.strokeStyle = grey(95 + r() * 50, 0.05 + r() * 0.16);
      c.lineWidth = 0.7 + r() * r() * 5;
      line((i / rings) * w + r() * 5, 9, 1.4);
    }
    for (const [x, y, s] of knots)
      for (let k = 5; k > 0; k--) {
        c.fillStyle = grey(80 + k * 16, 0.22);
        c.beginPath();
        c.ellipse(x, y, (s * k) / 5, (s * k) / 3.2, 0, 0, 7);
        c.fill();
      }
    // 짧은 나무 섬유와 긁힌 자국
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = grey(r() < 0.7 ? 60 : 255, 0.05 + r() * 0.12);
      c.fillRect(r() * w, r() * h, 0.8, 6 + r() * 26);
    }
    for (let i = 0; i < 26 * wear; i++) {
      c.strokeStyle = grey(r() < 0.5 ? 40 : 255, 0.12 + r() * 0.16);
      c.lineWidth = 0.6 + r();
      c.beginPath();
      const x = r() * w,
        y = r() * h;
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 130);
      c.stroke();
    }
  });
// 능직 천. 비스듬한 골과 물 빠진 얼룩
export const twill = seed =>
  drawn(512, 512, (c, w, h) => {
    const r = random(seed);
    c.fillStyle = grey(196);
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const x = r() * w,
        y = r() * h,
        s = 30 + r() * 80,
        k = r() < 0.5 ? 255 : 120;
      wrap(c, w, h, () => {
        const g = c.createRadialGradient(x, y, 0, x, y, s);
        g.addColorStop(0, grey(k, 0.13));
        g.addColorStop(1, grey(k, 0));
        c.fillStyle = g;
        c.fillRect(x - s, y - s, s * 2, s * 2);
      });
    }
    for (let i = -h; i < w; i += 8) {
      c.strokeStyle = grey(70, 0.3);
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + h, h);
      c.stroke();
      c.strokeStyle = grey(255, 0.22);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(i + 4, 0);
      c.lineTo(i + 4 + h, h);
      c.stroke();
    }
    for (let i = 0; i < 7000; i++) {
      c.fillStyle = grey(r() < 0.5 ? 40 : 255, 0.1);
      c.fillRect(r() * w, r() * h, 2, 2);
    }
  });
// 칠한 쇠와 안전모: 고운 얼룩과 이가 나간 자리
export const chipped = (seed, much = 1) =>
  drawn(512, 512, (c, w, h) => {
    const r = random(seed);
    c.fillStyle = grey(236);
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      c.fillStyle = grey(r() < 0.5 ? 120 : 255, 0.07);
      c.beginPath();
      c.arc(r() * w, r() * h, r() * 5, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 34 * much; i++) {
      c.strokeStyle = grey(r() < 0.6 ? 90 : 255, 0.2 + r() * 0.3);
      c.lineWidth = 0.6 + r() * 1.6;
      const x = r() * w,
        y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 40, x + (r() - 0.5) * 80, y + (r() - 0.5) * 50);
      c.stroke();
    }
  });
export const burlap = seed =>
  drawn(256, 256, (c, w, h) => {
    const r = random(seed);
    c.fillStyle = grey(205);
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 8)
      for (let j = 0; j < h; j += 8) {
        c.fillStyle = grey(((i + j) / 8) % 2 ? 90 + r() * 40 : 235, 0.4);
        c.fillRect(i, j, 7, 7);
      }
  });
// 밧줄의 꼬임
export const twist = () =>
  drawn(64, 64, (c, w, h) => {
    c.fillStyle = grey(225);
    c.fillRect(0, 0, w, h);
    c.strokeStyle = grey(70, 0.6);
    c.lineWidth = 9;
    for (let i = -h; i < w * 2; i += 32) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + h, h);
      c.stroke();
    }
  });

/* ---------- 그림 ---------- */
// 벽에 붙은 크레용 그림: 해, 집, 손을 잡은 큰 사람과 작은 사람. 큰 사람은 노란 모자를 썼다
export const crayon = () =>
  drawn(
    688,
    512,
    (c, w, h) => {
      const r = random(4);
      c.fillStyle = '#f3ead6';
      c.fillRect(0, 0, w, h);
      const stroke = (color, size, points) => {
        // 크레용은 종이의 결에 걸려 끊긴다
        for (let pass = 0; pass < 3; pass++) {
          c.strokeStyle = color;
          c.globalAlpha = 0.5;
          c.lineWidth = size * (0.5 + r() * 0.5);
          c.lineCap = c.lineJoin = 'round';
          c.beginPath();
          points.forEach(([x, y]) => c.lineTo(x + (r() - 0.5) * 5, y + (r() - 0.5) * 5));
          c.stroke();
        }
        c.globalAlpha = 1;
      };
      const ring = (x, y, s, from = 0, to = 6.5) => Array.from({ length: 16 }, (_, i) => [x + Math.cos(from + ((to - from) * i) / 15) * s, y + Math.sin(from + ((to - from) * i) / 15) * s]); // prettier-ignore
      const scrub = (color, x, y, a, b, n) =>
        stroke(
          color,
          9,
          Array.from({ length: n }, (_, i) => [x + (i % 2 ? a : 0) + r() * 4, y + (b * i) / n]),
        );
      // 땅과 길
      stroke(
        '#5a9e45',
        11,
        Array.from({ length: 44 }, (_, i) => [10 + i * 15.4, 428 + (i % 2) * 34]),
      );
      // 해
      scrub('#f2a21c', 572, 62, 58, 58, 13);
      stroke('#ef8f12', 8, ring(602, 92, 40));
      for (let i = 0; i < 9; i++) stroke('#ef8f12', 6, [[602 + Math.cos(i * 0.7) * 54, 92 + Math.sin(i * 0.7) * 54], [602 + Math.cos(i * 0.7) * 78, 92 + Math.sin(i * 0.7) * 78]]); // prettier-ignore
      // 집
      stroke('#b3402e', 10, [[60, 250], [150, 160], [244, 250]]); // prettier-ignore
      stroke('#b3402e', 9, [[60, 250], [244, 250]]); // prettier-ignore
      scrub('#cf5b43', 104, 208, 92, 38, 9);
      stroke('#6b4a33', 9, [[78, 252], [78, 420], [228, 420], [228, 252]]); // prettier-ignore
      stroke('#6b4a33', 8, [[172, 420], [172, 336], [212, 336], [212, 420]]); // prettier-ignore
      scrub('#f6c53a', 96, 292, 50, 44, 11);
      stroke('#6b4a33', 6, [[94, 288], [150, 288], [150, 340], [94, 340], [94, 288]]); // prettier-ignore
      // 큰 사람: 노란 모자와 파란 옷
      const person = (x, y, s, coat, hat) => {
        stroke('#4a3a30', 7, ring(x, y, 21 * s));
        scrub(coat, x - 20 * s, y + 26 * s, 40 * s, 62 * s, 13);
        stroke('#4a3a30', 7, [[x - 10 * s, y + 90 * s], [x - 14 * s, y + 138 * s]]); // prettier-ignore
        stroke('#4a3a30', 7, [[x + 10 * s, y + 90 * s], [x + 14 * s, y + 138 * s]]); // prettier-ignore
        if (hat) {
          scrub(hat, x - 20 * s, y - 32 * s, 40 * s, 16 * s, 7);
          stroke(hat, 9, [[x - 34 * s, y - 13 * s], [x + 34 * s, y - 13 * s]]); // prettier-ignore
        }
      };
      person(368, 252, 1.24, '#2e63e8', '#f0ab12');
      person(486, 326, 0.7, '#e2587a');
      stroke('#4a3a30', 7, [[392, 306], [434, 352], [470, 356]]); // prettier-ignore
      stroke('#4a3a30', 7, [[344, 306], [312, 350]]); // prettier-ignore
      stroke('#4a3a30', 6, [[502, 356], [530, 336]]); // prettier-ignore
      // 접었던 자국
      c.fillStyle = 'rgb(90 70 40 / 0.1)';
      c.fillRect(w / 2 - 1, 0, 3, h);
      c.fillRect(0, h / 2, w, 2);
      // 붙인 테이프
      c.fillStyle = 'rgb(224 205 150 / 0.85)';
      for (const x of [24, w - 92]) c.fillRect(x, 0, 68, 26);
    },
    { repeat: false },
  );
export function star(c, x, y, s) {
  c.beginPath();
  for (let i = 0; i < 10; i++)
    c.lineTo(x + Math.sin(i * 0.6283) * (i % 2 ? s * 0.45 : s), y - Math.cos(i * 0.6283) * (i % 2 ? s * 0.45 : s));
  c.closePath();
}

// 번지는 얼룩. 발밑의 그늘과 김에 쓴다
let spot = null;
export function smudge(color, opacity, w, h, options) {
  spot ??= drawn(
    128,
    128,
    (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgb(255 255 255 / ${((1 - i / 8) ** 2 * (1 + i / 4)).toFixed(3)})`);
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    },
    { repeat: false },
  );
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map: spot,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      ...options,
    }),
  );
}
