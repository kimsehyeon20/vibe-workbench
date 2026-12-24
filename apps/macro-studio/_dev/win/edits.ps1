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
  function Did([string]$say){ Write-Host "  한 일: $say → $(Kp) · 앞 창 '$(Front)'" }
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
  $c0 = Count $dir '=== (끝까지|멈춤|끝냄|오류)'; Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = Until { if((Count $dir '=== (끝까지|멈춤|끝냄|오류)') -gt $c0){ @([regex]::Matches((LogText $dir), '=== (끝까지|멈춤|끝냄|오류)[^\r\n]*'))[-1].Value } } 240; Shot 'keys-replay'
  if($e -notlike '=== 끝까지*'){ Tail $dir 60; try { Look '단축키' } catch {}; [Hand]::Key(0x78); Start-Sleep 4 } else { Tail $dir 80 }; Ok ($e -like '=== 끝까지*') "끝까지: $e"; $x = Kp; $n = Nt
  Ok ($x -eq $hw) "웹 쪽이 손으로 한 것과 같음: $x"; Ok ($n -eq $hn) "메모장도 같음: $n"; Ok (@(Get-Process charmap -ErrorAction SilentlyContinue).Count -eq 0 -and -not (Win2 'CabinetWClass')) '연 창(문자표·탐색기)이 다 닫힘'
} catch { & $stop $_ } }
