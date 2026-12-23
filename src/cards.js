// 사원증의 내용. 번호는 이 차례대로 붙는다. 이미 모은 사람이 있으므로 차례와 이름을 바꾸지 말고, 새 일꾼은 끝에 더한다.
// years 근속 햇수, pose 증명사진의 자세(moves.js의 STAND와 다른 값만), tool 담당 도구, dream 꿈. 그림은 48칸짜리 선
import { hands } from './worker/stand.js';

const DREAM = {
  island: 'M8 37q16-9 32 0M23 33q0-11 3-18M26 15q-8-6-13 1M26 15q8-6 13 1M26 15q-3-8-10-7M26 15q5-7 11-5',
  bed: 'M7 13v26M7 32h34v7M41 32v-6q0-4-5-4H18v10M7 27h11M14 22a3 3 0 1 0 .1 0',
  fish: 'M8 40V12q18-8 27 3v12M35 27a3 3 0 1 1-4 3M16 40q6-3 12 0t12 0',
  chicken: 'M27 11q12 3 9 14-4 9-14 7l-9 8q-4 2-5-2-4-1-2-5l8-9Q12 11 27 11',
  guitar: 'M41 8 26 23M38 6l5 5M26 22q-5-5-10 0 0 5-5 6-6 6 1 12 7 5 12-1 0-5 5-6 4-6-3-11M19 28a3 3 0 1 0 .1 0',
  cat: 'M12 40q-3-14 6-17V12l5 4h6l5-4v10q0 5-4 6 6 5 5 12zM35 40q8 0 6-9',
  peak: 'M5 39 19 15l8 13 5-7 11 18zM15 22l4 3 4-3M36 12a3 3 0 1 0 .1 0',
  home: 'M8 23 24 9l16 14M12 20v20h24V20M21 40V29h7v11',
  rocket: 'M24 6q10 9 8 24H16Q14 15 24 6M16 24l-6 8v4l6-3M32 24l6 8v4l-6-3M24 16a3 3 0 1 0 .1 0M21 34l3 8 3-8',
  crown: 'M8 35 6 15l10 8 8-13 8 13 10-8-2 20zM8 40h32',
  bath: 'M6 25h36q0 13-10 13H16Q6 38 6 25M11 25V13q0-5 5-5t5 5M29 18a3 3 0 1 0 .1 0M35 12a2 2 0 1 0 .1 0M14 38l-2 4M34 38l2 4',
  kite: 'M29 5 40 18 24 29 17 14zM24 29q-9 2-5 7t-5 7M29 5l-5 24M17 14l23 4',
};
const card = (kind, job, years, tool, dream, pose) => ({ kind, job, years, tool, dream: DREAM[dream], pose });

// prettier-ignore
export const CARDS = [
  card('button', '단추', 12, 'M7 17h34v14H7zM24 31v10M16 41h16M15 24h18', 'bed', { roll: 0.08, nod: 0.1, cross: 1, ...hands(-0.07, -0.17, 0.15) }),
  card('input', '글자 찍기', 9, 'M15 20h18v20H15zM20 20V9h8v11M20 34l4-9 4 9M21 31h6', 'guitar', { rx: 0.1, ry: 0.27, rz: 0.06, nod: -0.1 }),
  card('scroll', '두루마리', 21, 'M24 9a15 15 0 1 0 .1 0M24 9v30M9 24h30M13 13l22 22M35 13 13 35', 'island', { turn: 0.3, shrug: 0.05, lx: 0.2, ly: 0.12, rx: 0.2, ry: 0.12 }),
  card('hold', '들고 있기', 33, 'M6 17h36v7H6zM15 24v17M33 24v17', 'bath', { ...hands(0.05, 0.3, 0.02), y: 0.37 }),
  card('menu', '밑줄', 3, 'M6 32h36M13 14h22M36 26l6 6-6 6', 'peak', { turn: 0.6, lean: 0.15, look: -0.5 }),
  card('theme', '전구', 6, 'M17 30q-7-5-7-12a14 14 0 0 1 28 0q0 7-7 12zM18 35h12M20 40h8', 'rocket', { nod: -0.45, rx: 0.06, ry: 0.32, rz: 0.03 }),
  card('sound', '소리', 14, 'M7 19h8l11-9v28l-11-9H7zM32 17q5 7 0 14M37 12q9 12 0 24', 'cat', { roll: -0.2, lx: 0.04, ly: 0.2, lz: 0.05, rx: 0.04, ry: 0.2, rz: 0.05 }),
  card('orb', '둥근 것 돌리기', 17, 'M24 14a13 13 0 1 0 .1 0M24 14V4M12 22q12 9 24 0', 'kite', { turn: -0.5, look: 0.5, lx: 0.16, ly: 0.05, lz: 0.12 }),
  card('score', '가동률', 40, 'M7 11h34v24H7zM24 11v24M14 17v12M33 17a4 5 0 1 0 .1 0M13 41h22', 'chicken', { nod: 0.3, shrug: -0.04, roll: 0.06 }),
  card('visitors', '주사위', 5, 'M9 13h22v22H9zM31 13l8 5v22H17l-8-5M15 20h.1M25 28h.1M20 24h.1', 'crown', { rx: 0.05, ry: 0.12, rz: 0.2, roll: 0.14, look: 0.3 }),
  card('save', '받아 적기', 28, 'M36 7 17 30l-3 9 8-5L41 11zM8 42h22', 'fish', { nod: 0.55, lean: 0.2, rx: -0.02, ry: 0.02, rz: 0.18 }),
  card('sync', '똑같이 그리기', 8, 'M13 16a7 7 0 1 0 .1 0M35 16a7 7 0 1 0 .1 0M20 8q4-3 8 0M20 38q4 3 8 0', 'cat', { roll: 0.24, look: -0.25, rx: 0.16, ry: 0.2 }),
  card('progress', '물 붓기', 11, 'M10 17h26l-4 23H14zM10 17q13-15 26 0M8 17h30', 'bath', { shrug: 0.12, lean: -0.15, nod: -0.15 }),
  card('slider', '도르래', 7, 'M24 8a8 8 0 1 0 .1 0M16 16v22M32 16v12M27 28h10v9H27z', 'kite', { y: 0.36, rx: 0.02, ry: 0.32, rz: 0, lx: 0.02, ly: 0.28, lz: 0 }),
  card('select', '두루마리 목록', 16, 'M10 9h28v7H10zM13 16v22q6 5 11 0t11 0V16M18 23h12M18 30h12', 'guitar', { turn: -0.35, look: 0.35, cross: 1, ...hands(-0.07, -0.17, 0.15) }),
  card('check', '표시 그리기', 4, 'M38 6 23 25M23 25q-9-3-10 7-1 6-6 7 14 5 19-5 2-6-3-9', 'peak', { rx: 0.14, ry: 0.27, rz: 0.03, roll: -0.14, nod: -0.15 }),
  card('toggle', '시소', 19, 'M6 31 42 19M24 25l-7 15h14zM11 22a3 3 0 1 0 .1 0M37 12a3 3 0 1 0 .1 0', 'crown', { roll: -0.26, wide: 0.15, ...hands(0.24, -0.05, 0) }),
  card('price', '가격표', 10, 'M8 9h16l17 17-15 15L8 24zM16 15a2.5 2.5 0 1 0 .1 0M23 23l8 8', 'chicken', { turn: 0.45, look: -0.4, rx: 0.12, ry: 0.06, rz: 0.16 }),
  card('closed', '점심', 24, 'M8 24h32q0 15-16 15T8 24M18 18q-4-4 0-8M25 18q-4-4 0-8M32 18q-4-4 0-8', 'chicken', { nod: 0.2, shrug: -0.05, lx: -0.02, ly: -0.02, lz: 0.17 }),
  card('review', '고객 분장', 13, 'M9 27q4-13 15-5 11-8 15 5-7 6-15 0-8 6-15 0M15 13h6M27 13h6', 'rocket', { turn: 0.7, look: -0.6, nod: -0.2, rx: 0, ry: 0.13, rz: 0.12 }),
  card('chat', '상담', 18, 'M10 28v-6a14 14 0 0 1 28 0v6M7 26h7v11H7zM34 26h7v11h-7zM38 37q0 6-10 5', 'island', { nod: 0.4, roll: 0.16, lx: 0.02, ly: 0.18, lz: 0.05 }),
  card('terms', '약관 지키기', 37, 'M14 8h22v28q0 5-5 5H12q-5 0-5-6h20q0 6 4 6M14 8v27M20 16h10M20 23h10', 'bed', { nod: 0.75, roll: 0.22, shrug: -0.06, cross: 1, ...hands(-0.07, -0.17, 0.15) }),
  card('notice', '과자 창고', 15, 'M24 8q0 6 6 6 0 6 8 7a15 15 0 1 1-14-13M18 22h.1M26 27h.1M19 32h.1M31 33h.1', 'fish', { shrug: 0.12, look: 0.5, rx: -0.03, ry: 0.13, rz: 0.12 }),
  card('board', '게시판', 1, 'M8 10h32v24H8zM14 16h9v12h-9zM28 17h7M28 23h7M16 34l-3 8M32 34l3 8', 'home', { y: 0.41, nod: -0.25, shrug: 0.06, rx: 0.05, ry: 0.23, rz: 0.08 }),
];
