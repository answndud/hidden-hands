// 어느 방이든 같은 껍데기: 앞면이 비치는 종이 벽, 널을 깐 바닥, 무대의 바깥판. 빛을 굽는 도구도 읽는다.
export const PAPER = { x: 11, down: 6, up: 9 }, // 종이 벽이 덮는 넓이
  ATLAS = 1024, // 빛 그림의 너비
  RANGE = 2.2; // 빛 그림의 가장 밝은 값

// 빛을 튕기는 정도(선형 rgb). 화면의 재료와 비슷한 밝기로 맞춘다
export const ALBEDO = {
  paper: [0.72, 0.7, 0.66], floor: [0.36, 0.26, 0.17], beam: [0.17, 0.11, 0.07], plank: [0.4, 0.29, 0.18], wall: [0.34, 0.24, 0.16],
  dark: [0.07, 0.05, 0.04], front: [0.05, 0.042, 0.04], iron: [0.09, 0.09, 0.1], brass: [0.55, 0.38, 0.14], steel: [0.4, 0.41, 0.43],
  red: [0.45, 0.06, 0.04], enamel: [0.75, 0.73, 0.68], tea: [0.2, 0.08, 0.02], cloth: [0.5, 0.12, 0.09], drawing: [0.8, 0.78, 0.7],
  ink: [0.02, 0.022, 0.028], ply: [0.5, 0.36, 0.22], blue: [0.03, 0.14, 0.75], slate: [0.05, 0.065, 0.06], chalk: [0.85, 0.85, 0.82], sack: [0.42, 0.34, 0.22], rope: [0.5, 0.38, 0.22], bulb: [0.6, 0.58, 0.5],
}; // prettier-ignore

export function carpentry({ r, box }, { left, right, deep }) {
  const wide = right - left,
    mid = (left + right) / 2,
    vary = (k = 0.16) => 1 - k / 2 + r() * k;
  function planks() {
    /* 종이 벽. 화면에서는 앞면의 글자가 비치는 그림을 입힌다 */
    box('paper', [PAPER.x * 2, PAPER.up + PAPER.down, 0.02], [0, (PAPER.up - PAPER.down) / 2, -0.01], {
      skip: 'lrdub',
      round: 0,
      fit: true,
      density: 0.5,
    });

    /* 바닥: 보는 쪽으로 뻗은 널. 저마다 빛깔과 높이가 조금 다르다 */
    for (let x = left; x < right - 0.01;) {
      const w = Math.min(0.36 + r() * 0.14, right - x);
      box('floor', [w - 0.014, 0.1, deep], [x + w / 2, -0.05 - r() * 0.007, deep / 2], { skip: 'db', tint: vary(0.34), round: 0.012 });
      x += w;
    }
    box('dark', [wide, 0.05, deep], [mid, -0.14, deep / 2], { skip: 'dblrf', density: 0.3 });
    box('beam', [wide, 0.3, 0.16], [mid, -0.2, deep - 0.06], { skip: 'dblr' });
  }
  const face = (x0, x1, y0, y1) => {
    const n = Math.max(1, Math.round((y1 - y0) / 0.62));
    for (let i = 0; i < n; i++) {
      const h = (y1 - y0) / n;
      box('front', [x1 - x0, h, 0.14], [(x0 + x1) / 2, y0 + h * (i + 0.5), deep - 0.03 - r() * 0.02], {
        density: 0.2,
        skip: 'blr',
        tint: vary(0.3),
      });
    }
  };
  return { planks, face, vary };
}
