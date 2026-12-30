#!/bin/bash
# prep.sh <이름> <번호> : 비품 신청을 한 번 녹화하고 한 번 돌려 둔 상태로 만들기 (이어받은 사람용). 업무 페이지의 좌표는 1440×900, 브라우저가 처음 뜬 자리 기준
cd "${BLIND_DIR:?}/u/$1" || exit 1; p() { ./pc "$@" >/dev/null; }; T=$(date +%F); D=$(date -d tomorrow +%F); A=http://127.0.0.1:$((7300 + $2 * 10)); s() { curl -s -m 60 $A/press -d "{\"sel\":\"$1\",\"wait\":${2:-20}}"; echo " $1"; }
s "[data-desk=rec]"; p wait 1.5; p click 480 247; p type $T; p click 960 247; p click 860 300; p click 480 289; p type 김하나; p click 960 289; p click 860 342; p click 480 331; p type 20
p click 900 331; p type $D; p click 640 373; p type "정기 보충"; p click 738 421; p wait 1.5; p key F9
s ".day-box [data-a=no]" 15; s "[data-desk=run]"; s ".run-box [data-a=run]" 8; p wait 22; ./pc note "여기까지는 준비" >/dev/null; rm -f shots/*.png
