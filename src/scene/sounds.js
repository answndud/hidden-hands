// 녹음의 종류. 녹음을 다듬는 도구(tools/sound.js)와 트는 쪽(sound.js)이 함께 본다.
// name은 녹음 파일의 이름, most는 골라 쓸 최대 개수, gap은 이만큼(초) 조용하면 다른 소리로 친다, gain은 틀 때의 크기
export const KINDS = {
  push: { name: '밀림', most: 5, gap: 0.3, gain: 0.8 },
  fall: { name: '넘어짐', most: 5, gap: 0.45, gain: 0.9 },
  step: { name: '발소리', most: 8, gap: 0.12, gain: 0.3 },
  hold: { name: '버티기', most: 4, gap: 0.45, gain: 0.35 },
  cloth: { name: '옷', most: 4, gap: 0.3, gain: 0.3 },
  gasp: { name: '놀람', most: 4, gap: 0.3, gain: 0.45 },
  sigh: { name: '한숨', most: 4, gap: 0.5, gain: 0.5 },
  tap: { name: '나무', most: 6, gap: 0.15, gain: 0.5 },
  bell: { name: '종', most: 3, gap: 0.6, gain: 0.45 },
  metal: { name: '쇠', most: 4, gap: 0.4, gain: 0.5 },
  paper: { name: '종이', most: 4, gap: 0.35, gain: 0.4 },
  switch: { name: '스위치', most: 3, gap: 0.3, gain: 0.7 },
  room: { name: '바탕', gain: 0.35 }, // 자르지 않고 끝과 처음을 이어 계속 튼다
};
