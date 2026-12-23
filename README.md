# 뒤집지 마세요

사람 없이 돌아가는 매끈한 웹페이지. 뒤집으면 손톱만 한 나무 인형 일꾼들이 그 페이지를 손으로 굴리고 있습니다.

만드는 중입니다. 지금은 단추, 입력창, 스크롤과 그 뒤의 일꾼 다섯 명이 있습니다. 오른쪽 아래의 들뜬 모서리를 누르거나 끌면, 또는 맨 아래에서 계속 내리면 뒤집힙니다.

## 실행

작업할 때는 빌드 과정이 없습니다. Python 3이 있으면 바로 띄울 수 있습니다.

```bash
npm start             # http://127.0.0.1:4175
```

## 검사

```bash
npm install           # 검사 도구 설치
npm test              # 연기 계산
npm run test:page     # 실제 화면. Chrome 필요
```

three.js의 새 기능을 쓰거나 버전을 올리면 `npm run vendor`를 다시 실행합니다.

## 폴더

| 위치 | 내용 |
|---|---|
| `src/content.js` | 앞면의 글과 부품. 앞면을 갈아 끼울 때 바꾸는 파일 |
| `src/parts/` | 부품 세트. 부품마다 앞모습과 뒷면의 연기가 한 벌 |
| `src/worker/` | 어느 부품이든 함께 쓰는 일꾼: 몸의 계산, 나무 인형, 재료 |
| `src/watch.js` | 마우스, 손가락, 키보드를 같은 사건으로 바꿈 |
| `src/front.js`, `src/back.js` | 앞면 짓기, 뒷면의 무대 |
| `src/sheet.js`, `src/flip.js` | 앞뒤가 한 장으로 도는 계산, 뒤집는 손짓 |
| `src/sound.js` | 그 자리에서 만드는 소리 |
| `tests/` | 자동 검사 |

## 출처

- [three.js](https://threejs.org): MIT 라이선스 ([전문](vendor/three-LICENSE))
