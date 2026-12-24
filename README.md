# 뒤집지 마세요

> 이 웹사이트는 100% 자동입니다. 사람의 손이 닿지 않습니다. (뒤집지 마세요.)

매끈한 회사 「무인」의 페이지를 뒤집으면, 나무 인형 일꾼들이 단추를 등으로 받치고, 막대그래프를 줄로 끌어 올리고, 입력창에 적은 글자를 하나씩 던지고 받아 끼우고 있습니다.

지금은 대대적으로 고쳐 만드는 중입니다. **첫 화면, 운영 화면, 써 보는 화면, 요금 화면, 끄는 화면**의 다섯 장면을 새로 만들었고, 이제 하나로 이어 다듬을 차례입니다. 고치기 전의 전체 페이지는 `old.html`에 남아 있습니다.

## 보는 법

1. 오른쪽 아래의 들뜬 모서리를 누르거나 끌면 뒤집힙니다. Esc나 "못 본 걸로 하기"로 돌아옵니다.
2. 휠, 방향키, 오른쪽의 점으로 화면을 옮깁니다. 뒤집은 채로도 됩니다. 주소 뒤에 `#2`부터 `#5`까지를 붙이면 그 화면부터 열립니다. 그냥 열면 언제나 아침부터입니다.
3. 뒤에서도 파란 단추와 막대와 손잡이를 만질 수 있습니다. 세 번째 화면에서는 뒤집은 채로 글자를 칠 수 있습니다. 네 번째 화면에서는 요금판과 사람 수를 적은 바퀴를 누를 수 있습니다. 마지막 화면은 끄고 나서 뒤집어 보세요. 뒤집어 볼 때까지 일꾼들이 기다립니다.
4. 만지고 나서 가만히 두면, 일꾼이 혼자 하는 일을 볼 수 있습니다.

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

방의 물건이나 빛을 바꾸면 `npm run bake -- opening`이나 `-- product`, `-- trial`, `-- price`, `-- night`, `-- moon`(코어 하나로 몇 분, 끝에 `16`을 붙이면 거친 시험판이 30초 안팎), three.js의 새 기능을 쓰면 `npm run vendor`를 다시 실행합니다.

## 폴더

| 위치 | 내용 |
|---|---|
| `src/scene/main.js` | 화면을 옮기고, 뒤집고, 카메라를 움직임 |
| `src/scene/opening.js`, `product.js`, `trial.js`, `price.js`, `night.js` | 장면마다의 방과 빛. `moon.js`는 불을 끈 뒤의 달빛 |
| `src/scene/*-page.js`, `*-props.js` | 장면마다의 앞면과, 뒷면에서 움직이는 물건 |
| `src/scene/shell.js` | 방들이 함께 쓰는 벽과 종이의 크기 |
| `src/scene/shapes.js` | 방을 이루는 조각과 빛 그림의 자리 나누기 |
| `src/scene/hero.js`, `crew.js`, `trial-crew.js`, `union.js`, `homeward.js` | 장면마다의 연기 |
| `src/scene/bag.js` | 여러 장면에 나오는 주인공의 가방과 도시락 |
| `src/scene/troupe.js` | 여럿이 나오는 장면이 함께 쓰는 손과 걸음 |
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
