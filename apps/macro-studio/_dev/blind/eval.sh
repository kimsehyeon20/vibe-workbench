#!/bin/bash
# 평가자 한 명의 가짜 PC 를 새로 켬: BLIND_DIR=<빈 작업 폴더> bash eval.sh <이름> <번호 1~9> <앱 폴더(얼린 사본)> <ready|site=<사이트 폴더>> [계획 JSON]
#   ready = 프로그램이 바탕화면에 있고 켜져 있음 · site=… = 받는 페이지가 브라우저에 열려 있음(설치부터) · 계획 {"4":{"save":"등록"}} = 네 번째 과제부터 [저장] 단추 이름이 바뀜
# 평가자가 만질 것은 $BLIND_DIR/u/<이름>/pc 하나 · 기록 = $BLIND_DIR/box/<이름>/log.jsonl
K=$(cd "$(dirname "$0")" && pwd); B=${BLIND_DIR:?작업 폴더를 BLIND_DIR 로 알려 주세요}; N=$2; PORT=$((7300 + N * 10)); U=$B/u/$1
export BLIND_REC=${BLIND_REC:-$B/out/rec.exe}; [ -f "$BLIND_REC" ] || node "$K/build_rec.mjs" "$3" "$B/out" || exit 1
curl -s -m 5 -X POST http://127.0.0.1:$PORT/quit >/dev/null; sleep 1; mkdir -p "$U/shots" "$B/box"; rm -rf "$B/box/$1" "$B/box/$1.out"; rm -f "$U"/shots/*.png
[ "$4" = ready ] && node "$K/make_box.mjs" "$3" "$B/box/$1" >/dev/null
sed "s/\"+process.env.PCPORT+\"/$PORT/" "$K/pc.sh" > "$U/pc"; chmod +x "$U/pc"
PC_SHOTS=$U/shots PC_PLAN="${5:-{\}}" setsid nohup node "$K/pc.mjs" "$B/box/$1" $N "$3" "$4" > "$B/box/$1.out" 2>&1 &
for i in $(seq 1 60); do grep -q "가짜 PC" "$B/box/$1.out" 2>/dev/null && break; sleep 0.5; done; sleep 5; cat "$B/box/$1.out"
