# 개발용: 녹화 → 손으로 고치기 → 실행, 녹화 때와 다른 형편에서 재생, 다른 프로그램. run.ps1 -Half b 가 human.ps1(도움 함수) 다음에 불러 씀. 만지는 것은 모두 진짜 마우스·키보드
function App(){ return (Win '매크로 설계소') }
function Fore(){   # 프로그램 창을 맨 앞으로 (사람이 작업 표시줄에서 누르듯)
  if((Front) -eq '매크로 설계소'){ return }; try { (App).SetFocus() } catch {}; Start-Sleep -Milliseconds 500; if((Front) -eq '매크로 설계소'){ return }
  $o = $null; if((App).TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$o)){ $was = [string]$o.Current.WindowVisualState; $o.SetWindowVisualState('Minimized'); Start-Sleep -Milliseconds 600; $o.SetWindowVisualState($(if($was -eq 'Maximized'){ $was } else { 'Normal' })); Start-Sleep 1 }; if((Front) -ne '매크로 설계소'){ Write-Host ("  [앞 창] " + (Front)) } }
function Raise($w){   # 그 창을 맨 앞으로 (SetFocus 를 안 받는 때가 있어, 안 되면 내렸다 올림)
  $h = [int64]$w.Current.NativeWindowHandle; foreach($k in 1..3){
    if([int64][Hand]::GetForegroundWindow() -eq $h){ return }; $o = $null
    if($k -eq 1){ try { $w.SetFocus() } catch {} } elseif($w.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$o)){ $was = [string]$o.Current.WindowVisualState; $o.SetWindowVisualState('Minimized'); Start-Sleep -Milliseconds 600; $o.SetWindowVisualState($(if($was -eq 'Maximized'){ $was } else { 'Normal' })) }
    Start-Sleep -Milliseconds 700 }
  if([int64][Hand]::GetForegroundWindow() -ne $h){ Write-Host ("  [앞으로 못 옴] " + $w.Current.Name + " · 앞 창 '" + (Front) + "'") } }
function StepsOf(){ return @((Ws).loops[-1].steps | Where-Object { $_.type -ne 'wait' -and $_.type -ne 'scene' }) }
function Brief(){ return (@(StepsOf | ForEach-Object { $(if($_.off){ '(끔)' }) + $(if($_.act -eq 'set'){ $(if($_.name){ $_.name } else { '#' + $_.aid }) + '←' + $_.value } elseif($_.type -eq 'webclick'){ $_.name } elseif($_.type -eq 'text'){ '"' + $_.text + '"' } elseif($_.type -eq 'hotkey'){ $_.preset + $_.combo } else { $_.type }) }) -join ' · ') }
function Row([string]$like){ return (Until { $b = Part (App) "*$like*할 일 더 보기" 'Button'; if($b){ if($b.Current.IsOffscreen){ $o = $null; if($b.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern, [ref]$o)){ $o.ScrollIntoView(); Start-Sleep -Milliseconds 400 } }; if(-not $b.Current.IsOffscreen){ $b } } } 10) }
function RowAt([string]$like){ $b = Row $like; if(-not $b){ throw "줄이 안 보임: $like" }; $q0 = $b.Current.BoundingRectangle; return @([int]($q0.X - 250), [int]($q0.Y + $q0.Height / 2), [int]$q0.X) }
function Menu([string]$like, [string]$item){   # 줄 우클릭 → 고르기
  Fore; $a = RowAt $like; [Hand]::Right($a[0], $a[1]); $m = Until { Part (App) "$item*" 'MenuItem' } 6; Ok $m "'$like' 줄 우클릭 → [$item]"; if($m){ Mid $m } else { [Hand]::Key(0x1B) }; Start-Sleep -Milliseconds 500 }
function Same([string]$want, [string]$say){ $x = Until { $y = Brief; if($y -eq $want){ $y } } 8; if(-not $x){ $x = Brief }; Ok ($x -eq $want) "$say`n     목록 $x$(if($x -ne $want){ "`n     바람 $want" })" }
function Pg(){ $e = Id $ed 'log'; return ((@($e.Current.Name) + @($e.FindAll($TS::Descendants, $all) | ForEach-Object { $_.Current.Name })) -join '') }
function Play([string]$say, [scriptblock]$go, [string]$want, [switch]$Whole){   # 돌리고 끝난 뒤 쪽에 담긴 것을 봄
  $re = '=== (끝까지|멈춤|끝냄|오류)[^\r\n]*'; $c0 = Count $dir $re; & $go; $e = Until { if((Count $dir $re) -gt $c0){ @([regex]::Matches((LogText $dir), $re))[-1].Value } } $(if($Lang -eq 'py'){ 300 } else { 150 })
  if($e -notlike '=== 끝까지*'){ Tail $dir 25; try { Look $say } catch {}; [Hand]::Key(0x78); Start-Sleep 4 }; Ok ($e -like '=== 끝까지*') "$say → $e"; $x = Pg; Ok ($x -like "*$want*") "$say → 화면: $x$(if($x -notlike "*$want*"){ "`n     바람 $want"; Tail $dir 30 })"; Shot 'edit-run'; if($Whole -and $e -like '=== 끝까지*'){ Home } else { Start-Sleep 2 } }
function Again([string]$say, [string]$want){ Inv (Id $ed 'reset'); Start-Sleep -Milliseconds 500; Play $say { Ok (Push '▶ 실행') '[▶ 실행]' } $want -Whole }
function Win2([string]$cls){ foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -eq $cls){ return $w } } }
function Off(){ if([Ime]::On()){ [Hand]::Key(0x15) } }
$stop = { param($why) Ok $false ('시험이 멈춤: ' + $why.Exception.Message + ' @' + $why.InvocationInfo.ScriptLineNumber); Shot 'stop'; [Hand]::Key(0x78); Start-Sleep 4 }

if($part -match '7'){ try {
  Write-Host '④-7 녹화한 것을 손으로 고쳐 실행: 값 · 끄기 · 지우고 되돌리기 · 차례 · 중간에 녹화 끼우기 · 여기까지 · 이것만 · 복제'
  $ed = NewEdge (([Uri](Join-Path $PSScriptRoot 'edit.html')).AbsoluteUri) '고치기 시험*'; Ok $ed '시험 쪽을 새 창으로'; [void](Until { Seen (Id $ed 'add') } 30)
  NewRoom '고치기'; $dir = [string](Ws).loops[-1].folder; RecOn
  Mid (Id $ed 'nm'); Off; Typ 'abc'; Mid (Id $ed 'dp'); $o = Until { Pop '2 인사팀' } 8; if($o){ Mid $o } else { [Hand]::Key(0x32); [Hand]::Key(0x0D) }
  Mid (Id $ed 'am'); Typ '1000'; Mid (Id $ed 'ur'); Mid (Id $ed 'mm'); Off; Typ 'memo'; Mid (Id $ed 'add'); $hand = Pg; $one = 'abc/2 인사팀/1000//1/memo'; Ok ($hand -like "*담은 것 $one |*") "손으로 한 결과: $hand"; RecOff '고치기'
  Same '성명←abc · 부서←2 인사팀 · 금액←1000 · 긴급←1 · 비고←memo · 담기' '녹화된 차례'
  Again '그대로 재생' "담은 것 $one |"
  # 값 고치기: 줄을 누르고 → 넣을 값 → 저장
  Fore; $a = RowAt "'금액' 칸"; [Hand]::Click($a[0], $a[1]); $e = Until { $x = Part (App) '넣을 값*' 'Edit'; if(Seen $x){ $x } } 8; Ok $e "'금액' 줄을 누르면 고치는 칸이 열림"; Shot 'edit-sheet'; Mid $e; [Hand]::Hold(0x11, 0x41); Typ '2500'; Ok (Push '저장') '[저장]'
  Same '성명←abc · 부서←2 인사팀 · 금액←2500 · 긴급←1 · 비고←memo · 담기' '값 고치기'
  Menu "'긴급'" '잠깐 끄기'; Same '성명←abc · 부서←2 인사팀 · 금액←2500 · (끔)긴급←1 · 비고←memo · 담기' '끄기'
  Menu "'비고' 칸" '지우기'; Same '성명←abc · 부서←2 인사팀 · 금액←2500 · (끔)긴급←1 · 담기' '지우기'
  $u = Id (App) 'undo'; Ok (Seen $u) '[↶ 되돌리기]가 보임'; Mid $u; Same '성명←abc · 부서←2 인사팀 · 금액←2500 · (끔)긴급←1 · 비고←memo · 담기' '되돌리기'
  foreach($k in 1..3){ if((Brief) -like '*비고←memo · (끔)긴급*'){ break }; Menu "'비고' 칸" '위로'; Start-Sleep -Milliseconds 700 }; Same '성명←abc · 부서←2 인사팀 · 금액←2500 · 비고←memo · (끔)긴급←1 · 담기' '위로'
  # 번호를 잡고 끌기: 비고를 부서 위로
  Fore; $b = Row "'비고' 칸"; $rw = [System.Windows.Automation.TreeWalker]::RawViewWalker; $up = $b; while($up -and $up.Current.BoundingRectangle.Width -lt 400){ $up = $rw.GetParent($up) }; $q0 = $up.Current.BoundingRectangle; $t0 = RowAt "'부서'"; $a = RowAt "'비고' 칸"
  Write-Host "  [줄] $q0 → 부서 줄 y $($t0[1])"; [Hand]::Drag([int]($q0.X + 24), $a[1], [int]($q0.X + 30), ($t0[1] - 14)); Shot 'edit-drag'; Same '성명←abc · 비고←memo · 부서←2 인사팀 · 금액←2500 · (끔)긴급←1 · 담기' '번호를 잡고 끌어 차례 바꾸기'
  Again '고친 것을 실행' '담은 것 abc/2 인사팀/2500//0/memo |'
  # 중간에 녹화 끼우기
  Inv (Id $ed 'reset'); $n0 = @((Ws).loops[-1].steps).Count; RecOn { Menu "'금액' 칸" '이 뒤에 녹화해 넣기' }; Mid (Id $ed 'rf'); Off; Typ 'x1'; Start-Sleep 1; [Hand]::Key(0x78); Ok (Until { @((Ws).loops[-1].steps).Count -gt $n0 } 40) '끼울 녹화가 들어옴'
  Same '성명←abc · 비고←memo · 부서←2 인사팀 · 금액←2500 · 참조←x1 · (끔)긴급←1 · 담기' '금액 바로 뒤에 들어감'; Write-Host ('  [모든 동작] ' + (@((Ws).loops[-1].steps | ForEach-Object { $_.type }) -join ','))
  Again '끼운 것까지 실행' '담은 것 abc/2 인사팀/2500/x1/0/memo |'
  # 일부만
  Inv (Id $ed 'reset'); Start-Sleep -Milliseconds 500; Play '처음부터 여기까지(금액)' { Menu "'금액' 칸" '처음부터 여기까지' } '담은 것 없음 | 지금 abc/2 인사팀/2500//0/memo'
  Play '이 동작만(담기)' { Menu "'담기'" '이 동작만 해 보기' } '1건 | 담은 것 abc/2 인사팀/2500//0/memo |'
  # 👀 어디인지 보기: 안 누르고 그 자리에 빨간 동그라미(지름 120~300 의 작은 창)가 잠깐
  $c0 = Count $dir '=== 끝까지'; $p0 = Pg; Menu "'담기'" '어디인지 보기'
  $g = Until { foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ $r = $w.Current.BoundingRectangle; if($w.Current.ClassName -like 'WindowsForms10*' -and $r.Width -ge 100 -and $r.Width -le 320 -and [Math]::Abs($r.Width - $r.Height) -lt 4){ return "$([int]($r.X + $r.Width / 2)),$([int]($r.Y + $r.Height / 2)) 지름 $([int]$r.Width)" } } } 60
  Shot 'look-ring'; Ok $g "빨간 동그라미가 뜸: $g"; Ok (Until { (Count $dir '=== 끝까지') -gt $c0 } 30) '보기가 끝남'; Ok ((Pg) -eq $p0) '누르지는 않음'
  Menu "'담기'" '복제'; Same '성명←abc · 비고←memo · 부서←2 인사팀 · 금액←2500 · 참조←x1 · (끔)긴급←1 · 담기 · 담기' '복제'
  Again '복제한 것까지 실행' '2건 | 담은 것 abc/2 인사팀/2500/x1/0/memo ; ///'
  $rm = (Ws).loops[-1]; Write-Host ('  [작업방] ' + $rm.name)

  Write-Host '④-8 녹화 때와 다른 형편에서 재생: 창 자리·크기 · 배율 125% · 화면 개편 · 다른 창에 가려짐'
  $want = '2건 | 담은 것 abc/2 인사팀/2500/x1/0/memo ; ///'; $tr = $ed.GetCurrentPattern([System.Windows.Automation.TransformPattern]::Pattern); $o = $null; if($ed.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$o)){ $o.SetWindowVisualState('Normal') }
  $w0 = $ed.Current.BoundingRectangle; $tr.Move(700, 260); $tr.Resize(760, 620); Start-Sleep 1; Write-Host "  [창] $w0 → $($ed.Current.BoundingRectangle)"; Again '창을 옮기고 줄인 뒤' $want
  Raise $ed; Start-Sleep -Milliseconds 400; [Hand]::Hold(0x11, 0xBB); [Hand]::Hold(0x11, 0xBB); Start-Sleep 1; Shot 'zoom'; Write-Host "  [배율] 담기 단추 $((Id $ed 'add').Current.BoundingRectangle)"; Again '배율을 키운 뒤' $want
  Raise $ed; Start-Sleep -Milliseconds 400; [Hand]::Hold(0x11, 0x30); $tr.Move(40, 40); $tr.Resize(1100, 860); Start-Sleep 1; Inv (Id $ed 'mode'); Start-Sleep -Milliseconds 500; Shot 'relayout'; Again '회사 화면이 개편된 뒤 (칸 차례·자리가 바뀜)' $want
  $cv = Start-Process notepad.exe -PassThru; $nw = Until { foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -like '*Notepad*'){ return $w } } } 20; if($nw){ $t2 = $nw.GetCurrentPattern([System.Windows.Automation.TransformPattern]::Pattern); $t2.Move(0, 0); $t2.Resize(1300, 950); Start-Sleep 1 }; Shot 'covered'; Again '다른 창이 앞을 덮고 있을 때' $want
  if($nw){ & taskkill /PID $nw.Current.ProcessId /T /F 2>$null | Out-Null }
} catch { & $stop $_ } }

if($part -match '8'){ try {
  Write-Host '④-9 탐색기: 이름 바꾸기 · 새 폴더 · 복사해서 폴더 안에 붙여넣기'
  $xd = Join-Path $env:PUBLIC 'rectest'; function Fresh(){ if(Test-Path -LiteralPath $xd){ Remove-Item -LiteralPath $xd -Recurse -Force }; [void](New-Item -ItemType Directory -Path $xd); foreach($k in 'alpha', 'beta', 'gamma'){ [System.IO.File]::WriteAllText((Join-Path $xd "$k.txt"), $k) } }
  function Tree(){ return (@(Get-ChildItem -LiteralPath $xd -Recurse | Sort-Object FullName | ForEach-Object { $_.FullName.Substring($xd.Length + 1) }) -join ' · ') }
  function Exp(){ foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -eq 'CabinetWClass' -and $w.Current.Name -like 'rectest*'){ return $w } } }
  function Item([string]$like){ return (Until { foreach($t in 'ListItem', 'DataItem'){ $x = Part (Exp) $like $t; if(Seen $x){ return $x } } } 10) }
  Fresh; Start-Process explorer.exe -ArgumentList ('"' + $xd + '"'); Ok (Until { Exp } 30) '탐색기 창이 뜸'; Start-Sleep 2; $i = Item 'alpha*'; Ok $i ('파일이 보임: ' + $(if($i){ $i.Current.Name + ' ' + $i.Current.ControlType.ProgrammaticName + ' ' + $i.Current.BoundingRectangle }))
  if($i){ $r = $i.Current.BoundingRectangle; $h = $AE::FromPoint((New-Object System.Windows.Point(($r.X + 60), ($r.Y + $r.Height / 2)))); Write-Host ('  [자리에 보이는 것] ' + $h.Current.ControlType.ProgrammaticName + " '" + $h.Current.Name + "' = '" + (Val $h) + "'") }
  NewRoom '탐색기'; $dir = [string](Ws).loops[-1].folder; RecOn
  function Tap($e, [switch]$Two){ $r = $e.Current.BoundingRectangle; $x = [int]($r.X + 60); $y = [int]($r.Y + $r.Height / 2); if($Two){ [Hand]::Twice($x, $y) } else { [Hand]::Click($x, $y) } }
  Tap (Item 'alpha*'); [Hand]::Key(0x71); Start-Sleep -Milliseconds 600; Off; Typ 'first'; [Hand]::Key(0x0D); [void](Until { Test-Path -LiteralPath (Join-Path $xd 'first.txt') } 8); Write-Host '  한 일 1. alpha 를 F2 로 first 로'
  [Hand]::Chord(0x11, 0x10, 0x4E); [void](Until { @(Get-ChildItem -LiteralPath $xd -Directory).Count } 8); Start-Sleep 1; Off; Typ 'box'; [Hand]::Key(0x0D); [void](Until { Test-Path -LiteralPath (Join-Path $xd 'box') } 8); Start-Sleep 1; Write-Host '  한 일 2. Ctrl+Shift+N 으로 새 폴더 box'
  Tap (Item 'beta*'); [Hand]::Hold(0x11, 0x43); Start-Sleep -Milliseconds 400; Tap (Item 'box*') -Two; Start-Sleep 2; [Hand]::Hold(0x11, 0x56); [void](Until { Test-Path -LiteralPath (Join-Path $xd 'box\beta.txt') } 8); Start-Sleep 1; Write-Host '  한 일 3. beta 를 복사해 box 를 두 번 눌러 열고 붙여넣기'; Shot 'explorer-hand'
  $hand = Tree; Ok ($hand -match 'first\.txt' -and $hand -match 'box\\beta\.txt') "손으로 한 결과: $hand"; RecOff '탐색기'
  foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -eq 'CabinetWClass'){ $w.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).Close() } }; Start-Sleep 1; Fresh; Start-Process explorer.exe -ArgumentList ('"' + $xd + '"'); [void](Until { Exp } 30); Start-Sleep 2; [System.Windows.Forms.Clipboard]::Clear()
  Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = RunEnd $dir 120; if($e -notlike '=== 끝까지*'){ [Hand]::Key(0x78); Start-Sleep 4 } else { Tail $dir 30 }; Start-Sleep 1; Shot 'explorer-replay'; Ok ($e -like '=== 끝까지*') "끝까지: $e"; $x = Tree; Ok ($x -eq $hand) "폴더가 손으로 한 것과 같음: $x"
  foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -eq 'CabinetWClass'){ $w.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).Close() } }
} catch { & $stop $_ } }

if($part -match '9'){ try {
  Write-Host '④-10 두 프로그램 오가기: 웹에서 복사 → 메모장에 붙이기 → 다시 웹에 치기 → 담기'
  if(-not $ed){ $ed = NewEdge (([Uri](Join-Path $PSScriptRoot 'edit.html')).AbsoluteUri) '고치기 시험*' }; if($ed.Current.IsOffscreen){ Raise $ed }; Inv (Id $ed 'reset')
  function Place($w, [int]$x, [int]$y, [int]$a, [int]$b){ $o = $null; if($w.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$o)){ $o.SetWindowVisualState('Normal') }; $t = $w.GetCurrentPattern([System.Windows.Automation.TransformPattern]::Pattern); $t.Move($x, $y); $t.Resize($a, $b) }
  function Note2(){ $was = @(Get-Process notepad -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }); Start-Process notepad.exe; return (Until { foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -like '*Notepad*' -and $was -notcontains $w.Current.ProcessId){ return $w } } } 20) }
  function NoteText($w){ foreach($t in 'Document', 'Edit'){ foreach($e in $w.FindAll($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::$t)))){ $o = $null; if($e.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$o)){ return ($o.DocumentRange.GetText(200) -replace '[\r\n]+', '⏎').TrimEnd('⏎') } } }; return '?' }
  $np = Note2; Ok $np '메모장이 뜸'; Place $np 1000 60 800 700; Place $ed 40 40 900 800; Start-Sleep 1; NewRoom '두 프로그램'; $dir = [string](Ws).loops[-1].folder; RecOn
  Mid (Id $ed 'nm'); Off; Typ 'copyme'; [Hand]::Hold(0x11, 0x41); [Hand]::Hold(0x11, 0x43); Start-Sleep -Milliseconds 300; Mid $np; [Hand]::Hold(0x11, 0x56); [Hand]::Key(0x0D); Off; Typ 'line2'; Start-Sleep -Milliseconds 300; Mid (Id $ed 'mm'); Off; Typ 'back'; Mid (Id $ed 'add')
  $hw = Pg; $hn = NoteText $np; Ok ($hw -like '*담은 것 copyme////0/back |*' -and $hn -eq 'copyme⏎line2') "손으로 한 결과: 웹 $hw · 메모장 $hn"; Shot 'two-hand'; RecOff '두 프로그램'
  foreach($k in '나란히', '메모장이 웹 뒤에 가려진 채'){
    & taskkill /PID $np.Current.ProcessId /T /F 2>$null | Out-Null; Start-Sleep 1; $np = Note2; Place $np 1000 60 800 700; Inv (Id $ed 'reset'); [System.Windows.Forms.Clipboard]::Clear(); if($k -ne '나란히'){ Place $ed 0 0 1850 1000; Raise $ed; Start-Sleep 1 }
    $c0 = Count $dir '=== (끝까지|멈춤|끝냄|오류)'; Ok (Push '▶ 실행') "[▶ 실행] — $k"; $e = Until { if((Count $dir '=== (끝까지|멈춤|끝냄|오류)') -gt $c0){ @([regex]::Matches((LogText $dir), '=== (끝까지|멈춤|끝냄|오류)[^\r\n]*'))[-1].Value } } 120; Shot 'two-replay'
    if($e -notlike '=== 끝까지*'){ Tail $dir 25; try { Look $k } catch {}; [Hand]::Key(0x78); Start-Sleep 4 }; Ok ($e -like '=== 끝까지*') "$k → $e"; $w2 = Pg; $n2 = NoteText $np; Ok ($w2 -eq $hw) "$k → 웹: $w2"; Ok ($n2 -eq $hn) "$k → 메모장: $n2"
  }
  & taskkill /PID $np.Current.ProcessId /T /F 2>$null | Out-Null
} catch { & $stop $_ } }

if($part -match '0'){ try {
  Write-Host '④-11 웹 쪽 안에서 일하며 단축키 섞어 쓰기: 글자 고르기 · 새로고침 · 뒤로 · 찾기 · 주소창 · 새 탭 · 창 붙이기 · 바탕화면 · 창 바꾸기 · 실행창 · 탐색기'
  if(-not [Console]::NumberLock){ [Hand]::Key(0x90) }; Write-Host ('  [NumLock] ' + [Console]::NumberLock)   # 회사 PC 처럼 켠 채로
  foreach($x in @(Get-Process notepad, charmap -ErrorAction SilentlyContinue)){ & taskkill /PID $x.Id /T /F 2>$null | Out-Null }
  $ks = NewEdge (([Uri](Join-Path $PSScriptRoot 'keys.html')).AbsoluteUri) '단축키 시험*'; Ok $ks '시험 쪽을 새 창으로'; [void](Until { Seen (Id $ks 'count') } 30); $wp = [System.Windows.Automation.WindowPattern]::Pattern; $ks.GetCurrentPattern($wp).SetWindowVisualState('Normal')
  function Kp(){ $e = Until { Id $ks 'log' } 5; if(-not $e){ return '?' }; return ((@($e.Current.Name) + @($e.FindAll($TS::Descendants, $all) | ForEach-Object { $_.Current.Name })) -join '') }
  function Nt(){ foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -like '*Notepad*'){ foreach($t in 'Document', 'Edit'){ foreach($e in $w.FindAll($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::$t)))){ $o = $null; if($e.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$o)){ return ($o.DocumentRange.GetText(200) -replace '[\r\n]+', '⏎').TrimEnd('⏎') } } } } }; return '(메모장 없음)' }
  function Ready(){   # 녹화 앞과 재생 앞을 같게: 메모장은 새로, 웹 쪽은 처음으로·원래 크기로·맨 앞으로
    foreach($x in @(Get-Process notepad, charmap -ErrorAction SilentlyContinue)){ & taskkill /PID $x.Id /T /F 2>$null | Out-Null }; foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -eq 'CabinetWClass'){ $w.GetCurrentPattern($wp).Close() } }
    Start-Sleep 1; Start-Process notepad.exe; [void](Until { @(Get-Process notepad).Count } 10); Start-Sleep 1; $ks.GetCurrentPattern($wp).SetWindowVisualState('Normal'); $t = $ks.GetCurrentPattern([System.Windows.Automation.TransformPattern]::Pattern); $t.Move(200, 60); $t.Resize(1400, 900); Raise $ks; Start-Sleep 1; Inv (Id $ks 'reset'); [System.Windows.Forms.Clipboard]::Clear(); Start-Sleep -Milliseconds 500 }
  # 웹 창이 '항상 위'가 되는 순간을 잡음 (매크로가 남의 창을 항상 위로 바꾸면 그 뒤로 다른 창이 다 가려짐)
  if(-not ('Tp' -as [type])){ Add-Type 'using System; using System.Text; using System.Runtime.InteropServices; public class Tp { [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i); [DllImport("user32.dll")] static extern IntPtr GetTopWindow(IntPtr h); [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder b, int n); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder b, int n);
    public static bool On(IntPtr h) { return (GetWindowLong(h, -20) & 8) != 0; }
    public static string List() { StringBuilder o = new StringBuilder(); int n = 0; for (IntPtr h = GetTopWindow(IntPtr.Zero); h != IntPtr.Zero && n < 14; h = GetWindow(h, 2)) { if (!IsWindowVisible(h)) continue; n++; StringBuilder t = new StringBuilder(60), c = new StringBuilder(60); GetWindowText(h, t, 60); GetClassName(h, c, 60); o.Append("\n      " + (On(h) ? "[위] " : "     ") + c + " " + t); } return o.ToString(); } }' }
  $script:topWas = $false; function Tops([string]$at){ try { $t = [Tp]::On([IntPtr]$ks.Current.NativeWindowHandle) } catch { return }; if($t -ne $script:topWas){ $script:topWas = $t; Write-Host ('  ' + [DateTime]::Now.ToString('HH:mm:ss.f') + " [웹 창 항상 위: $t] $at" + [Tp]::List()) } }
  function Did([string]$say){ Tops $say; Write-Host "  한 일: $say → $(Kp) · 앞 창 '$(Front)'" }
  function AltTo([string]$cls){   # 바로 앞에 쓰던 창이 그 창이 되게 해 두고 Alt+Tab 한 번 (Alt+Tab 목록은 쓴 차례라 밖에서 셀 수 없음)
    foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.Name -ne '' -and $w.Current.ClassName -like $cls){ Raise $w; Raise $ks; Start-Sleep 1; [Hand]::Tabs(1); return } }; Write-Host "  (Alt+Tab 으로 갈 창이 없음: $cls)" }
  function Cnt(){ $b = Until { $x = Id $ks 'count'; if(Seen $x){ $x } } 8; if($b){ Mid $b } else { Write-Host '  (세기 단추가 안 보임)' } }
  Ready; NewRoom '단축키'; $dir = [string](Ws).loops[-1].folder; RecOn
  Mid (Id $ks 'a'); Off; Typ 'abc def'; [Hand]::Chord(0x11, 0x10, 0x25); [Hand]::Hold(0x11, 0x58); [Hand]::Key(0x09); [Hand]::Hold(0x11, 0x56); Start-Sleep -Milliseconds 300; Did 'Ctrl+Shift+← 로 골라 잘라내고 Tab, 붙여넣기'
  Mid (Id $ks 'm'); Off; Typ 'one'; [Hand]::Key(0x0D); Typ 'two'; [Hand]::Hold(0x10, 0x24); [Hand]::Hold(0x11, 0x43); [Hand]::Key(0x23); [Hand]::Hold(0x11, 0x56); Start-Sleep -Milliseconds 300; Did 'Shift+Home 으로 골라 복사, End, 붙여넣기'
  [Hand]::Hold(0x11, 0x5A); Start-Sleep -Milliseconds 300; Did 'Ctrl+Z'; [Hand]::Hold(0x11, 0x59); Start-Sleep -Milliseconds 300; Did 'Ctrl+Y'
  Cnt; [Hand]::Key(0x74); Start-Sleep 2; Did 'F5 새로고침'
  Mid (Id $ks 'link'); [void](Until { Seen (Id $ks 'second') } 8); Mid (Id $ks 'second'); [Hand]::Hold(0x12, 0x25); [void](Until { Seen (Id $ks 'count') } 8); Start-Sleep 1; Did '링크로 둘째 쪽 → 단추 → Alt+← 뒤로'
  [Hand]::Hold(0x11, 0x46); Start-Sleep -Milliseconds 700; Off; Typ 'zz'; [Hand]::Key(0x1B); Start-Sleep -Milliseconds 500; Cnt; Did 'Ctrl+F 찾기 → zz → Esc → 세기'
  [Hand]::Hold(0x11, 0x4C); [Hand]::Hold(0x11, 0x43); Start-Sleep -Milliseconds 300; [Hand]::Hold(0x11, 0x54); Start-Sleep 1; [Hand]::Hold(0x11, 0x56); [Hand]::Key(0x0D); Start-Sleep 3; Cnt; Did 'Ctrl+L·Ctrl+C 로 주소 복사 → Ctrl+T 새 탭 → 붙여넣고 Enter → 세기'
  [Hand]::Hold(0x11, 0x57); Start-Sleep 1; Cnt; Did 'Ctrl+W 탭 닫기 → 세기'
  [Hand]::Hold(0x5B, 0x25); Start-Sleep 2; [Hand]::Key(0x1B); Start-Sleep -Milliseconds 500; Cnt; Did 'Win+← 창 붙이기 → Esc → 세기'
  [Hand]::Hold(0x5B, 0x26); Start-Sleep 1; [Hand]::Hold(0x5B, 0x26); Start-Sleep 1; Cnt; Did 'Win+↑ 두 번 → 세기'
  [Hand]::Hold(0x5B, 0x44); Start-Sleep 2; Did 'Win+D'; [Hand]::Hold(0x5B, 0x44); Start-Sleep 2; Did 'Win+D 다시'; Cnt; Did '세기'
  $rw = Win '동작 녹화 — 매크로 설계소'; Ok ($rw -and $rw.Current.BoundingRectangle.Height -gt 100) "Win+D 뒤에도 녹화 창이 다시 보임: $($rw.Current.BoundingRectangle)"
  AltTo '*Notepad*'; Did 'Alt+Tab 으로 메모장'; Off; Typ 'note1'; Start-Sleep -Milliseconds 300; [Hand]::Tabs(1); Did "Alt+Tab 다시 (메모장: $(Nt))"; Cnt; Did '세기'
  $ourW = Win '매크로 설계소'; if($ourW){ Raise $ourW; Start-Sleep 1; Off; Typ 'zq'; Did '우리 프로그램 창에서 zq (적히면 안 됨)'; Raise $ks; Start-Sleep 1; Cnt; Did '세기' } else { Write-Host '  (프로그램 창을 못 찾음)' }
  [Hand]::Hold(0x5B, 0x52); Start-Sleep 2; Off; Typ 'charmap'; [Hand]::Key(0x0D); [void](Until { @(Get-Process charmap -ErrorAction SilentlyContinue).Count } 10); [void](Until { (Front) -match '문자표|Character Map' } 10); Start-Sleep 1; Did 'Win+R → charmap → Enter'
  [Hand]::Hold(0x12, 0x73); Start-Sleep 1; Did "Alt+F4 (문자표 $(@(Get-Process charmap -ErrorAction SilentlyContinue).Count)개)"; [Hand]::Hold(0x5B, 0x45); [void](Until { Win2 'CabinetWClass' } 10); Start-Sleep 2; Did 'Win+E'; [Hand]::Hold(0x12, 0x73); Start-Sleep 2; Did 'Alt+F4'; Cnt; Did '세기'
  $hw = Kp; $hn = Nt; Ok ($hw -match '이름 abc / 부서명 def / 메모 one⏎twotwo$' -and $hn -eq 'note1') "손으로 한 결과: $hw · 메모장 $hn"; Shot 'keys-hand'; RecOff '단축키'; Ready
  Ok (-not @(StepsOf | Where-Object { [string]$_.text -match 'zq' }).Count) '우리 프로그램 창에서 친 것은 안 적힘'
  $c0 = Count $dir '=== (끝까지|멈춤|끝냄|오류)'; Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = Until { Tops '재생 중'; if((Count $dir '=== (끝까지|멈춤|끝냄|오류)') -gt $c0){ @([regex]::Matches((LogText $dir), '=== (끝까지|멈춤|끝냄|오류)[^\r\n]*'))[-1].Value } } 240; Shot 'keys-replay'
  if($e -notlike '=== 끝까지*'){ Tail $dir 60; try { Look '단축키' } catch {}; [Hand]::Key(0x78); Start-Sleep 4 } else { Tail $dir 80 }; Ok ($e -like '=== 끝까지*') "끝까지: $e"; $x = Kp; $n = Nt
  Ok ($x -eq $hw) "웹 쪽이 손으로 한 것과 같음: $x"; Ok ($n -eq $hn) "메모장도 같음: $n"; Ok (@(Get-Process charmap -ErrorAction SilentlyContinue).Count -eq 0 -and -not (Win2 'CabinetWClass')) '연 창(문자표·탐색기)이 다 닫힘'; Tops '재생 뒤'; Ok (-not $script:topWas) "매크로가 웹 창을 '항상 위'로 바꾸지 않음"
} catch { & $stop $_ } }

if($part -match '1'){ try {
  Write-Host '④-12 이름 없는 그림판에서 누르기·끌기·휠 + 달력 두 가지 → 창을 옮기고 줄여도 같은 결과 · 메모장 글 끌어서 고르기'
  $pt = NewEdge (([Uri](Join-Path $PSScriptRoot 'paint.html')).AbsoluteUri) '그림판 시험*'; Ok $pt '시험 쪽을 새 창으로'; [void](Until { Seen (Id $pt 'reset') } 30)
  function PPlace($w, [int]$x, [int]$y, [int]$a, [int]$b){ $o = $null; if($w.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$o)){ $o.SetWindowVisualState('Normal') }; $t = $w.GetCurrentPattern([System.Windows.Automation.TransformPattern]::Pattern); $t.Move($x, $y); $t.Resize($a, $b); Start-Sleep -Milliseconds 800 }
  function PLog(){ $e = Until { Id $pt 'log' } 5; if(-not $e){ return '?' }; return ((@($e.Current.Name) + @($e.FindAll($TS::Descendants, $all) | ForEach-Object { $_.Current.Name })) -join '') }
  function PEdit($w){ foreach($t in 'Document', 'Edit'){ foreach($e in $w.FindAll($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::$t)))){ $o = $null; if($e.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$o)){ return $e } } } }
  function PText(){ $e = PEdit $script:pn; $o = $null; if($e -and $e.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$o)){ return ($o.DocumentRange.GetText(200) -replace '[\r\n]+', '/').TrimEnd('/') }; return '(메모장 없음)' }
  $pf = Join-Path $env:PUBLIC 'pt.txt'
  function PNote([int]$x, [int]$y, [int]$a, [int]$b){ foreach($q in @(Get-Process notepad -ErrorAction SilentlyContinue)){ & taskkill /PID $q.Id /T /F 2>$null | Out-Null }; Start-Sleep 1; [System.IO.File]::WriteAllText($pf, "apple banana`r`nsecond line"); Start-Process notepad.exe -ArgumentList ('"' + $pf + '"'); $script:pn = Until { foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -like '*Notepad*'){ return $w } } } 20; Start-Sleep 1; PPlace $script:pn $x $y $a $b }
  PNote 1000 100 700 500; PPlace $pt 60 60 900 760; Raise $pt; Inv (Id $pt 'reset'); Start-Sleep -Milliseconds 400; NewRoom '그림판'; $dir = [string](Ws).loops[-1].folder; RecOn; if((Front) -notlike '그림판*'){ Raise $pt }
  $lg = (Id $pt 'log').Current.BoundingRectangle; $cx = [int]$lg.X + 1; $rs = (Id $pt 'd1').Current.BoundingRectangle; $cy = [int]($rs.Y - 4 - 302 - 3); Write-Host "  [그림판] 왼쪽 위 어림 $cx,$cy · 창 $($pt.Current.BoundingRectangle)"
  [Hand]::Click(($cx + 240), ($cy + 80)); Start-Sleep -Milliseconds 900; Write-Host "  한 일 1. B 누르기 → $(PLog)"
  [Hand]::Drag(($cx + 80), ($cy + 80), ($cx + 200), ($cy + 200)); Start-Sleep -Milliseconds 900; Write-Host "  한 일 2. A 를 끌어 옮기기 → $(PLog)"
  [Hand]::SetCursorPos(($cx + 400), ($cy + 200)); Start-Sleep -Milliseconds 300; [Hand]::Wheel(-120); [Hand]::Wheel(-120); [Hand]::Wheel(-120); Start-Sleep -Milliseconds 900; Write-Host "  한 일 3. 휠 세 칸 → $(PLog)"
  Mid (Id $pt 'd1'); [void](Until { Seen (Id $pt 'next') } 5); Mid (Id $pt 'next'); Start-Sleep -Milliseconds 700; Mid (Id $pt 'day15'); Start-Sleep 1; Write-Host "  한 일 4. 달력에서 다음 달 15일 → $(PLog)"
  $d2 = (Id $pt 'd2').Current.BoundingRectangle; [Hand]::Click([int]($d2.X + $d2.Width - 14), [int]($d2.Y + $d2.Height / 2)); Start-Sleep 1; Shot 'paint-datepop'; $day = $null
  $day = Until { foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -like 'Chrome_WidgetWin_*' -and $w.Current.Name -ne '매크로 설계소'){ foreach($e in $w.FindAll($TS::Descendants, $all)){ try { if($e.Current.Name -match '(^|\D)20일|\b20, 20\d\d|20 \w+ 20\d\d' -and (Seen $e)){ return $e } } catch {} } } } } 6
  if($day){ Write-Host "  [브라우저 달력의 날] $($day.Current.ControlType.ProgrammaticName) '$($day.Current.Name)' $($day.Current.BoundingRectangle)"; Mid $day; Start-Sleep 1 } else { Write-Host '  (브라우저 달력의 날을 못 찾음 → 닫음)'; [Hand]::Key(0x1B) }; Write-Host "  한 일 5. 브라우저가 그린 달력에서 20일 → $(PLog)"
  $ne = (PEdit $script:pn).Current.BoundingRectangle; [Hand]::Drag([int]($ne.X + 5), [int]($ne.Y + 12), [int]($ne.X + 5), [int]($ne.Y + 34)); Start-Sleep -Milliseconds 500; Off; Typ 'x'; Start-Sleep -Milliseconds 500; Write-Host "  한 일 6. 메모장 첫 줄을 끌어서 고르고 x → $(PText)"
  $hw = PLog; $hn = PText; Ok ($hw -like 'A5,5×0 B6,2×1 C10,2×0 휠3 2026-12-15 *' -and $hn -like 'x*second line' -and $hn -notlike '*apple*') "손으로 한 결과: $hw · 메모장 $hn"; Shot 'paint-hand'; RecOff '그림판'
  $st = @((Ws).loops[-1].steps | Where-Object { $_.at }); foreach($s in $st){ Write-Host ('  [자리의 창] ' + $s.type + ' ' + (ConvertTo-Json $s.at -Compress -Depth 5)) }; Ok (@($st | Where-Object { $_.type -eq 'drag' }).Count -eq 2 -and @($st | Where-Object { $_.type -eq 'move' }).Count -ge 1) "끌기 둘·휠 앞의 옮기기에 창이 적힘: $(@($st | ForEach-Object { $_.type }) -join ' ')"
  Ok (@((Ws).loops[-1].steps | Where-Object { $_.act -eq 'set' -and $_.value -eq '2026-12-15' }).Count -eq 1) '달력으로 고른 날짜는 값 한 줄로 적힘'
  foreach($k in '녹화한 그대로', '창을 옮긴 뒤', '창을 줄이고 메모장은 키운 뒤', '두 창이 겹쳐 뒤의 것이 가려진 채'){
    if($k -eq '녹화한 그대로'){ PNote 1000 100 700 500; PPlace $pt 60 60 900 760 } elseif($k -eq '창을 옮긴 뒤'){ PNote 60 380 700 500; PPlace $pt 900 160 900 760 } elseif($k -like '창을 줄이고*'){ PNote 1000 40 850 800; PPlace $pt 20 120 760 640 } else { PNote 200 160 700 500; PPlace $pt 120 100 900 760 }
    Inv (Id $pt 'reset'); Raise $pt; Start-Sleep -Milliseconds 500; $c0 = Count $dir '=== (끝까지|멈춤|끝냄|오류)'; Ok (Push '▶ 실행') "[▶ 실행] — $k"; $e = Until { if((Count $dir '=== (끝까지|멈춤|끝냄|오류)') -gt $c0){ @([regex]::Matches((LogText $dir), '=== (끝까지|멈춤|끝냄|오류)[^\r\n]*'))[-1].Value } } 150; Shot 'paint-replay'
    if($e -notlike '=== 끝까지*'){ Tail $dir 25; try { Look $k } catch {}; [Hand]::Key(0x78); Start-Sleep 4 } else { Tail $dir 14 }; Ok ($e -like '=== 끝까지*') "$k → $e"; $x = PLog; $n = PText; Ok ($x -eq $hw) "$k → 그림판: $x"; Ok ($n -eq $hn) "$k → 메모장: $n"
  }
  # 녹화한 창이 없으면 아무 데나 끌지 않고 물음 → 창이 뜬 뒤 다시 → 이어감
  PPlace $pt 60 60 900 760; Inv (Id $pt 'reset'); foreach($q in @(Get-Process notepad -ErrorAction SilentlyContinue)){ & taskkill /PID $q.Id /T /F 2>$null | Out-Null }; Raise $pt; $c0 = Count $dir '=== (끝까지|멈춤|끝냄|오류)'; $c1 = Count $dir '창이 없'; Ok (Push '▶ 실행') '[▶ 실행] — 메모장이 없는 채'
  $a = Until { (Count $dir '창이 없') -gt $c1 } 120; Ok $a '창이 없으면 누르지 않고 물음'; Tail $dir 4
  # 🔔 윈도우 알림: 뜬 창 / 작업 표시줄 옆 아이콘. 견줌 = 로봇이 똑같은 방법으로 직접 띄운 것 (이것도 안 보이면 이 윈도우가 안 띄우는 것)
  function Toast([string]$has){ foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -eq 'Windows.UI.Core.CoreWindow' -and $w.Current.Name -match '알림|notification'){ $s = @($w.FindAll($TS::Descendants, $all) | ForEach-Object { $_.Current.Name }) -join ' | '; if($s -like $has){ return $s } } } }
  function Tray([string]$has){ foreach($c in 'Shell_TrayWnd', 'NotifyIconOverflowWindow', 'TopLevelWindowForOverflowXamlIsland'){ $w = $AE::RootElement.FindFirst($TS::Children, (New-Object System.Windows.Automation.PropertyCondition $AE::ClassNameProperty, $c)); if($w){ foreach($e in $w.FindAll($TS::Descendants, $all)){ if($e.Current.Name -like $has){ return "$c '$($e.Current.Name)'" } } } } }
  function TrayReg([string]$has){ return (@(Get-ChildItem 'HKCU:\Control Panel\NotifyIconSettings' -ErrorAction SilentlyContinue | ForEach-Object { Get-ItemProperty $_.PSPath } | Where-Object { $_.InitialTooltip -like $has } | ForEach-Object { "'$($_.InitialTooltip)' ($(Split-Path -Leaf ([string]$_.ExecutablePath)))" }) -join ', ') }   # 윈도우가 적어 두는 아이콘 목록: 화면에 안 보여도 등록됐는지
  $bell = Until { Toast '*검은 창*' } 6; Write-Host ('  [윈도우 알림] 뜬 창: ' + $(if($bell){ $bell } else { '안 보임' }) + ' · 아이콘: ' + (Tray '매크로 그림판*') + ' · 등록: ' + (TrayReg '매크로 *'))
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $n = New-Object System.Windows.Forms.NotifyIcon; $n.Icon = [System.Drawing.SystemIcons]::Warning; $n.Text = '견줌아이콘'; $n.Visible = $true; $n.ShowBalloonTip(30000, '견줌', '견줌글', 'Warning')
  $bell = Until { [System.Windows.Forms.Application]::DoEvents(); Toast '*견줌글*' } 6; Write-Host ('  [윈도우 알림 견줌] 뜬 창: ' + $(if($bell){ $bell } else { '안 보임' }) + ' · 아이콘: ' + (Tray '견줌아이콘*') + ' · 등록: ' + (TrayReg '견줌아이콘*') + ' · 윈도우 ' + [Environment]::OSVersion.Version + ' · 알림 설정: ' + (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications' -ErrorAction SilentlyContinue).ToastEnabled + ' · ' + (@(Get-Service 'Wpn*' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name)=$($_.Status)" }) -join ' ')); $n.Dispose(); Shot 'paint-gone'; if($a){ PNote 900 100 700 500; [Hand]::Key(0x77) }; $e = Until { if((Count $dir '=== (끝까지|멈춤|끝냄|오류)') -gt $c0){ @([regex]::Matches((LogText $dir), '=== (끝까지|멈춤|끝냄|오류)[^\r\n]*'))[-1].Value } } 90
  if($e -notlike '=== 끝까지*'){ Tail $dir 25; [Hand]::Key(0x78); Start-Sleep 4 }; Ok ($e -like '=== 끝까지*' -and (PText) -eq $hn) "창을 띄우고 F8 → $e · 메모장 $(PText)"
  foreach($q in @(Get-Process notepad -ErrorAction SilentlyContinue)){ & taskkill /PID $q.Id /T /F 2>$null | Out-Null }; $pt.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).Close()
} catch { & $stop $_ } }

if($part -match '2'){ try {
  Write-Host '④-13 🚦 파일이 생기면 저절로: 새 파일을 열어 글자를 넣고 저장 → 저를 다시 안 부름 · 쓰는 중이면 기다림 · F9 로 건너뜀 · 창이 뜨면 · 끄기'
  $wd = Join-Path $env:PUBLIC 'watch box'; [void](New-Item -ItemType Directory -Force -Path $wd); $f0 = Join-Path $env:PUBLIC 'w0.txt'; [System.IO.File]::WriteAllText($f0, 'zero'); [System.IO.File]::WriteAllText((Join-Path $wd 'old.txt'), 'old')
  function Note2([string]$f){ $n = [System.IO.Path]::GetFileNameWithoutExtension($f); Start-Process -FilePath notepad.exe -ArgumentList ('"' + $f + '"'); return (Until { foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -like '*Notepad*' -and $w.Current.Name.Contains($n)){ return $w } } } 20) }
  function Put2([string]$id, [string]$t){ $e = Until { $x = Id (App) $id; if(Seen $x){ $x } } 10; Set-Clipboard -Value $t; Mid $e; [Hand]::Hold(0x11, 0x41); [Hand]::Hold(0x11, 0x56); Start-Sleep 1 }
  function Say2(){ $e = Id (App) 'when-say'; return ((@($e.Current.Name) + @($e.FindAll($TS::Descendants, $all) | ForEach-Object { $_.Current.Name })) -join '') }
  function Auto2(){ return (Count $dir '\[저절로\]') }
  function Open2(){ Fore; $r = (Part (App) '▶ 실행' 'Button').Current.BoundingRectangle; [Hand]::Right([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2)); $i = Until { Part (App) '*파일·창이 생기면*' 'MenuItem' } 8
    if(-not $i){ Shot 'no-menu'; Write-Host ("  [메뉴가 안 뜸] ▶ 실행 $r · 앞 창 '" + (Front) + "' · 그 자리의 것 '" + $AE::FromPoint((New-Object System.Windows.Point(($r.X + $r.Width / 2), ($r.Y + $r.Height / 2)))).Current.Name + "' · 메뉴 " + ((Names (App) '실행|메뉴|다시|복사' | Select-Object -First 12) -join ' / ')); [Hand]::Right([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2)); $i = Until { Part (App) '*파일·창이 생기면*' 'MenuItem' } 8; Write-Host ('  [한 번 더 누르니] ' + $(if($i){ '뜸' } else { '안 뜸' })) }
    Ok $i '[▶ 실행] 우클릭 → 🚦 파일·창이 생기면'; Mid $i; Ok (Until { Id (App) 'when-say' } 10) '대화상자' }
  Fore; [Hand]::Key(0x78); Start-Sleep 2; Ok (Until { Part (App) '+ 새 작업방' 'Button' } 6) '프로그램 창에서 F9 를 눌러도 엣지의 읽기 화면으로 안 바뀜'; Shot 'f9'
  $n0 = Note2 $f0; Ok $n0 '메모장'; NewRoom '지켜보기'; $dir = [string](Ws).loops[-1].folder; RecOn; if((Front) -notlike 'w0*'){ Raise $n0 }; Start-Sleep 3; Off; $now = Get-Date; $d1 = '{0}/{1:00}/01' -f $now.Year, $now.Month; $d2 = '{0}-{1:00}-{2:00}' -f $now.Year, $now.Month, $now.Day; $dayW = "ok$d1 $d2 "
  foreach($c in $dayW.ToCharArray()){ if($c -eq '/'){ [Hand]::Key(0xBF) } elseif($c -eq '-'){ [Hand]::Key(0xBD) } else { Typ ([string]$c) } }; Start-Sleep 1; [Hand]::Hold(0x11, 0x53); Start-Sleep 1; RecOff '지켜보기' -Days
  # 📅 녹화한 날짜 둘을 실행하는 날로: 녹화가 끝나면 저절로 뜨는 창 → 고른 그대로 [바꾸기]
  Ok (Until { Part (App) '나중에' 'Button' } 10) '녹화가 끝나니 날짜를 묻는 창이 뜸'; Shot 'days'; Ok (Push '바꾸기') '날짜 창의 [바꾸기]'; $s = Until { $x = @((Ws).loops[-1].steps | Where-Object { $_.type -eq 'setvar' -and $_.from -eq 'date' }); if($x.Count){ ,$x } } 20; $tx = @((Ws).loops[-1].steps | Where-Object { $_.type -eq 'text' })[0].text
  Ok ($tx -match '^ok\{[^}]+\} \{[^}]+\} $') ("날짜 자리에 변수: '$tx' ← " + (@($s | ForEach-Object { "$($_.name)=$($_.dateBase)$($_.dateOffset)/$($_.datePart)" }) -join ' · '))
  Open2; Start-Sleep 1; Write-Host ('  [처음 폴더] ' + (Id (App) 'watch-dir').GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value); Put2 'watch-dir' $wd; Put2 'watch-pat' '*.txt'; $s = Until { $x = Say2; if($x -like '*old.txt*'){ $x } } 10; Ok $s "적은 대로 살펴봄: $(Say2)"
  $b = Until { Part (App) '맨 앞에*' 'Button' } 6; Mid $b; Start-Sleep 1; Ok (Push '켜기') '[켜기]'; $w = Until { (Ws).loops[-1].watch } 40; Ok ($w -and $w.dir -eq $wd -and $w.pat -eq '*.txt') ('켜짐: ' + (ConvertTo-Json $w -Compress)); Write-Host ('  [동작] ' + (@((Ws).loops[-1].steps | ForEach-Object { $_.type + $(if($_.url){ '=' + $_.url }) }) -join ' · ')); Start-Sleep 7; Ok ((Auto2) -eq 0) '이미 있던 파일은 안 함'
  # 새 파일 → 열고, 글자를 넣고, 저장
  $f1 = Join-Path $wd '새것 [1].txt'; $c0 = Count $dir '=== (끝까지|멈춤)'; [System.IO.File]::WriteAllText($f1, 'abc'); $e = Until { if((Count $dir '=== (끝까지|멈춤)') -gt $c0){ @([regex]::Matches((LogText $dir), '=== (끝까지|멈춤)[^\r\n]*'))[-1].Value } } $(if($Lang -eq 'py'){ 300 } else { 120 }); Shot 'watch-run'
  Tail $dir 14; Ok ($e -like '=== 끝까지*') "새 파일이 생기니 저절로 → $e"; if($e -notlike '=== 끝까지*'){ [Hand]::Key(0x78); Start-Sleep 4 }; Ok ((LogText $dir) -match '\[저절로\] 새 파일이 생김: 새것 \[1\]\.txt') '까닭이 기록에 남음'; Ok ([System.IO.File]::ReadAllText($f1) -eq ($dayW + 'abc')) "그 파일에 글자와 셈한 날짜가 들어감: $([System.IO.File]::ReadAllText($f1))"
  Start-Sleep 14; Ok ((Auto2) -eq 1) "매크로가 고쳐 저장한 것으로 저를 다시 부르지 않음 ($(Auto2)번)"
  # 천천히 쓰는 파일: 가운데에서 7초 멈칫해도(두 번 볼 동안 크기가 같음) 아직 열어 둔 파일이라 기다리고, 다 쓴 뒤에 시작. 15초 넘게 조용하면 시작하는 것이 맞으니 가장 길게 쉰 때도 잼. 시작 전에 F9 = 이번엔 안 함
  $f2 = Join-Path $wd 'slow.txt'; $fs = New-Object System.IO.FileStream $f2, 'Create', 'Write', 'ReadWrite'; $gap = 0.0; $last = $null; foreach($k in 1..6){ $x = [System.Text.Encoding]::ASCII.GetBytes('x' * 2000); if($last){ $gap = [Math]::Max($gap, ((Get-Date) - $last).TotalSeconds) }; $fs.Write($x, 0, $x.Length); $fs.Flush(); $last = Get-Date; Start-Sleep $(if($k -eq 3){ 7 } else { 2 }) }; $n = Auto2; $gap = [Math]::Max($gap, ((Get-Date) - $last).TotalSeconds); $fs.Dispose(); $t1 = Get-Date; Ok ($n -eq 1 -or $gap -gt 14) ('쓰는 동안은 기다림 (가장 길게 쉰 때 {0:0.0}초, 시작 {1}번)' -f $gap, $n)
  Ok (Until { (Auto2) -eq 2 } 20) '다 쓰니 시작'; Start-Sleep 2; Shot 'watch-count'; [Hand]::Key(0x78); Ok (Until { (LogText $dir) -match '종료\(F9\) — 시작 전에' } 8) '10초 안에 F9 = 이번엔 안 함'; Start-Sleep 9; Ok ((Auto2) -eq 2) '건너뛴 파일은 다시 안 함'
  # 창이 뜨면
  Open2; Mid (Until { Part (App) '*창이 뜨면' 'Button' } 6); Put2 'watch-title' 'gyeoljae'; $s = Until { $x = Say2; if($x -like '*그런 창이 없어요*'){ $x } } 10; Ok $s "창: $(Say2)"; Ok (Push '바꾸기') '[바꾸기]'; Ok (Until { (Ws).loops[-1].watch.kind -eq 'win' } 20) '창으로 바뀜'; Start-Sleep 5
  $f3 = Join-Path $env:PUBLIC 'gyeoljae 1.txt'; [System.IO.File]::WriteAllText($f3, 'x'); [void](Note2 $f3); Ok (Until { (LogText $dir) -match '\[저절로\] 창이 뜸: .*gyeoljae' } 20) '창이 뜨니 시작'; Start-Sleep 2; [Hand]::Key(0x78); Start-Sleep 4; Ok ((Auto2) -eq 3) "모두 세 번: $(Auto2)"
  Open2; Ok (Push '끄기') '[끄기]'; Ok (Until { -not (Ws).loops[-1].watch } 20) '꺼짐'; Shot 'watch-off'
  foreach($q in @(Get-Process notepad -ErrorAction SilentlyContinue)){ & taskkill /PID $q.Id /T /F 2>$null | Out-Null }
} catch { & $stop $_ } }
