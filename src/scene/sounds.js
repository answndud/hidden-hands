// 녹음의 종류. 녹음을 다듬는 도구(tools/sound.js)와 트는 쪽(sound.js)이 함께 본다.
// name은 녹음 파일의 이름, most는 골라 쓸 최대 개수, gap은 이만큼(초) 조용하면 다른 소리로 친다, gain은 틀 때의 크기
// lead는 가장 큰 곳에서 이만큼(dB) 작아지는 자리를 시작으로 삼는 것, long은 가장 긴 길이(초), soft는 서서히 시작하고 길게 사라지게 할 시간, eq는 작은 스피커에서도 들리게 다듬는 ffmpeg 거르개
// borrow는 녹음이 없을 때 빌려 쓰는 것: 종류, 빠르기, 크기, 길이, 서서히 커지는 시간. 빌릴 것도 없으면 조용히 지나간다
export const KINDS = {
  push: { name: '밀림', most: 5, gap: 0.3, gain: 0.8, lead: 7, long: 0.6, eq: 'highpass=f=80,treble=g=4:f=1500' },
  fall: { name: '넘어짐', most: 5, gap: 0.45, gain: 0.9 },
  step: { name: '발소리', most: 12, gap: 0.035, gain: 0.3, long: 0.26, eq: 'highpass=f=80,treble=g=9:f=1000' },
  hold: { name: '버티기', most: 4, gap: 0.45, gain: 0.35, borrow: { from: 'push', rate: 0.72, gain: 0.5, long: 0.7, rise: 0.12 } },
  cloth: { name: '옷', most: 4, gap: 0.3, gain: 0.3, borrow: { from: 'push', rate: 1.35, gain: 0.35, long: 0.3, rise: 0.08 } },
  gasp: { name: '놀람', most: 4, gap: 0.3, gain: 0.45, lead: 28 },
  sigh: {
    name: '한숨',
    most: 4,
    gap: 0.5,
    gain: 0.27,
    lead: 28,
    long: 0.95,
    soft: 0.1,
    eq: 'highpass=f=140,lowpass=f=900,lowpass=f=1500,equalizer=f=420:t=q:w=1:g=4',
  },
  tap: { name: '나무', most: 6, gap: 0.15, gain: 0.5, borrow: { from: 'fall', rate: 1.45, gain: 0.6, long: 0.13 } },
  bell: { name: '종', most: 3, gap: 0.6, gain: 0.45 },
  metal: { name: '쇠', most: 4, gap: 0.4, gain: 0.5, borrow: { from: 'fall', rate: 0.8, gain: 0.8, long: 0.4 } },
  paper: { name: '종이', most: 4, gap: 0.35, gain: 0.4, borrow: { from: 'push', rate: 1.8, gain: 0.35, long: 0.28, rise: 0.05 } },
  switch: { name: '스위치', most: 3, gap: 0.3, gain: 0.7, borrow: { from: 'fall', rate: 1.8, gain: 0.7, long: 0.07 } },
  room: { name: '바탕', gain: 0.35 }, // 자르지 않고 끝과 처음을 이어 계속 튼다
};
