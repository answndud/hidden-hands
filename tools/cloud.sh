#!/bin/sh
# 클라우드(리눅스) 세션에서 한 번 돌린다: sh tools/cloud.sh
# 검사 도구, Chromium, 한글 글꼴을 갖춘다. 막히는 곳이 있어도 끝까지 가고, 마지막에 무엇이 빠졌는지 말한다.
cd "$(dirname "$0")/.." || exit 1
as() { if [ "$(id -u)" = 0 ]; then "$@"; else sudo -n "$@"; fi; }
npm ci || missing="$missing npm-패키지"
fc-list :lang=ko 2>/dev/null | grep -q . || { as apt-get update -qq; as apt-get install -y -qq fontconfig fonts-noto-cjk; }
fc-list :lang=ko 2>/dev/null | grep -q . || missing="$missing 한글-글꼴"
npx playwright install --with-deps chromium || npx playwright install chromium || missing="$missing Chromium"
[ -z "$missing" ] && echo "준비 끝" || { echo "빠진 것:$missing"; exit 1; }
