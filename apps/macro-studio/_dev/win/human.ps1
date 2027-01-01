# 개발용: 사람처럼 — 진짜 마우스·키보드로 일하면서 녹화 → 화면을 처음으로 → 녹화한 것만 재생 → 손으로 했을 때와 결과가 같은지. run.ps1 이 불러 씀 (Ok·Until·Shot·Part·Push·Ws·RunEnd·TestRec·Hand 를 같이 씀)
Add-Type @"
using System; using System.Runtime.InteropServices;
public class Tops {   // 크로미움 창들을 있는 그대로 (번호·주인·보임·접힘·제목)
  delegate int Cb(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern int EnumWindows(Cb c, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, System.Text.StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextW(IntPtr h, System.Text.StringBuilder s, int n);
  public static string All() {
    System.Text.StringBuilder o = new System.Text.StringBuilder();
    EnumWindows(delegate (IntPtr h, IntPtr l) { System.Text.StringBuilder c = new System.Text.StringBuilder(80), t = new System.Text.StringBuilder(300); GetClassNameW(h, c, 80); if (!c.ToString().StartsWith("Chrome_WidgetWin_")) return 1; GetWindowTextW(h, t, 300); uint p; GetWindowThreadProcessId(h, out p);
      if (t.Length > 0 || IsWindowVisible(h)) o.Append("\n    창 " + h.ToInt64() + " 주인 " + p + (IsWindowVisible(h) ? " 보임" : " 숨음") + (IsIconic(h) ? " 접힘" : "") + " '" + t + "'"); return 1; }, IntPtr.Zero);
    return o.ToString();
  }
}
public class Ime {
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr LoadKeyboardLayout(string id, uint f);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr GetKeyboardLayout(uint t);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint ms, out IntPtr r);
  [DllImport("imm32.dll")] static extern IntPtr ImmGetDefaultIMEWnd(IntPtr h);
  public static string Korean() { IntPtr h = GetForegroundWindow(), k = LoadKeyboardLayout("00000412", 1); PostMessage(h, 0x50, IntPtr.Zero, k); System.Threading.Thread.Sleep(600); return State(); }
  public static bool On() { IntPtr r, w = ImmGetDefaultIMEWnd(GetForegroundWindow()); return w != IntPtr.Zero && SendMessageTimeout(w, 0x283, new IntPtr(1), IntPtr.Zero, 2, 300, out r) != IntPtr.Zero && (r.ToInt64() & 1) != 0; }
  public static string State() { uint p; IntPtr h = GetForegroundWindow(); long k = GetKeyboardLayout(GetWindowThreadProcessId(h, out p)).ToInt64(); return "자판 " + (k & 0xffffffff).ToString("x8") + " · 입력기 창 " + (ImmGetDefaultIMEWnd(h) != IntPtr.Zero) + " · 한글 " + On(); }
}
"@
function Id($w, [string]$id){ return $w.FindFirst($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::AutomationIdProperty, $id))) }
function Seen($e){ return ($e -and -not $e.Current.IsOffscreen -and $e.Current.BoundingRectangle.Width -gt 2 -and $e.Current.BoundingRectangle.Height -gt 2) }
function Typ([string]$s){ foreach($c in $s.ToUpper().ToCharArray()){ [Hand]::Key([uint16][char]$c) } }   # 영문·숫자 자판 그대로
function NewEdge([string]$url, [string]$like){   # 새 창으로 열고 그 창을 돌려줌
  $was = @(Until { @((Wins) | ForEach-Object { $_.Current.NativeWindowHandle }) } 5); $f = { foreach($w in (Wins)){ if($w.Current.Name -like $like -and $w.Current.ClassName -like 'Chrome_WidgetWin_*' -and $was -notcontains $w.Current.NativeWindowHandle){ return $w } } }
  Start-Process msedge -ArgumentList ('--new-window "' + $url + '"'); $n = Until $f 20; if($n){ return $n }
  Write-Host '  (엣지 창이 안 떠 한 번 더 엶 — 바로 앞에서 마지막 창을 닫았으면 꺼지던 엣지가 놓친 것)'; Start-Process msedge -ArgumentList ('--new-window "' + $url + '"')
  return (Until { foreach($w in (Wins)){ if($w.Current.Name -like $like -and $w.Current.ClassName -like 'Chrome_WidgetWin_*' -and $was -notcontains $w.Current.NativeWindowHandle){ return $w } } } 40)
}
function Pop([string]$name){ foreach($w in (Wins)){ if($w.Current.ClassName -notlike 'Chrome_WidgetWin_*' -or $w.Current.Name -eq '매크로 설계소'){ continue }; foreach($e in $w.FindAll($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $name)))){ if($e.Current.ControlType.ProgrammaticName -like '*ListItem' -and (Seen $e)){ return $e } } }; return $null }   # 펼친 목록의 보기
function Names($w, [string]$re){ return @($w.FindAll($TS::Descendants, $all) | ForEach-Object { try { $_.Current.Name } catch {} } | Where-Object { $_ -match $re }) }
function Val($e){ $o = $null; if($e -and $e.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$o)){ return [string]$o.Current.Value }; return '' }
function Front(){ try { return $AE::FromHandle([Hand]::GetForegroundWindow()).Current.Name } catch { return '?' } }
function Inv($e){ $e.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke() }   # 앞 창을 안 바꾸고 누르기 (녹화·재생 사이의 준비용)
function NewRoom([string]$say){ $n = @((Ws).loops).Count; Ok (Push '+ 새 작업방') "[+ 새 작업방] $say"; Ok (Until { @((Ws).loops).Count -eq ($n + 1) } 15) '새 작업방이 저장됨'; return }
$whyF = Join-Path ([System.IO.Path]::GetTempPath()) 'rec-why.txt'
function RecOn([scriptblock]$go, [switch]$Late){ if(Test-Path -LiteralPath $whyF){ Remove-Item -LiteralPath $whyF }; TestRec -Why -Late:$Late; if($go){ & $go } else { Ok (Push '● 녹화') '[● 녹화]' }; $line = ''; foreach($k in 1..12){ $x = Win '매크로 설계소'; $o = $null; $line += $(if($x -and $x.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$o)){ ([string]$o.Current.WindowVisualState).Substring(0, 3) } else { '-' }) + ' '; Start-Sleep -Milliseconds 200 }; Write-Host "  [창 상태] $line"; Ok (Until { Win '동작 녹화 — 매크로 설계소' } 40) '녹화 창이 뜸'; Start-Sleep 3
  if($line -notmatch 'Min'){ Write-Host "  [창 번호]$([Tops]::All())"; Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='pythonw.exe' OR Name='python.exe'" | Where-Object { $_.CommandLine -notmatch '--type=' } | ForEach-Object { $c = [string]$_.CommandLine; Write-Host "    프로그램 $($_.ProcessId) ← $($_.ParentProcessId) $($c.Substring(0, [Math]::Min(170, $c.Length)))" } }
  $x = Win '매크로 설계소'; $o = $null; $v = $(if($x -and $x.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$o)){ [string]$o.Current.WindowVisualState }); Ok (-not $x -or $v -eq 'Minimized') "녹화를 시작하면 프로그램 창이 내려가 시작 화면이 보임: $v $(if($x){ $x.Current.BoundingRectangle }) · 맨 앞 창 '$(Front)'"; Shot 'rec-start' }
function RecOff([string]$say, [switch]$Days){   # F9 → 들어온 동작들을 한 줄씩 적어 둠. 날짜를 녹화했으면 뜨는 창은 [나중에] (-Days = 그대로 둠)
  Start-Sleep 1; [Hand]::Key(0x78); $s = Until { $x = @((Ws).loops[-1].steps); if($x.Count -gt 0){ ,$x } } 40; Ok $s "녹화가 목록에 들어옴: $say"; $i = 0; if(-not $Days){ $q = Until { Part (Win '매크로 설계소') '나중에' 'Button' } 3; if($q){ Write-Host '  [날짜 창] 떠서 [나중에]'; Shot 'rec-days'; Inv $q; Start-Sleep 1 } }
  if(Test-Path -LiteralPath $whyF){ foreach($x in [System.IO.File]::ReadAllLines($whyF, $utf8)){ Write-Host "  [누름] $x" } }
  foreach($x in @($s)){ $i++; $t = "  녹화 $i. " + $x.type; foreach($k in 'act', 'by', 'name', 'near', 'side', 'aid', 'ctype', 'nth', 'value', 'text', 'preset', 'combo', 'dir', 'amount', 'sec', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'double', 'button', 'win', 'url', 'readTo', 'note'){ $v = $x.$k; if($null -ne $v -and "$v" -ne '' -and "$v" -ne 'False' -and -not ($k -eq 'button' -and $v -eq 'left')){ $t += " $k=" + ("$v" -replace '\s+', ' ') } }; Write-Host $t.Substring(0, [Math]::Min(300, $t.Length)) }
}
function Grade($w){ $x = @(Names $w '^연습장 v4'); if($x.Count){ return ($x[0] -replace ' · [\d.]+초 · 코드 .*$', '') }; return '' }

Write-Host ('  [입력기] 폴더 ' + (Test-Path "$env:WINDIR\System32\IME\IMEKR") + ' · 지금 ' + (@(Get-WinUserLanguageList | ForEach-Object { $_.LanguageTag }) -join ','))
try { $l = New-WinUserLanguageList 'ko-KR'; $l.Add('en-US'); Set-WinUserLanguageList $l -Force -WarningAction SilentlyContinue; Write-Host ('  [입력기] ' + ((Get-WinUserLanguageList)[0].InputMethodTips -join ' ')) } catch { Write-Host ('  [입력기] ' + $_.Exception.Message) }
$part = $(if(Test-Path -LiteralPath $only){ [System.IO.File]::ReadAllText($only) } elseif($Half -eq 'b'){ '789012' } else { '3456' })   # only.txt 에 적은 번호의 절만
if($part -match '3'){ try {
  Write-Host '④-3 사람처럼: 연습장 3건을 손으로 하며 녹화 → 재생'
  $pf = ([Uri](Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'practice.html')).AbsoluteUri + '?h'
  $pg = NewEdge $pf '매크로 연습장*'; Ok $pg '연습장을 새 창으로'; Ok (Until { Seen (Id $pg 'start') } 30) '[연습 시작]이 보임'
  NewRoom '연습장'; $dir = [string](Ws).loops[-1].folder; RecOn
  $r = (Id $pg 'start').Current.BoundingRectangle; $at = $AE::FromPoint((New-Object System.Windows.Point(($r.X + $r.Width / 2), ($r.Y + $r.Height / 2)))); Write-Host "  [연습 시작] $r · 그 자리에 보이는 것 '$($at.Current.Name)' (pid $($at.Current.ProcessId), 연습장 pid $($pg.Current.ProcessId))"
  Mid (Id $pg 'start'); Ok (Until { Seen (Id $pg 'nm') } 15) '신청 양식이 나타남'
  $ko = $false; Mid (Id $pg 'nm'); Write-Host ('  [입력기] ' + [Ime]::Korean())
  foreach($i in 1..3){
    if($i -gt 1){ Mid (Id $pg 'nm') }
    if(-not [Ime]::On()){ [Hand]::Key(0x15) }; $ko = [Ime]::On(); Typ 'dustmq'; [Hand]::Key(0x15); Typ "$i"; if([Ime]::On()){ [Hand]::Key(0x15) }   # 연습 = d u s t m q
    if($i -eq 1){ $v = (Id $pg 'nm').GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value; Write-Host ('  [입력기] 성명 칸 = ' + $v + ' · ' + [Ime]::State()) }
    if($i -eq 2){ [Hand]::Key(0x09); [Hand]::Key(0x32); [Hand]::Key(0x09) }   # 두 번째 건은 키보드로: Tab → 2 → Tab
    else { Mid (Id $pg 'dp'); $o = Until { Pop '2 인사팀' } 8; Ok $o '펼친 목록에서 [2 인사팀]'; if($i -eq 1){ Shot 'human-list' }; if($o){ Mid $o } else { [Hand]::Key(0x32); [Hand]::Key(0x0D) } }
    $d = Id $pg 'dt'; $sp = @($d.FindAll($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Spinner))) | Sort-Object { $_.Current.BoundingRectangle.X }); $f = $sp[0]
    if($i -ne 2){ $q0 = $f.Current.BoundingRectangle; [Hand]::Click([int]($q0.X + $q0.Width / 2), [int]($q0.Y + $q0.Height / 2)) }
    if($f.Current.Name -match '월|onth'){ Typ "010${i}2027" } else { Typ '2027'; [Hand]::Key(0x27); Typ "010$i" }
    if($i -eq 1){ Mid (Id $pg 'ur') }
    Mid (Id $pg 'am'); Typ ("$i" + '000'); if($i -eq 1){ Shot 'human-form' }
    Mid (Id $pg 'save'); $b = Until { Yes '*저장할까요?*' } 15; if($i -eq 1){ Ok $b '확인 창이 뜸' }; if($b){ Start-Sleep -Milliseconds 700; Mid $b }
    Ok (Until { (Names $pg '^P-\d{4}$').Count -ge $i } 15) "$i 번째 저장"
    $c = Until { $x = Part $pg '확인 완료' 'Button'; if($x -and $x.Current.IsEnabled){ $x } } 10; Mid $c; [void](Until { (Names $pg '^확인됨$').Count -ge $i } 8)
  }
  $c = Until { $x = Id $pg 'dlgClose'; if(Seen $x){ $x } } 10; Ok $c '알림 창이 뜸'; if($c){ Start-Sleep -Milliseconds 600; Mid $c }
  $r = $pg.Current.BoundingRectangle; [void][Hand]::SetCursorPos([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height * 0.6)); foreach($k in 1..60){ if(Seen (Id $pg 'bottom')){ break }; [Hand]::Wheel(-120) }; foreach($k in 1..3){ [Hand]::Wheel(-120) }; Start-Sleep 1; Shot 'human-bottom'; Mid (Id $pg 'bottom'); Start-Sleep 1
  $hand = Grade $pg; Ok ($hand -match '결과 8/9' -or (-not $ko -and $hand -match '결과 7/9')) ('손으로 한 결과: ' + $hand); Shot 'human-done'; RecOff '연습장'
  $st = @((Ws).loops[-1].steps); $n = @($st | Where-Object { $_.act -eq 'set' -and $_.value -eq '2 인사팀' }).Count; Ok ($n -eq 3 -and -not @($st | Where-Object { $_.preset -eq 'tab' }).Count) "부서 세 번이 모두 '칸 ← 값' 으로 (Tab 뒤에 글자로 고른 것도): $n"
  Inv (Id $pg 'reset'); Ok (Until { (Names $pg '^아직 시작 전이에요').Count } 10) '화면을 처음으로 되돌림'; Start-Sleep 1
  Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = RunEnd $dir 240; Shot 'human-replay'; Tail $dir 70
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); $again = Grade $pg; Ok ($again -eq $hand -and $again -ne '') ("재생한 결과가 손으로 한 것과 같음`n     손   $hand`n     재생 $again")
  if($e -notlike '=== 끝까지*'){ [Hand]::Key(0x78); [void](Until { (LogText $dir) -match '(?m)=== 멈춤' } 20) }
  Home
} catch { Ok $false ('시험이 멈춤: ' + $_.Exception.Message + ' @' + $_.InvocationInfo.ScriptLineNumber); Shot 'stop'; [Hand]::Key(0x78); Start-Sleep 4 } }

if($part -match '4'){ try {
  Write-Host '④-4 AI 바이브코딩: 연결 → 말로 부탁 → 미리보기 → 적용 → 실행 (이 PC 안의 가짜 AI)'
  $ai = Start-Process -FilePath (Get-Command node).Source -ArgumentList ('"' + (Join-Path $PSScriptRoot 'mock_ai.mjs') + '"'), 8765, ('"' + $Out + '"') -PassThru -WindowStyle Minimized
  Ok (Until { try { (New-Object System.Net.Sockets.TcpClient '127.0.0.1', 8765).Connected } catch {} } 120) '가짜 AI 가 켜짐'
  function App(){ return (Win '매크로 설계소') }
  function Put([string]$id, [string]$v){   # 누르고 Ctrl+A → 붙이기. 서랍이 미끄러져 나오는 동안 누르면 빗나가므로 자리가 멈춘 뒤에, 안 들어갔으면 한 번 더
    foreach($k in 1..2){
      $e = Until { $x = Id (App) $id; if(Seen $x){ $x } } 10; if(-not $e){ return $false }; $was = ''; foreach($n in 1..15){ $r = [string](Id (App) $id).Current.BoundingRectangle; if($r -eq $was){ break }; $was = $r; Start-Sleep -Milliseconds 250 }
      Mid (Id (App) $id); Start-Sleep -Milliseconds 150; [System.Windows.Forms.Clipboard]::SetText($v); [Hand]::Hold(0x11, 0x41); [Hand]::Hold(0x11, 0x56); $says = $v; $ok = Until { $x = Id (App) $id; if($x.Current.IsPassword -or (Val $x) -eq $says){ 'ok' } } 4
      if($ok){ return $true }; Write-Host ('  [칸] ' + $id + ' = ' + (Val (Id (App) $id)) + ' · 맨 앞 ' + (Front) + ' · ' + $k + '번째')
    }; return $false }
  function Say([string]$id, [string]$re, [double]$sec){ return (Until { $x = Id (App) $id; if($x){ $t = (@($x.Current.Name) + @($x.FindAll($TS::Descendants, $all) | ForEach-Object { $_.Current.Name })) -join ' '; if($t -match $re){ $t.Trim() } } } $sec) }
  $kind = $(if($How -eq 'bat'){ 'anthropic' } else { 'openai' })   # 한 대는 Claude 방식, 두 대는 회사 AI 방식
  $w = App; $g = $w.Current.BoundingRectangle; [Hand]::Click([int]($g.X + $g.Width / 2), [int]($g.Y + 12)); Ok (Push '*에이전트 연결*') '[🔌 에이전트 연결]'
  $k = Until { $x = Id (App) 'desk-ai-kind'; if(Seen $x){ $x } } 10; Ok $k '연결 창이 뜸'
  if($kind -eq 'openai' -and $k){ $k.SetFocus(); [Hand]::Key(0x28); Start-Sleep -Milliseconds 600 }   # 둘째 = 회사 AI
  $u = $(if($kind -eq 'openai'){ 'http://127.0.0.1:8765/v1' } else { 'http://127.0.0.1:8765' }); Ok (Put 'desk-ai-base' $u) "주소 넣기 ($kind)"; Ok (Put 'desk-ai-model' $(if($kind -eq 'openai'){ 'mock-large' } else { 'mock-claude' })) '모델 이름'
  [void](Put 'desk-ai-k' 'wrong-key'); Ok (Push '저장하고 확인') '틀린 키로 [저장하고 확인]'; $t = Say 'agent-say' '401|맞지 않' 20; Ok $t ('틀린 키면 까닭을 말함: ' + $t); Shot 'agent-wrong'
  Ok (Push '바꾸기') '[바꾸기]'; [void](Put 'desk-ai-k' 'test-key-for-mock'); Ok (Push '저장하고 확인') '맞는 키로 [저장하고 확인]'; $t = Say 'agent-say' '연결|됐|확인' 20; [void](Until { $script:t2 = Say 'agent-say' '✔|돼요|됐어요|잘' 1; $script:t2 } 15); Ok $script:t2 ('연결됨: ' + $script:t2 + ' / ' + $t); Shot 'agent-ok'
  $f = Join-Path $env:LOCALAPPDATA 'MacroStudio\ai.json'; $raw = $(if(Test-Path -LiteralPath $f){ [System.IO.File]::ReadAllText($f, $utf8) }); Ok ("$raw" -match 'mock' -and "$raw" -notmatch 'test-key-for-mock') '키는 파일에 그대로 안 적힘'; $x = Id (App) 'agent-close'; Ok $x '연결 창 [닫기]'; Inv $x
  function Ask([string]$req, [string]$want, [int]$n){   # 말로 부탁 → 미리보기 → 적용
    $was = @((Ws).loops[-1].steps | ForEach-Object { $_ } ).Count
    if(-not (Seen (Id (App) 'ai-req'))){ Ok (Push '*AI로 고치기*') '[🤖 AI로 고치기]' }
    Ok (Put 'ai-req' $req) "부탁: $req"; Shot 'ai-ask'; Ok (Push 'AI 에게 보내기') '[AI 에게 보내기]'
    $b = Until { $x = Id (App) 'ai-apply'; if($x){ $x } } 40; Ok $b '미리보기와 [적용]이 나옴'; if(-not $b){ Write-Host ('  [AI] ' + (Say 'ai-status' '.' 2)); return $false }
    $t = Say 'ai-preview' '.' 3; Write-Host ('  [미리보기] ' + $t.Substring(0, [Math]::Min(500, $t.Length))); Ok ($t -like "*$want*") "설명이 부탁과 맞음 ($want)"; Shot 'ai-preview'
    Ok (@((Ws).loops[-1].steps).Count -eq $was) '적용을 누르기 전에는 아무것도 안 바뀜'; Inv $b
    Ok (Until { ((Ws).loops[-1] | ConvertTo-Json -Depth 12 -Compress) -match $script:mark } 15) '적용하면 작업방에 저장됨'; $x = Id (App) 'ai-close'; Ok $x 'AI 창 [닫기]'; if($x){ Inv $x }; return $true
  }
  function Again([string]$say, [string]$re){   # 연습장을 처음으로 → 실행 → 채점
    Inv (Id $pg 'reset'); [void](Until { (Names $pg '^아직 시작 전이에요').Count } 10); [System.IO.File]::WriteAllText((Join-Path $Out ('before-' + $script:shot + '.txt')), (LogText $dir), $utf8); $c0 = Count $dir '=== (끝까지|멈춤|끝냄|오류)'
    Ok (Push '▶ 실행') "[▶ 실행] — $say"; $e = Until { if((Count $dir '=== (끝까지|멈춤|끝냄|오류)') -gt $c0){ @([regex]::Matches((LogText $dir), '=== (끝까지|멈춤|끝냄|오류)[^\r\n]*'))[-1].Value } } 240
    if($e -notlike '=== 끝까지*'){ Tail $dir 40; [Hand]::Key(0x78); Start-Sleep 3 }; Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); $x = Grade $pg; Ok ($x -match $re) ("채점: $x"); Shot 'ai-run'; if($e -like '=== 끝까지*'){ Home }
  }
  $script:mark = '"readTo":"접수"'; if(Ask '저장할 때마다 접수번호를 읽어서 다음 건의 비고 칸에 넣어 줘' '접수번호를 읽어' 4){
    $q1 = @(Get-ChildItem -LiteralPath $Out -Filter 'ai-ask-*.json' | Sort-Object LastWriteTime)[-1]; $body = [System.IO.File]::ReadAllText($q1.FullName, $utf8); Ok ($body -match '접수번호를 읽어서' -and $body -notmatch '연습1|0101|2027-01-01') '녹화한 글자(연습1·날짜)는 AI 로 안 나감'
    Again '녹화 + AI 가 고친 것' '결과 9/9' }
  $script:mark = '"type":"repeat"'; if(Ask '세 번 되풀이하는 걸 반복문 하나로 묶어 줘. 성명은 연습1, 연습2, 연습3 / 희망일은 2027-01-01, 02, 03 / 금액은 1000, 2000, 3000' '반복문 하나' 1){ Again 'AI 가 반복문으로 묶은 것' '결과 9/9' }
  Ok (Push '*AI로 고치기*') '[🤖 AI로 고치기]'; Ok (Push '*마지막 AI 변경 되돌리기*') '[↩ 마지막 AI 변경 되돌리기]'; Ok (Until { ((Ws).loops[-1] | ConvertTo-Json -Depth 12 -Compress) -notmatch '"type":"repeat"' } 10) '되돌리면 반복문으로 묶기 전으로'; $x = Id (App) 'ai-close'; if($x){ Inv $x }
  if(-not $ai.HasExited){ $ai.Kill() }
  Write-Host ([System.IO.File]::ReadAllText((Join-Path $Out 'ai-asks.txt'), $utf8))
} catch { Ok $false ('시험이 멈춤: ' + $_.Exception.Message + ' @' + $_.InvocationInfo.ScriptLineNumber); Shot 'stop'; [Hand]::Key(0x78); Start-Sleep 4 } }

if($part -match '5'){ try {
  Write-Host '④-5 여러 가지 동작: 두 번 누르기 · 우클릭 메뉴 · 끌기 · 안쪽 목록 휠 · 라디오 · 여러 줄 글 · 복사·붙이기 · 검색해서 고르기 · 펼침 메뉴 · 팝업 · 본문'
  $tg = NewEdge (([Uri](Join-Path $PSScriptRoot 'things.html')).AbsoluteUri) '동작 시험*'; Ok $tg '동작 시험 쪽을 새 창으로'; [void](Until { Seen (Id $tg 'dbl') } 30)
  function Log1(){ return [string](Id $tg 'log').Current.Name + ((@((Id $tg 'log').FindAll($TS::Descendants, $all) | ForEach-Object { $_.Current.Name })) -join '') }
  NewRoom '여러 동작'; $dir = [string](Ws).loops[-1].folder; RecOn; function At($e, [double]$fx = 0.5, [double]$fy = 0.5){ $q0 = $e.Current.BoundingRectangle; return @([int]($q0.X + $q0.Width * $fx), [int]($q0.Y + $q0.Height * $fy)) }
  $a = At (Id $tg 'dbl'); [Hand]::Twice($a[0], $a[1]); Write-Host '  한 일 1. [두 번 누르기]를 더블클릭'
  $a = At (Id $tg 'ctx'); [Hand]::Right($a[0], $a[1]); $e = Until { Part $tg '복사본 만들기' } 5; Mid $e; Write-Host '  한 일 2. 우클릭 → 메뉴에서 [복사본 만들기]'
  $a = At (Part $tg '끌 것'); $b = At (Part $tg '여기에 놓기'); [Hand]::Drag($a[0], $a[1], $b[0], $b[1]); Write-Host '  한 일 3. 상자를 끌어다 놓기'
  $a = At (Id $tg 'list'); [void][Hand]::SetCursorPos($a[0], $a[1]); Start-Sleep -Milliseconds 300; foreach($k in 1..40){ $e = Part $tg '사원 37'; if((Seen $e)){ break }; [Hand]::Wheel(-120) }; Start-Sleep -Milliseconds 500; Mid $e; Write-Host '  한 일 4. 안쪽 목록을 휠로 내려 [사원 37]'
  Mid (Part $tg '국외' 'RadioButton'); Write-Host '  한 일 5. 라디오 [국외]'
  $a = At (Id $tg 'src'); [Hand]::Click($a[0], $a[1]); [Hand]::Hold(0x11, 0x41); [Hand]::Hold(0x11, 0x43); Start-Sleep -Milliseconds 300; Mid (Id $tg 'dst'); [Hand]::Hold(0x11, 0x56); Start-Sleep -Milliseconds 300; Write-Host '  한 일 6. 문서번호 칸에서 Ctrl+A · Ctrl+C → 옆 칸에 Ctrl+V'
  Mid (Id $tg 'why'); if([Ime]::On()){ [Hand]::Key(0x15) }; Typ 'abc'; [Hand]::Key(0x0D); Typ '123'; Write-Host '  한 일 7. 사유 칸에 두 줄 (abc 엔터 123)'
  Mid (Id $tg 'who'); [void][Ime]::Korean(); if(-not [Ime]::On()){ [Hand]::Key(0x15) }; Typ 'rla'; [Hand]::Key(0x15); $e = Until { Part $tg '김영희 대리' } 5; Mid $e; Write-Host '  한 일 8. 담당자에 "김"을 치고 뜬 목록에서 [김영희 대리]'
  Mid (Id $tg 'pop'); $pw = Until { foreach($w in (Wins)){ if($w.Current.Name -like '결재선 찾기*'){ return $w } } } 10; Ok $pw '팝업 창이 뜸'; if($pw){ $e = Until { Part $pw '한지민 팀장' 'Button' } 8; Start-Sleep 1; Mid $e }; Write-Host '  한 일 9. [찾기] → 팝업에서 [한지민 팀장]'
  Start-Sleep 1; Mid (Id $tg 'body'); Typ 'hello'; Write-Host '  한 일 10. 본문 편집기에 hello'
  $a = At (Part $tg '전자결재'); [void][Hand]::SetCursorPos($a[0], $a[1]); Start-Sleep -Milliseconds 700; $e = Until { $x = Id $tg 'gnb2'; if(Seen $x){ $x } } 5; Mid $e; Write-Host '  한 일 11. 메뉴 [전자결재]에 마우스를 올려 펼친 뒤 [결재함]'
  Mid (Id $tg 'sv'); Write-Host '  한 일 12. [저장] (누르면 1.2초 동안 "저장 중…")'; Start-Sleep 1
  Mid (Id $tg 'done'); Write-Host '  한 일 13. [다 했어요]'; $hand = Log1; Shot 'things-hand'; Ok ($hand -match '두번=1' -and $hand -match '끝=예') ('손으로 한 결과: ' + $hand); RecOff '여러 동작'
  $st = @((Ws).loops[-1].steps); foreach($k in '복사본 만들기', '김영희 대리', '저장', '사원 37'){ Ok (@($st | Where-Object { $_.type -eq 'webclick' -and $_.name -eq $k }).Count -eq 1) "이름으로 적힘: $k" }; Ok (@($st | Where-Object { $_.type -eq 'click' }).Count -eq 0) '누른 것 가운데 좌표로만 적힌 것이 없음'
  Inv (Id $tg 'reset'); Start-Sleep 1; Write-Host ('  처음으로: ' + (Log1)); [System.Windows.Forms.Clipboard]::Clear()
  Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = RunEnd $dir 200; Shot 'things-replay'; if($e -like '=== 끝까지*'){ Tail $dir 60 } else { [Hand]::Key(0x78); [void](Until { (LogText $dir) -match '(?m)=== 멈춤' } 20) }
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); $again = Log1
  foreach($k in '두번', '저장', '메뉴', '놓기', '목록', '구분', '붙임', '사유', '담당자', '고름', '결재선', '본문', '메뉴이동', '끝'){ $x = [regex]::Match($hand, "(?<=\| $k=)[^|]*").Value.Trim(); $y = [regex]::Match($again, "(?<=\| $k=)[^|]*").Value.Trim(); Ok ($x -eq $y) "재생 [$k] 손 '$x' · 재생 '$y'" }
  Home
} catch { Ok $false ('시험이 멈춤: ' + $_.Exception.Message + ' @' + $_.InvocationInfo.ScriptLineNumber); Shot 'stop'; [Hand]::Key(0x78); Start-Sleep 4 } }

if($part -match '6'){ try {
  Write-Host '④-6 일반 윈도우 프로그램: 메모장에 쓰고 Ctrl+S → 저장 창에 이름 → 저장'
  $nf = Join-Path $env:PUBLIC 'recnote.txt'; if(Test-Path -LiteralPath $nf){ Remove-Item -LiteralPath $nf }
  function Note(){ $was = @(Get-Process notepad -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }); Start-Process notepad.exe; return (Until { foreach($w in (Wins)){ if($w.Current.ClassName -like '*Notepad*' -and $was -notcontains $w.Current.ProcessId){ return $w } } } 20) }
  $np = Note; Ok $np ('메모장이 뜸: ' + $(if($np){ $np.Current.ClassName + ' · ' + $np.Current.Name })); NewRoom '메모장'; $dir = [string](Ws).loops[-1].folder; RecOn
  $q0 = $np.Current.BoundingRectangle; [Hand]::Click([int]($q0.X + $q0.Width / 2), [int]($q0.Y + $q0.Height / 2)); [void][Ime]::Korean(); if([Ime]::On()){ [Hand]::Key(0x15) }; Typ 'abc'; [Hand]::Key(0x0D); if(-not [Ime]::On()){ [Hand]::Key(0x15) }; Typ 'dustmq'; [Hand]::Key(0x15); [Hand]::Hold(0x11, 0x53)
  $sv = Until { foreach($e in $np.FindAll($TS::Descendants, $all)){ if($e.Current.ClassName -eq '#32770'){ return $e } }; foreach($w in (Wins)){ if($w.Current.ClassName -eq '#32770' -and $w.Current.ProcessId -eq $np.Current.ProcessId){ return $w } } } 30; Ok $sv ('저장 창이 뜸: ' + $(if($sv){ $sv.Current.Name })); Start-Sleep 1; Shot 'note-save'
  if([Ime]::On()){ [Hand]::Key(0x15) }; foreach($c in $nf.ToCharArray()){ if($c -eq ':'){ [Hand]::Hold(0x10, 0xBA) } elseif($c -eq '\'){ [Hand]::Key(0xDC) } elseif($c -eq '.'){ [Hand]::Key(0xBE) } elseif([char]::IsUpper($c)){ [Hand]::Hold(0x10, [uint16][char]$c) } else { Typ "$c" } }; [Hand]::Key(0x0D)
  # 막 저장한 파일은 메모장·백신이 잠깐 잡고 있어 바로는 못 읽기도 함 → 5초까지 다시
  function Txt(){ if(-not (Test-Path -LiteralPath $nf)){ return '(없음)' }; $b = $null; foreach($k in 1..20){ try { $b = [System.IO.File]::ReadAllBytes($nf); break } catch { if($k -eq 20){ throw }; Start-Sleep -Milliseconds 250 } }; $t = $utf8.GetString($b); return ($t.TrimStart([char]0xFEFF) -replace '\r?\n', '⏎') }
  [void](Until { Test-Path -LiteralPath $nf } 10); Start-Sleep 1; $hand = Txt; Ok ($hand -like 'abc⏎연습*') ('손으로 저장한 파일: ' + $hand); RecOff '메모장'
  if(Test-Path -LiteralPath $nf){ Remove-Item -LiteralPath $nf }; if($np){ & taskkill /PID $np.Current.ProcessId /T /F 2>$null | Out-Null }; Start-Sleep 1; $np = Note; Ok $np '새 메모장을 띄워 둠 (처음 상태)'
  Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = RunEnd $dir 120; Shot 'note-replay'; if($e -like '=== 끝까지*'){ Tail $dir 30 } else { [Hand]::Key(0x78); [void](Until { (LogText $dir) -match '(?m)=== 멈춤' } 20) }
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); [void](Until { Test-Path -LiteralPath $nf } 6); $again = Txt; Ok ($again -eq $hand) ("파일이 손으로 한 것과 같음: $again"); if($np){ & taskkill /PID $np.Current.ProcessId /T /F 2>$null | Out-Null }
  Home
  Write-Host '④-6b 붙여넣기를 늦게 받는 프로그램 두 개(slow.ps1): 앞 글이 들어가기 전에 다음 글을 올리면 글이 바뀌어 들어감'
  $script:slow = @()
  function Slow(){ foreach($q in $script:slow){ & taskkill /PID $q.Id /T /F 2>$null | Out-Null }; foreach($k in 1, 3){ $f = Join-Path $env:PUBLIC "slow$k.txt"; if(Test-Path -LiteralPath $f){ Remove-Item -LiteralPath $f } }
    $script:slow = @(foreach($k in 1, 3){ Start-Process powershell.exe -PassThru -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Minimized', '-File', ('"' + (Join-Path $PSScriptRoot 'slow.ps1') + '"'), $k, 1500, ('"' + (Join-Path $env:PUBLIC "slow$k.txt") + '"')); [void](Until { Win "느린 편집기 $k" } 30) }); return ((Win '느린 편집기 1') -and (Win '느린 편집기 3')) }
  function SlowTxt(){ return ((1, 3 | ForEach-Object { $f = Join-Path $env:PUBLIC "slow$_.txt"; if(Test-Path -LiteralPath $f){ [System.IO.File]::ReadAllText($f) -replace '\r?\n', '⏎' } else { '(없음)' } }) -join ' / ') }
  function SlowAt([int]$k, [int]$dx, [int]$dy){ $r = (Win "느린 편집기 $k").Current.BoundingRectangle; [Hand]::Click([int]($r.X + $dx), [int]($r.Y + $dy)); Start-Sleep -Milliseconds 1500; if([Ime]::On()){ [Hand]::Key(0x15) } }
  Ok (Slow) '느린 편집기 두 개가 뜸'; NewRoom '느린 편집기'; $dir = [string](Ws).loops[-1].folder; RecOn
  SlowAt 1 40 70; Typ 'abc'; [Hand]::Key(0x0D); Typ 'def'; SlowAt 3 260 200; Typ 'ghi'; [Hand]::Key(0x0D); Typ 'jkl'; Start-Sleep 1; $hand = SlowTxt; Ok ($hand -eq 'abc⏎def / ghi⏎jkl') "손으로 친 글: $hand"; Shot 'slow-hand'; RecOff '느린 편집기'; $ask = @((Ws).loops[-1].steps | Where-Object { [string]$_.text -like '{입력값*' }).Count; Ok (-not $ask) '비밀번호 칸인지 몰라 안 적은 글이 없음'
  Ok (Slow) '느린 편집기를 새로 띄움 (처음 상태)'; Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = RunEnd $dir $(if($ask){ 5 } else { 120 }); Start-Sleep 7; $again = SlowTxt; Shot 'slow-replay'; if($ask){ [Hand]::Key(0x1B); Start-Sleep 1 }; if($e -like '=== 끝까지*'){ Tail $dir 20 } else { [Hand]::Key(0x78); [void](Until { (LogText $dir) -match '(?m)=== 멈춤' } 20) }
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); Ok ($again -eq $hand -and $hand -like 'abc*') "느린 프로그램에도 손으로 한 것과 같은 글: $again"; foreach($sl in $script:slow){ & taskkill /PID $sl.Id /T /F 2>$null | Out-Null }
  Home
  Write-Host '④-6c PC 가 멈칫해 윈도우가 녹화기에 안 알려 준 누름도 적히나 (훅만 2.5초 멈춤)'
  $lw = NewEdge ([Uri](Join-Path $PSScriptRoot 'late.html')).AbsoluteUri '늦은 훅 시험*'; Ok $lw '시험 쪽이 뜸'; [void](Until { Part $lw '여섯' 'Button' } 20); function LateSay(){ return [string]@(Names $lw '^차례:')[0] }
  $at = @{}; foreach($n in '하나', '둘', '셋', '넷', '다섯', '여섯'){ $lb = (Part $lw $n 'Button').Current.BoundingRectangle; $at[$n] = @([int]($lb.X + $lb.Width / 2), [int]($lb.Y + $lb.Height / 2)) }; function LateHit([string]$n){ [Hand]::Click($at[$n][0], $at[$n][1]) }
  NewRoom '늦은 훅'; $dir = [string](Ws).loops[-1].folder; RecOn -Late; LateHit '하나'; Start-Sleep 1; LateHit '둘'; Start-Sleep 1
  $lf = Join-Path ([System.IO.Path]::GetTempPath()) 'rec-late.txt'; [System.IO.File]::WriteAllText($lf, ''); Ok (Until { -not (Test-Path -LiteralPath $lf) } 5) '훅이 멈춤'; foreach($n in '셋', '넷', '다섯'){ Start-Sleep -Milliseconds 350; LateHit $n }
  Start-Sleep 4; LateHit '여섯'; Start-Sleep 1; $hand = LateSay; Ok ($hand -eq '차례: 하나 둘 셋 넷 다섯 여섯') "손으로 누른 차례: $hand"; Shot 'late-hand'; RecOff '늦은 훅'
  Inv (Part $lw '처음으로' 'Button'); Ok (Until { (LateSay) -eq '차례:' } 10) '처음으로'; Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = RunEnd $dir 90; Start-Sleep 1; $again = LateSay; if($e -like '=== 끝까지*'){ Tail $dir 16 } else { [Hand]::Key(0x78); [void](Until { (LogText $dir) -match '(?m)=== 멈춤' } 20) }
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); Ok ($again -eq $hand) "손으로 한 것과 같은 차례: $again"
  Home
  Write-Host '④-6e 앞의 일에 밀려 있을 때(1.5초) 고르자마자 닫히는 목록에서 고른 것이 밑의 단추로 적히지 않나'
  Inv (Part $lw '처음으로' 'Button'); NewRoom '밀린 녹화'; $dir = [string](Ws).loops[-1].folder; RecOn -Late; Mid (Part $lw '고르기' 'Button'); $li = Until { Part $lw '이영희 과장' 'ListItem' } 5; Ok $li '목록이 펼쳐짐'; Start-Sleep 1
  $bf = Join-Path ([System.IO.Path]::GetTempPath()) 'rec-behind.txt'; [System.IO.File]::WriteAllText($bf, ''); $lb = $li.Current.BoundingRectangle; [Hand]::Click([int]($lb.X + 30), [int]($lb.Y + 20)); Mid (Part $lw '고르기' 'Button'); $l2 = Until { Part $lw '김철수 대리' 'ListItem' } 5; Ok $l2 '목록을 다시 펼침'; $lc = $l2.Current.BoundingRectangle; [Hand]::Click([int]($lc.X + 30), [int]($lc.Y + 20))
  $six = '이영희 과장', '김철수 대리', '이영희 과장', '김철수 대리', '이영희 과장', '김철수 대리'; foreach($n in $six[2..5]){ Mid (Part $lw '고르기' 'Button'); $l2 = Until { Part $lw $n 'ListItem' } 5; $lc = $l2.Current.BoundingRectangle; [Hand]::Click([int]($lc.X + 30), [int]($lc.Y + 20)) }; Start-Sleep 3
  $hand = LateSay; Ok ($hand -eq ('차례: ' + ($six -join ' '))) "손으로 고른 차례: $hand"; Ok (-not (Test-Path -LiteralPath $bf)) '녹화가 밀렸음'; RecOff '밀린 녹화'; $st = @((Ws).loops[-1].steps)
  foreach($n in '이영희 과장', '김철수 대리'){ Ok (@($st | Where-Object { $_.type -eq 'webclick' -and $_.name -eq $n }).Count -eq 3) "이름으로 적힘: $n" }; Ok (@($st | Where-Object { $_.type -eq 'webclick' -and $_.name -in '하나', '둘', '셋', '넷', '다섯', '여섯' }).Count -eq 0) '밑에 깔린 단추로 적힌 것이 없음'
  Inv (Part $lw '처음으로' 'Button'); Ok (Until { (LateSay) -eq '차례:' } 10) '처음으로'; Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = RunEnd $dir 90; Start-Sleep 1; $again = LateSay; if($e -like '=== 끝까지*'){ Tail $dir 16 } else { [Hand]::Key(0x78); [void](Until { (LogText $dir) -match '(?m)=== 멈춤' } 20) }
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); Ok ($again -eq $hand) "손으로 고른 것과 같음: $again"
  Home
  try { $lw.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).Close() } catch {}
  Write-Host '④-6f 메모장에 치는 사이 PC 가 멈칫해 첫 글자들이 녹화기에 안 와도 칸에 든 글로 채우나 (훅만 2.5초 멈춤)'
  foreach($q in @(Get-Process notepad -ErrorAction SilentlyContinue)){ & taskkill /PID $q.Id /T /F 2>$null | Out-Null }; Start-Sleep 1; $np = Note; Ok $np '메모장이 뜸'
  function PadTxt(){ foreach($t in 'Document', 'Edit'){ foreach($e in $np.FindAll($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::$t)))){ $o = $null; if($e.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$o)){ return ($o.DocumentRange.GetText(200) -replace '[\r\n]+', '⏎').TrimEnd('⏎') } } }; return '?' }
  NewRoom '놓친 글자'; $dir = [string](Ws).loops[-1].folder; RecOn -Late; Mid $np; if([Ime]::On()){ [Hand]::Key(0x15) }; Typ 'ab'; [Hand]::Key(0x0D); Start-Sleep 1
  [System.IO.File]::WriteAllText($lf, ''); Ok (Until { -not (Test-Path -LiteralPath $lf) } 5) '훅이 멈춤'; Start-Sleep -Milliseconds 200; Typ 'no'; Start-Sleep 4; Typ 'te1'; Start-Sleep 1; $hand = PadTxt; Ok ($hand -eq 'ab⏎note1') "손으로 친 글: $hand"; RecOff '놓친 글자'; $st = @((Ws).loops[-1].steps)
  Ok (@($st | Where-Object { $_.type -eq 'text' -and $_.text -eq 'note1' -and $_.note -like '*채웠어요*' }).Count -eq 1) ('빠진 글자를 채우고 메모로 알림: ' + (@($st | Where-Object { $_.type -eq 'text' } | ForEach-Object { "$($_.text) ($($_.note))" }) -join ' | '))
  foreach($q in @(Get-Process notepad -ErrorAction SilentlyContinue)){ & taskkill /PID $q.Id /T /F 2>$null | Out-Null }; Start-Sleep 1; $np = Note; Ok $np '새 메모장을 띄워 둠 (처음 상태)'; Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = RunEnd $dir 90; Start-Sleep 1; $again = PadTxt; if($e -like '=== 끝까지*'){ Tail $dir 12 } else { [Hand]::Key(0x78); [void](Until { (LogText $dir) -match '(?m)=== 멈춤' } 20) }
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); Ok ($again -eq $hand) "손으로 친 것과 같음: $again"; foreach($q in @(Get-Process notepad -ErrorAction SilentlyContinue)){ & taskkill /PID $q.Id /T /F 2>$null | Out-Null }
  Home
} catch { Ok $false ('시험이 멈춤: ' + $_.Exception.Message + ' @' + $_.InvocationInfo.ScriptLineNumber); Shot 'stop'; [Hand]::Key(0x78); Start-Sleep 4 } }
$rooms = @((Ws).loops).Count
