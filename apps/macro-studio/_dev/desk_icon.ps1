# 개발용: 바탕화면 아이콘(K7) 시험의 대역. 리눅스엔 .lnk 부품이 없어서, 바로 가기를 JSON 파일로 적고 읽음 (바탕화면 = 환경 변수 ICON_DESK)
function DeskDir(){ return [string]$env:ICON_DESK }
function LinkRead([string]$f){ $o = [System.IO.File]::ReadAllText($f) | ConvertFrom-Json; return @{ target = [string]$o.target; key = [int]$o.key } }
function LinkWrite([string]$f, [string]$target, [string]$say, [int]$key){ [System.IO.File]::WriteAllText($f, (@{ target = $target; key = $key; say = $say } | ConvertTo-Json -Compress)) }
function LinkGone([string]$f){ [System.IO.File]::Delete($f) }
