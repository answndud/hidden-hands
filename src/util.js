// 여러 곳에서 쓰는 작은 계산.

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  ease = t => t * t * (3 - 2 * t);
// 씨앗이 같으면 늘 같은 난수
export const random = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
