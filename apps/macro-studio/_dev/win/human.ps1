# 개발용: 사람처럼 — 진짜 마우스·키보드로 일하면서 녹화 → 화면을 처음으로 → 녹화한 것만 재생 → 손으로 했을 때와 결과가 같은지. run.ps1 이 불러 씀 (Ok·Until·Shot·Part·Push·Ws·RunEnd·TestRec·Hand 를 같이 씀)
Add-Type @"
using System; using System.Runtime.InteropServices;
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
  $was = @($AE::RootElement.FindAll($TS::Children, $all) | ForEach-Object { $_.Current.NativeWindowHandle }); Start-Process msedge -ArgumentList ('--new-window "' + $url + '"')
  return (Until { foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.Name -like $like -and $w.Current.ClassName -like 'Chrome_WidgetWin_*' -and $was -notcontains $w.Current.NativeWindowHandle){ return $w } } } 40)
}
function Pop([string]$name){ foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -notlike 'Chrome_WidgetWin_*' -or $w.Current.Name -eq '매크로 설계소'){ continue }; foreach($e in $w.FindAll($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $name)))){ if($e.Current.ControlType.ProgrammaticName -like '*ListItem' -and (Seen $e)){ return $e } } }; return $null }   # 펼친 목록의 보기
function Names($w, [string]$re){ return @($w.FindAll($TS::Descendants, $all) | ForEach-Object { try { $_.Current.Name } catch {} } | Where-Object { $_ -match $re }) }
function Front(){ try { return $AE::FromHandle([Hand]::GetForegroundWindow()).Current.Name } catch { return '?' } }
function Inv($e){ $e.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke() }   # 앞 창을 안 바꾸고 누르기 (녹화·재생 사이의 준비용)
function NewRoom([string]$say){ $n = @((Ws).loops).Count; Ok (Push '+ 새 작업방') "[+ 새 작업방] $say"; Ok (Until { @((Ws).loops).Count -eq ($n + 1) } 15) '새 작업방이 저장됨'; return }
function RecOn(){ TestRec; Ok (Push '● 녹화') '[● 녹화]'; Ok (Until { Win '동작 녹화 — 매크로 설계소' } 40) '녹화 창이 뜸'; Start-Sleep 3
  $x = Win '매크로 설계소'; $o = $null; $v = $(if($x -and $x.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$o)){ [string]$o.Current.WindowVisualState }); Ok (-not $x -or $v -eq 'Minimized') "녹화를 시작하면 프로그램 창이 내려가 시작 화면이 보임: $v $(if($x){ $x.Current.BoundingRectangle }) · 맨 앞 창 '$(Front)'"; Shot 'rec-start' }
function RecOff([string]$say){   # F9 → 들어온 동작들을 한 줄씩 적어 둠
  Start-Sleep 1; [Hand]::Key(0x78); $s = Until { $x = @((Ws).loops[-1].steps); if($x.Count -gt 0){ ,$x } } 40; Ok $s "녹화가 목록에 들어옴: $say"; $i = 0
  foreach($x in @($s)){ $i++; $t = "  녹화 $i. " + $x.type; foreach($k in 'act', 'by', 'name', 'near', 'side', 'aid', 'ctype', 'nth', 'value', 'text', 'preset', 'combo', 'dir', 'amount', 'sec', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'double', 'button', 'win', 'url', 'readTo', 'note'){ $v = $x.$k; if($null -ne $v -and "$v" -ne '' -and "$v" -ne 'False' -and -not ($k -eq 'button' -and $v -eq 'left')){ $t += " $k=" + ("$v" -replace '\s+', ' ') } }; Write-Host $t.Substring(0, [Math]::Min(300, $t.Length)) }
}
function Grade($w){ $x = Names $w '^연습장 v4'; if($x.Count){ return ($x[0] -replace ' · [\d.]+초 · 코드 .*$', '') }; return '' }

if($true){
  Write-Host '④-3 사람처럼: 연습장 3건을 손으로 하며 녹화 → 재생'
  Write-Host ('  [입력기] 폴더 ' + (Test-Path "$env:WINDIR\System32\IME\IMEKR") + ' · 지금 ' + (@(Get-WinUserLanguageList | ForEach-Object { $_.LanguageTag }) -join ','))
  try { $l = New-WinUserLanguageList 'ko-KR'; $l.Add('en-US'); Set-WinUserLanguageList $l -Force -WarningAction SilentlyContinue; Write-Host ('  [입력기] ' + ((Get-WinUserLanguageList)[0].InputMethodTips -join ' ')) } catch { Write-Host ('  [입력기] ' + $_.Exception.Message) }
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
  $r = $pg.Current.BoundingRectangle; [void][Hand]::SetCursorPos([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height * 0.6)); foreach($k in 1..60){ if(Seen (Id $pg 'bottom')){ break }; [Hand]::Wheel(-120) }; Start-Sleep 1; Shot 'human-bottom'; Mid (Id $pg 'bottom'); Start-Sleep 1
  $hand = Grade $pg; Ok ($hand -match '결과 8/9' -or (-not $ko -and $hand -match '결과 7/9')) ('손으로 한 결과: ' + $hand); Shot 'human-done'; RecOff '연습장'
  Inv (Id $pg 'reset'); Ok (Until { (Names $pg '^아직 시작 전이에요').Count } 10) '화면을 처음으로 되돌림'; Start-Sleep 1
  Ok (Push '▶ 실행') '[▶ 실행] — 녹화한 것만'; $e = RunEnd $dir 240; Shot 'human-replay'; Tail $dir 70
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); $again = Grade $pg; Ok ($again -eq $hand -and $again -ne '') ("재생한 결과가 손으로 한 것과 같음`n     손   $hand`n     재생 $again")
  if($e -notlike '=== 끝까지*'){ [Hand]::Key(0x78); [void](Until { (LogText $dir) -match '(?m)=== 멈춤' } 20) }
  [void](Until { $x = Win '매크로 설계소'; if($x){ Part $x '*끝까지 했어요*' } } 20)
}
$rooms = @((Ws).loops).Count
