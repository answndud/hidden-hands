// 모든 몸짓의 바탕이 되는 선 자세.
export const hands = (x, y, z) => ({ lx: x, ly: y, lz: z, rx: x, ry: y, rz: z });
export const STAND = { y: 0.4, lean: 0, roll: 0, shrug: 0, look: 0, nod: 0, turn: 0, grip: 0, gx: 0.15, gy: 0.5, wide: 0.09, ahead: 0, cross: 0, ...hands(0.05, -0.3, 0.03) }; // prettier-ignore
