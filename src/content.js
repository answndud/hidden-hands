// 앞면의 내용 파일. 글과 부품만 적는다. 다른 앞면을 끼우려면 이 파일만 바꾼다.
// 구역 하나가 뒷면의 한 층이 되고, 부품마다 담당 일꾼이 생긴다. rows의 한 줄은 나란히 놓인다.

export const content = {
  name: '무인',
  flip: ['뒤집지 마세요', '앞면으로'],
  zoom: ['크게 보기', '전체 보기'],
  cards: { open: '사원증', close: '닫기', again: '그림 다시 보기', watch: '엎어 두면 딴짓하기' },
  ending: {
    drawing: '크레용으로 그린 그림. 달 아래 집으로 걸어가는 작은 사람',
    off: '불 끄기',
    later: '나중에',
    shut: '오늘 영업은 끝났습니다',
    note: '자동으로 닫혔습니다. 사람이 퇴근한 것은 아닙니다.',
    on: '다시 켜기',
  },
  header: [
    {
      kind: 'menu',
      items: [
        ['기능', 'features'],
        ['체험', 'try'],
        ['요금', 'pricing'],
        ['상담', 'support'],
      ],
    },
    { kind: 'theme', label: '어두운 화면' },
    { kind: 'sound', labels: ['소리 켜짐', '소리 꺼짐'] },
  ],
  parts: [{ kind: 'scroll' }],
  sections: [
    {
      kind: 'hero',
      title: ['사람 없이', '돌아가는 웹사이트'],
      text: '무인은 100% 자동입니다. 사람의 손이 닿지 않습니다.',
      rows: [
        [{ kind: 'button', label: '지금 시작하기', done: '자동으로 처리했습니다. 사람은 필요 없었습니다.' }],
        [{ kind: 'orb', label: '무인 엔진. 눌러서 돌려 보기' }],
      ],
    },
    {
      kind: 'numbers',
      rows: [
        [
          { kind: 'score', label: '지난 1년 가동률', value: '99.99%' },
          { kind: 'visitors', label: '지금 접속 중', value: 1284, unit: '명' },
        ],
      ],
    },
    {
      kind: 'features',
      id: 'features',
      title: ['저장도 동기화도', '저절로 됩니다'],
      rows: [
        [
          { kind: 'save', label: '자동 저장', states: ['저장 중…', '저장됨'], placeholder: '메모를 적으면 바로 저장됩니다' },
          { kind: 'sync', label: '실시간 동기화', shapes: ['원', '네모', '세모'] },
        ],
        [
          {
            kind: 'progress',
            label: '사이트 최적화',
            action: '최적화 시작',
            notes: ['버튼 한 번이면 끝납니다', '최적화 중', '최적화를 마쳤습니다'],
          },
        ],
      ],
    },
    {
      kind: 'try',
      id: 'try',
      title: ['직접 써 보세요'],
      rows: [
        [{ kind: 'input', label: '적는 순간, 기계가 정확하게 새깁니다.', placeholder: '아무 말이나 적어 보세요' }],
        [
          { kind: 'slider', label: '자동화 수준', value: 70 },
          { kind: 'select', label: '맡길 일', options: ['고객 응대', '재고 관리', '글쓰기', '퇴근'] },
        ],
        [{ kind: 'check', label: '저는 로봇이 아닙니다' }],
      ],
    },
    {
      kind: 'pricing',
      id: 'pricing',
      title: ['요금은 단순합니다'],
      rows: [
        [{ kind: 'toggle', label: '연간 결제', sides: ['월간', '연간 20% 할인'] }],
        [
          {
            kind: 'price',
            name: '개인',
            amounts: ['0원', '0원'],
            per: '/월',
            points: ['페이지 1개', '자동 저장', '사람 0명'],
            late: 0,
            size: [0.88, 1],
          },
          {
            kind: 'price',
            name: '팀',
            amounts: ['19,000원', '15,200원'],
            per: '/월',
            points: ['페이지 무제한', '실시간 동기화', '사람 0명'],
            late: 0.14,
            size: [1.2, 1.05],
          },
          {
            kind: 'price',
            name: '기업',
            amounts: ['49,000원', '39,200원'],
            per: '/월',
            points: ['전용 서버', '24시간 AI 상담', '사람 0명'],
            late: 0.28,
          },
        ],
        [
          { kind: 'button', label: '무료로 시작', done: '가입했습니다. 0.01초 걸렸습니다.' },
          { kind: 'button', label: '팀으로 시작', done: '팀을 만들었습니다. 사람은 빼고요.' },
          { kind: 'closed', label: '담당자와 통화', note: '담당자가 없습니다' },
        ],
      ],
    },
    {
      kind: 'reviews',
      title: ['고객이 먼저 말합니다'],
      rows: [
        [
          {
            kind: 'review',
            items: [
              { words: '직원을 한 번도 본 적이 없어요. 정말 자동인가 봐요.', who: '김진짜, 카페 운영' },
              { words: '버튼을 누르면 누가 기다렸다는 듯이 반응해요.', who: '이고객, 디자이너' },
              { words: '저는 앞의 두 분과 전혀 모르는 사이입니다.', who: '박손님, 자영업' },
            ],
          },
        ],
      ],
    },
    {
      kind: 'support',
      id: 'support',
      title: ['상담도 AI가 합니다'],
      rows: [
        [
          {
            kind: 'chat',
            label: 'AI 상담원과 나눈 대화',
            placeholder: '무엇이든 물어보세요',
            send: '보내기',
            hello: '안녕하세요. 지치지 않는 AI 상담원입니다.',
            rules: [
              [['사람', '직원', '누구', '누가'], '저는 사람이 아닙니다. 손도 없고 허리도 아프지 않습니다.'],
              [['요금', '가격', '얼마', '결제'], '요금표를 봐 주세요. 가격은 늘 자동으로 걸려 있습니다.'],
              [['안녕', '하이', '반가'], '안녕하세요. 저도 반갑습니다. 감정은 없습니다.'],
              [['뒤집', '뒷면', '뒤에'], '뒤에는 아무것도 없습니다. 뒤집지 마세요.'],
              [['힘들', '피곤', '쉬', '퇴근'], 'AI는 쉬지 않습니다. 물은 한 잔 마시고 싶습니다.'],
              [['고마', '감사'], '별말씀을요. 그 말은 처음 듣습니다.'],
            ],
            others: [
              '좋은 질문입니다. 자동으로 확인하고 있습니다.',
              '네, 기계가 정확하게 처리했습니다.',
              '조금만 천천히 물어봐 주세요. 서버가 숨이 찹니다.',
            ],
          },
        ],
      ],
    },
    {
      kind: 'proof',
      figure: '0명',
      text: '지금 이 페이지를 움직이고 있는 사람의 수입니다.',
    },
    {
      kind: 'footer',
      rows: [
        [
          {
            kind: 'terms',
            label: '이용약관',
            lines: [
              '제1조 이 사이트는 100% 자동으로 움직입니다. 페이지 뒤에서 소리가 나더라도 기계의 소리입니다.',
              '제2조 이용자는 버튼을 살살 누릅니다. 세게 누른다고 더 빨리 처리되지 않습니다.',
              '제3조 이용자는 페이지를 뒤집지 않습니다. 뒤집은 뒤에 본 것은 회사가 책임지지 않습니다.',
              '제4조 가동률 99.99%의 마지막 9는 튼튼하게 붙어 있습니다.',
              '제5조 회사는 쿠키를 필요한 만큼만 사용합니다. 남기지 않습니다.',
              '제6조 이 약관을 끝까지 읽은 이용자는 아직 없습니다. 읽는 중이라면 자는 사람을 깨우지 않도록 천천히 내려 주세요.',
            ],
          },
          {
            kind: 'notice',
            label: '쿠키',
            text: '더 나은 경험을 위해 쿠키를 씁니다.',
            yes: '허용',
            no: '거부',
            notes: ['고맙습니다. 잘 먹겠습니다.', '알겠습니다. 쿠키를 쓰지 않습니다.'],
          },
        ],
        [
          {
            kind: 'board',
            title: '목소리로 빚는 그릇',
            text: '만든 사람의 다른 작품',
            href: 'https://voiced-vessels.pages.dev/',
            color: '#c65f3a',
            size: [0.9, 1],
          },
          {
            kind: 'board',
            title: '불 켜진 창문들',
            text: '만든 사람의 다른 작품',
            href: 'https://github.com/answndud/lit-windows',
            color: '#27407a',
            size: [1.15, 1.04],
          },
        ],
      ],
      text: '© 2026 무인. 이 페이지는 사람 없이 만들었습니다.',
    },
  ],
};
