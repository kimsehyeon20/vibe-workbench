# 개발용: 바탕화면 아이콘(K7) 시험의 대역. 리눅스엔 .lnk 부품이 없어서, 바로 가기를 JSON 파일로 적고 읽음 (바탕화면 = 환경 변수 ICON_DESK)
function DeskDir(){ return [string]$env:ICON_DESK }
function LinkRead([string]$f){ $o = [System.IO.File]::ReadAllText($f) | ConvertFrom-Json; return @{ target = [string]$o.target; key = [int]$o.key } }
function LinkWrite([string]$f, [string]$target, [string]$say, [int]$key){ [System.IO.File]::WriteAllText($f, (@{ target = $target; key = $key; say = $say } | ConvertTo-Json -Compress)) }
function LinkGone([string]$f){ [System.IO.File]::Delete($f) }
# ⏰ 저절로 실행(L1) 시험의 대역: 작업 스케줄러 대신 JSON 파일(환경 변수 TASK_FILE). TASK_DENY = 회사 정책으로 막힘
function TaskRead(){ if(-not (Test-Path -LiteralPath $env:TASK_FILE)){ return @() }; return @(([System.IO.File]::ReadAllText($env:TASK_FILE) | ConvertFrom-Json) | ForEach-Object { $_ }) }
function TaskSave($a){ [System.IO.File]::WriteAllText($env:TASK_FILE, (ConvertTo-Json -InputObject @($a) -Depth 5 -Compress)) }
function TaskAll(){ $o = New-Object System.Collections.ArrayList; foreach($t in (TaskRead)){ [void]$o.Add(@{ folder = [string]$t.folder; times = @($t.times); days = [int]$t.days; next = [string]$t.next; args = [string]$t.args }) }; return ,$o.ToArray() }
function TaskPut([string]$folder, [string]$say, [string]$args1, [string]$dir, [string[]]$times, [int]$days){ if(Test-Path -LiteralPath ($env:TASK_FILE + '.deny')){ throw 'Access is denied.' }; TaskSave (@(TaskRead | Where-Object { $_.folder -ne $folder }) + @(@{ folder = $folder; times = $times; days = $days; next = '2030-01-01T08:50'; args = $args1; say = $say; dir = $dir })) }
function TaskGone([string]$folder){ TaskSave @(TaskRead | Where-Object { $_.folder -ne $folder }) }
