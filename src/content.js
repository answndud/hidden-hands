// 앞면의 내용 파일. 글과 부품만 적는다. 다른 앞면을 끼우려면 이 파일만 바꾼다.
// 구역 하나가 뒷면의 한 층이 되고, 부품마다 담당 일꾼이 생긴다.

export const content = {
  name: '무인',
  sound: ['소리 켜짐', '소리 꺼짐'],
  flip: ['뒤집지 마세요', '앞면으로'],
  zoom: ['크게 보기', '전체 보기'],
  parts: [{ kind: 'scroll' }],
  sections: [
    {
      kind: 'hero',
      title: ['사람 없이', '돌아가는 웹사이트'],
      text: '무인은 100% 자동입니다. 사람의 손이 닿지 않습니다.',
      parts: [{ kind: 'button', label: '지금 시작하기', done: '자동으로 처리했습니다. 사람은 필요 없었습니다.' }],
    },
    {
      kind: 'try',
      title: ['직접 써 보세요'],
      parts: [{ kind: 'input', label: '적는 순간, 기계가 정확하게 새깁니다.', placeholder: '아무 말이나 적어 보세요' }],
    },
    {
      kind: 'proof',
      figure: '0명',
      text: '지금 이 페이지를 움직이고 있는 사람의 수입니다.',
    },
  ],
};
