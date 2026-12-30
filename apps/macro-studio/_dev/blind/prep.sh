#!/bin/bash
# prep.sh <이름> : 비품 신청을 한 번 녹화하고 한 번 돌려 둔 상태로 만들기 (말뜻을 보는 사람 C 용). 좌표는 1440×900, 업무 브라우저가 처음 뜬 자리 기준
cd "${BLIND_DIR:?}/u/$1" || exit 1; p() { ./pc "$@" >/dev/null; }; T=$(date +%F); D=$(date -d tomorrow +%F)
p click 430 230; p wait 0.6; p click 480 247; p type $T; p click 960 247; p click 860 300; p click 480 289; p type 김하나; p click 960 289; p click 860 342; p click 480 331; p type 20
p click 900 331; p type $D; p click 640 373; p type "정기 보충"; p click 738 421; p wait 1; p key F9; p wait 0.6; p click 434 50; p wait 19; ./pc note "여기까지는 준비" >/dev/null; rm -f shots/*.png
