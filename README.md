# 뒤집지 마세요

> 이 웹사이트는 100% 자동입니다. 사람의 손이 닿지 않습니다. (뒤집지 마세요.)

매끈한 회사 「무인」의 첫 화면을 뒤집으면, 나무 인형 일꾼 한 명이 그 단추를 등으로 받치고 있습니다.

지금은 대대적으로 고쳐 만드는 중입니다. **첫 장면만** 새로 만들었고, 고치기 전의 전체 페이지는 `old.html`에 남아 있습니다.

## 보는 법

1. 오른쪽 아래의 들뜬 모서리를 누르거나 끌면 뒤집힙니다. Esc나 "못 본 걸로 하기"로 돌아옵니다.
2. 뒤에서도 파란 단추를 가리키고 누를 수 있습니다.
3. 누르고 나서 가만히 두면, 일꾼이 혼자 하는 일을 볼 수 있습니다.

## 실행

작업할 때는 빌드 과정이 없습니다. Python 3이 있으면 바로 띄울 수 있습니다.

```bash
npm start             # http://127.0.0.1:4175
```

주소 뒤에 `?perf`를 붙이면 성능 기록 화면이 나옵니다. "10분 돌리기"를 누르면 스스로 뒤집고 누르면서 잽니다. 기록은 화면에만 보이고 어디로도 보내지 않습니다.

## 검사

```bash
npm install           # 검사 도구 설치
npm test              # 연기와 방의 계산
npm run test:page     # 실제 화면. Chrome 필요
npm run test:old      # 고치기 전의 페이지
```

방의 물건이나 빛을 바꾸면 `npm run bake`(코어 하나로 몇 분, `-- 16`을 붙이면 거친 시험판이 30초 안팎), three.js의 새 기능을 쓰면 `npm run vendor`를 다시 실행합니다.

## 폴더

| 위치 | 내용 |
|---|---|
| `src/scene/main.js` | 앞면과 뒷면을 잇고, 뒤집고, 카메라를 움직임 |
| `src/scene/opening.js` | 첫 장면의 방과 빛 |
| `src/scene/shapes.js` | 방을 이루는 조각과 빛 그림의 자리 나누기 |
| `src/scene/hero.js` | 주인공의 연기 |
| `src/scene/figure.js`, `surfaces.js`, `paper.js` | 나무 인형, 재료의 무늬, 앞면의 글자가 비치는 종이 |
| `src/scene/stage.js` | 뒷면 그리기 |
| `figure.html`, `src/scene/figure-view.js` | 주인공만 돌려 보는 확인 화면 |
| `src/scene/perf.js` | 성능 기록 화면 |
| `tools/bake.js`, `light/` | 튕긴 빛을 미리 계산하는 도구와 그 결과 |
| `src/worker/body.js`, `moves.js` | 몸의 계산과 몸짓 |
| `src/sheet.js`, `src/flip.js`, `src/watch.js` | 한 장으로 도는 계산, 뒤집는 손짓, 마우스와 손가락과 키보드 |
| `src/` 의 나머지, `old.html`, `old.css` | 고치기 전의 페이지. 다음 장면에 쓸 연기가 들어 있음 |

## 출처

- [three.js](https://threejs.org): MIT 라이선스 ([전문](vendor/three-LICENSE))
