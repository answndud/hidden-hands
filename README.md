# 뒤집지 마세요

> 이 웹사이트는 100% 자동입니다. 사람의 손이 닿지 않습니다. (뒤집지 마세요.)

매끈한 회사 「무인」의 페이지를 뒤집으면, 나무 인형 일꾼들이 화면만 한 글자를 두 손으로 받치고, 막대그래프를 줄로 끌어 올리고, 입력창에 적은 글자를 하나씩 던지고 받아 끼우고 있습니다.

화면마다 큰 글자가 하나씩 서 있고, 하루가 갈수록 조금씩 처집니다. 마지막 화면에서 끄면 일꾼들이 퇴근하고, 받칠 사람이 없어진 글자는 모두 눕습니다. 다시 켜면 일꾼이 출근해 하나씩 일으켜 세웁니다. 고치기 전의 페이지는 `old.html`에 남아 있습니다.

## 보는 법

1. 오른쪽 아래의 들뜬 모서리를 누르거나 끌면 뒤집힙니다. Esc나 "못 본 걸로 하기"로 돌아옵니다.
2. 휠, 방향키, 오른쪽의 점으로 화면을 옮깁니다. 뒤집은 채로도 됩니다. 주소 뒤에 `#2`부터 `#5`까지를 붙이면 그 화면부터 열립니다. 그냥 열면 언제나 아침부터입니다.
3. 뒤에서도 파란 단추와 막대와 ㅇ을 만질 수 있습니다. 세 번째 화면에서는 뒤집은 채로 글자를 칠 수 있습니다. 네 번째 화면에서는 더하기와 빼기, 월간과 연간을 누를 수 있습니다. 뒤에서 네 사람이 손을 놓으면 앞면의 0도 그만큼 기웁니다. 마지막 화면은 끄고 나서 뒤집어 보세요. 모두 나가고 나면 글자가 내려앉고, 포개진 파란 획이 "다시 켜기"가 됩니다.
   휴대폰에서는 카메라가 다가가지 않아, 그 화면에서 일하는 사람이 모두 보입니다.
4. 만지고 나서 가만히 두면, 일꾼이 혼자 하는 일을 볼 수 있습니다.
5. 뒤를 보다가 다른 탭에 갔다 오면, 아무도 안 보는 줄 알고 쉬던 일꾼들을 볼 수 있습니다.
6. 앞면 위쪽의 "채용"을 누르거나 없는 주소로 들어오면 `404.html`이 열립니다. 뒤에서 문을 열어 주면 그 일꾼이 첫 장면으로 출근합니다. 뒤집고 바닥이나 파란 문을 눌러 보세요.

## 실행

작업할 때는 빌드 과정이 없습니다. Python 3이 있으면 바로 띄울 수 있습니다.

```bash
npm start             # http://127.0.0.1:4175
```

주소 뒤에 `?perf`를 붙이면 성능 기록 화면이 나옵니다. "10분 돌리기"를 누르면 스스로 뒤집고 누르면서 잽니다. 그래픽 처리 시간은 크롬에서만 나옵니다. 기록은 화면에만 보이고 어디로도 보내지 않습니다.

## 검사

```bash
npm install           # 검사 도구 설치
npm test              # 연기와 방의 계산
npm run test:page     # 실제 화면. Chrome 필요
npm run test:built    # 올릴 파일을 모아, Cloudflare Pages처럼 내보내 검사
npm run test:old      # 고치기 전의 페이지
```

방의 물건이나 빛을 바꾸면 `npm run bake -- opening`이나 `-- stack`(세로 화면의 첫 방), `-- product`, `-- countstack`(세로 화면의 둘째 방), `-- trial`, `-- typestack`(세로 화면의 셋째 방), `-- price`, `-- pricestack`(세로 화면의 넷째 방), `-- night`, `-- moon`(불을 끄고 글자가 내려앉은 뒤), `-- nightstack`, `-- moonstack`(세로 화면의 밤), `-- lost`, `-- loststack`(세로 화면의 404) (코어 하나로 몇 분, 끝에 `16`을 붙이면 거친 시험판이 30초 안팎), three.js의 새 기능을 쓰면 `npm run vendor`를 다시 실행합니다.

## 올리기

`npm run build`가 올릴 파일만 `dist/`에 모읍니다. 설치할 것 없이 Node만 있으면 됩니다. Cloudflare Pages에서 저장소를 연결하고 이렇게 넣습니다.

| 칸 | 값 |
|---|---|
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| 환경 변수 `SKIP_DEPENDENCY_INSTALL` | `1` (검사 도구를 받지 않게) |

`main`에 푸시하면 바로 공개됩니다. 올리지 않을 커밋은 제목을 `[CF-Pages-Skip]`으로 시작합니다. 가짜 회사가 진짜처럼 검색되지 않게 `noindex`를 넣어 두었습니다.

## 소리

소리는 모두 녹음입니다. 녹음이 없는 종류는 다른 녹음의 일부를 빌리거나(`sounds.js`의 `borrow`) 조용히 지나가고, 녹음이 하나도 없으면 소리 단추도 나오지 않습니다.

1. 종류마다 한 파일에 이어서 녹음합니다. 한 번 내고 1~2초 조용히 기다렸다가 다시 냅니다.
2. 아래 이름으로 `recordings/`에 넣습니다(깃에는 올라가지 않습니다). 예: `발소리.m4a`, 더 있으면 `발소리 2.m4a`
3. `npm run sound`를 돌리면 조용한 곳에서 잘라 고르고 크기를 맞춰 `sound/`에 담습니다. 소리마다의 크기는 `src/scene/sounds.js`의 `level`(귀에 들리는 크기, dB)로 정합니다. ffmpeg가 필요합니다.

| 이름 | 횟수 | 내는 법 |
|---|---|---|
| 밀림 | 5 | 두꺼운 책이나 상자를 나무 책상 위에서 한 번에 확 밀기 |
| 넘어짐 | 5 | 나무 도마나 나무 그릇을 나무 바닥에 낮게 떨어뜨리기 |
| 발소리 | 10 | 나무 숟가락 끝으로 도마를 톡. 세기를 조금씩 다르게 |
| 버티기 | 4 | 나무 의자에 체중을 실어 삐걱 |
| 옷 | 4 | 두꺼운 면 옷소매를 한 번 쓱 비비기 |
| 놀람 | 4 | 입으로 짧게 "흡" 들이쉬기. 목소리는 내지 않기 |
| 한숨 | 4 | 길게 "후" 내쉬기. 목소리는 내지 않기 |
| 나무 | 8 | 나무토막이나 도장을 책상에 딱 놓기 |
| 종 | 3 | 작은 종이나 유리컵을 젓가락으로 한 번 치고 울림이 끝날 때까지 |
| 쇠 | 4 | 냄비 뚜껑이나 쇠 숟가락 묶음을 바닥에 덜컹 내려놓기 |
| 종이 | 4 | 벽에 붙인 종이를 떼거나 한 번 접기 |
| 스위치 | 3 | 벽의 전등 스위치 딸깍 |
| 바탕 | 1분 | 아무 소리도 내지 않고 방의 공기만 |

## 폴더

| 위치 | 내용 |
|---|---|
| `src/scene/main.js` | 화면을 옮기고, 뒤집고, 카메라를 움직임 |
| `src/scene/letters.js`, `letters-front.js` | 큰 글자 "무인"의 획마다 자리와 크기, 흔들림. 앞면의 HTML과 뒷면의 방이 함께 읽는다 |
| `src/scene/off-letters.js` | 큰 글자 "끔"의 획마다 자리와 크기, 모두 나간 뒤 내려앉는 움직임 |
| `src/scene/fallen.js` | 모두 떠난 뒤에 큰 글자가 누워 있는 자리. 누운 가게의 앞면과, 다시 켠 아침에 일으켜 세우는 연기가 함께 쓴다 |
| `src/scene/product-letters.js` | 큰 글자 "1204"의 숫자판, 막대, 단추의 자리와 크기 |
| `src/scene/trial-letters.js` | 방문자가 친 말을 세우는 글자판, ㅡ와 ㅇ, ㅁ의 자리와 크기, 뒤에서 사람이 서는 자리 |
| `src/scene/price-letters.js` | 큰 글자 "0"과 요금판, 더하기와 빼기의 자리와 크기, 0이 구르는 계산, 뒤에서 사람이 서는 자리 |
| `src/scene/opening.js`, `product.js`, `trial.js`, `price.js`, `off.js` | 장면마다의 방과 빛. `stack.js`와 `countstack.js`는 세로 화면에서 위아래로 쌓은 첫 방과 둘째 방, `typestack.js`는 셋째 방, `pricestack.js`는 넷째 방. `night.js`, `moon.js`, `nightstack.js`, `moonstack.js`는 `off.js`의 방을 등불과 달빛으로 구울 때 쓰는 이름 |
| `src/scene/timber.js` | 큰 글자의 뒤를 나무로 짓는 법. "무인"과 "끔"이 함께 쓴다 |
| `src/scene/*-page.js`, `*-props.js` | 장면마다의 앞면과, 뒷면에서 움직이는 물건 |
| `src/scene/shell.js` | 방들이 함께 쓰는 벽과 종이의 크기 |
| `src/scene/shapes.js` | 방을 이루는 조각과 빛 그림의 자리 나누기 |
| `src/scene/hero.js`, `crew.js`, `trial-crew.js`, `union.js`, `homeward.js` | 장면마다의 연기 |
| `src/scene/lost-letters.js`, `lost.js`, `loststack.js`, `lost-page.js`, `lost-props.js`, `wanderer.js` | 없는 주소(`404.html`)의 큰 글자 "문"의 치수, 방, 도르래로 오르내리는 파란 ㅁ, 지도를 거꾸로 든("곰") 길 잃은 일꾼. 정적 호스팅은 대개 이 파일을 저절로 쓴다 |
| `src/scene/slack.js` | 다른 탭에 갔다 왔을 때의 연기 |
| `src/scene/bag.js` | 여러 장면에 나오는 주인공의 가방과 도시락 |
| `src/scene/troupe.js` | 여럿이 나오는 장면이 함께 쓰는 손과 걸음 |
| `src/scene/figure.js`, `surfaces.js`, `paper.js` | 나무 인형, 재료의 무늬, 앞면의 글자가 비치는 종이 |
| `src/scene/stage.js` | 뒷면 그리기 |
| `figure.html`, `src/scene/figure-view.js` | 주인공만 돌려 보는 확인 화면 |
| `src/scene/perf.js` | 성능 기록 화면 |
| `src/scene/sound.js`, `sounds.js` | 소리 틀기와 소리의 종류. 어느 몸짓에 어느 소리인지는 `*-page.js`의 `voices` |
| `tools/sound.js`, `sound/` | 녹음을 자르고 다듬는 도구와 그 결과 |
| `tools/bake.js`, `light/` | 튕긴 빛을 미리 계산하는 도구와 그 결과 |
| `tools/build.js` | 올릴 파일을 `dist/`에 모으는 도구 |
| `src/worker/body.js`, `moves.js` | 몸의 계산과 몸짓 |
| `src/sheet.js`, `src/flip.js`, `src/watch.js` | 한 장으로 도는 계산, 뒤집는 손짓, 마우스와 손가락과 키보드 |
| `src/` 의 나머지, `old.html`, `old.css` | 고치기 전의 페이지. 다음 장면에 쓸 연기가 들어 있음 |

## 출처

- [three.js](https://threejs.org): MIT 라이선스 ([전문](vendor/three-LICENSE))
- [Pretendard](https://github.com/orioncactus/pretendard) 1.3.9의 가장 굵은 글꼴(`vendor/Pretendard-Black.woff2`, 800KB): SIL Open Font License 1.1 ([전문](vendor/Pretendard-LICENSE)). 큰 글자 "1204"와 방문자가 친 말에 쓴다
