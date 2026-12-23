# 개발용(E4): 진짜 윈도우에서 사람처럼 써 보는 시험 (Windows PowerShell 5.1).  powershell -STA -File _dev\win\run.ps1 -App <...\macro-studio> -Out <결과 폴더>
# - ① MacroStudio.pyw(또는 STUDIO.bat) → 창이 뜨고 화면과 PC 쪽이 이어짐 ② [▶ 실행] → 연습장 9/9 ③ 새 작업방에서 [● 녹화] → 단추·글자 → F9 → 목록에 들어옴 ④ 녹화한 것을 [▶ 실행] → 그대로 됨 ⑤ 닫으면 저장
# - 마우스·키보드를 진짜로 움직이므로 쓰고 있는 PC 에서는 돌리지 말 것 (GitHub 의 빌린 윈도우용)
param([string]$App, [string]$Out, [string]$How = 'py', [string]$Lang = 'ps')   # How: py = MacroStudio.pyw(파이썬), bat = STUDIO.bat · Lang = 매크로 종류(ps 무설치 · py 파이썬)
$ErrorActionPreference = 'Stop'; $script:pass = 0; $script:fail = 0
[void][System.IO.Directory]::CreateDirectory($Out); [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes, WindowsBase
$wake = "try { [void][System.Windows.Automation.ClientSettings].GetMethod('RegisterClientSideProviders').Invoke(`$null, @(,[System.Windows.Automation.ClientSideProviderDescription[]]@())) } catch {}"   # 앱의 UIA_WAKE 와 같은 줄
Invoke-Expression $wake
Add-Type @"
using System; using System.Runtime.InteropServices;
public class Hand {
  [StructLayout(LayoutKind.Sequential)] struct MI { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KI { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public MI m; [FieldOffset(0)] public KI k; }
  [StructLayout(LayoutKind.Sequential)] struct IN { public uint type; public U u; }
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, IN[] i, int size);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern uint MapVirtualKey(uint c, uint t);   // 스캔 코드: 파이썬 keyboard 부품은 이것으로 단축키를 봄
  static void M(uint f) { var a = new IN[1]; a[0].type = 0; a[0].u.m.flags = f; if (SendInput(1, a, Marshal.SizeOf(typeof(IN))) != 1) throw new Exception("마우스를 못 움직임 " + Marshal.GetLastWin32Error()); }
  public static void Click(int x, int y) { SetCursorPos(x, y); System.Threading.Thread.Sleep(250); M(2); System.Threading.Thread.Sleep(60); M(4); System.Threading.Thread.Sleep(500); }
  public static void Key(ushort vk) { var a = new IN[1]; a[0].type = 1; a[0].u.k.vk = vk; a[0].u.k.scan = (ushort)MapVirtualKey(vk, 0); SendInput(1, a, Marshal.SizeOf(typeof(IN))); System.Threading.Thread.Sleep(40); a[0].u.k.flags = 2; SendInput(1, a, Marshal.SizeOf(typeof(IN))); System.Threading.Thread.Sleep(90); }
}
"@
[void][Hand]::SetProcessDPIAware()
$AE = [System.Windows.Automation.AutomationElement]; $TS = [System.Windows.Automation.TreeScope]; $utf8 = New-Object System.Text.UTF8Encoding $false
function Ok($c, [string]$m){ if($c){ $script:pass++; Write-Host ('  ✔ ' + $m) } else { $script:fail++; Write-Host ('✗ ' + $m); if($script:fail -le 8){ try { Look $m } catch {} } } }
function Until([scriptblock]$f, [double]$sec){ $t = [DateTime]::Now.AddSeconds($sec); while($true){ $v = $null; try { $v = & $f } catch {}; if($v){ return $v }; if([DateTime]::Now -gt $t){ return $null }; Start-Sleep -Milliseconds 300 } }
$script:shot = 0
function Shot([string]$n){ try { $b = [System.Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size); $script:shot++; $i.Save((Join-Path $Out ('{0:00}-{1}.png' -f $script:shot, $n))); $g.Dispose(); $i.Dispose() } catch { Write-Host ('  (사진 실패: ' + $_.Exception.Message + ')') } }
function Win([string]$name){ foreach($w in $AE::RootElement.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)){ if($w.Current.Name -eq $name -and $w.Current.ClassName -ne '#32770'){ return $w } }; return $null }   # #32770 = 안내 상자(이름이 같음)
function Look([string]$why){   # 사진은 밖에서 못 볼 수 있어, 떠 있는 창과 그 안의 글을 기록에
  Write-Host ("  --- 지금 화면 ($why)"); foreach($w in $AE::RootElement.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)){ try {
    $c = $w.Current; Write-Host ("  [창] '" + $c.Name + "' · " + $c.ClassName + ' · ' + $c.BoundingRectangle + ' · pid ' + $c.ProcessId); if($c.ClassName -in 'Progman', 'Shell_TrayWnd', 'WorkerW'){ continue }
    $n = 0; foreach($e in $w.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)){ try { $t = [string]$e.Current.Name; if($t.Trim() -ne ''){ $n++; if($n -le $(if($c.Name -like '매크로 설계소*' -or $c.Name -like '동작 녹화*'){ 26 } else { 8 })){ Write-Host ('     ' + $e.Current.ControlType.ProgrammaticName.Replace('ControlType.', '') + ': ' + $t.Substring(0, [Math]::Min(150, $t.Length)).Replace("`n", ' / ')) } } } catch {} }
  } catch {} }
  $er = Join-Path $env:LOCALAPPDATA 'MacroStudio\error.txt'; if(Test-Path -LiteralPath $er){ Write-Host ([System.IO.File]::ReadAllText($er, $utf8)) }
  Write-Host ('  프로그램: ' + $(if($p){ if($p.HasExited){ '끝남 ' + $p.ExitCode } else { '돌고 있음' } } else { '없음' }))
}
function Part($w, [string]$like, [string]$type = ''){ foreach($e in $w.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)){ try { if($e.Current.Name -like $like -and ($type -eq '' -or $e.Current.ControlType.ProgrammaticName -eq "ControlType.$type")){ return $e } } catch {} }; return $null }
function Push([string]$like){ $b = Until { $w = Win '매크로 설계소'; if($w){ $p = Part $w $like 'Button'; if($p -and $p.Current.IsEnabled){ $p } } } 25; if(-not $b){ return $false }; $b.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke(); return $true }
function Ws(){ return ([System.IO.File]::ReadAllText((Join-Path $App 'program\workspace.json'), $utf8) | ConvertFrom-Json) }
function LogText([string]$dir){ $d = Join-Path (Join-Path $App $dir) '실행기록'; if(-not (Test-Path -LiteralPath $d)){ return '' }; $f = @(Get-ChildItem -LiteralPath $d -Filter '*.log' | Sort-Object Name)[-1]; $s = New-Object System.IO.FileStream $f.FullName, 'Open', 'Read', 'ReadWrite'; $r = New-Object System.IO.StreamReader $s, $utf8; try { return $r.ReadToEnd() } finally { $r.Dispose() } }
function Dates(){   # 진짜 엣지의 날짜 조각이 어떻게 보이는지 (이름·범위·값·형제)
  $all = [System.Windows.Automation.Condition]::TrueCondition; $sp = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Spinner); $raw = [System.Windows.Automation.TreeWalker]::RawViewWalker
  foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.Name -notlike '매크로 연습장*' -and $w.Current.Name -notlike '칸 시험 |*'){ continue }
    foreach($e in $w.FindAll($TS::Descendants, $sp)){ try {
      $o = $null; $g = ''; if($e.TryGetCurrentPattern([System.Windows.Automation.RangeValuePattern]::Pattern, [ref]$o)){ $g = "$($o.Current.Minimum)~$($o.Current.Maximum) = $($o.Current.Value)" }; $v = ''; if($e.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$o)){ $v = $o.Current.Value }
      $up = $raw.GetParent($e); $kids = @($up.FindAll($TS::Children, $sp) | ForEach-Object { $_.Current.Name }) -join ','; $sib = ''; $x = $raw.GetFirstChild($up); while($x){ $sib += $x.Current.ControlType.ProgrammaticName.Replace('ControlType.', '') + "'" + $x.Current.Name + "' "; $x = $raw.GetNextSibling($x) }
      $chain = ''; $x = $up; for($i = 0; $i -lt 5 -and $x; $i++){ $chain += $x.Current.ControlType.ProgrammaticName.Replace('ControlType.', '') + "'" + $x.Current.Name + "' < "; $x = $raw.GetParent($x) }
      Write-Host ("  [조각] '" + $e.Current.Name + "' 범위 $g · 글 '$v' · 키보드 " + $e.Current.HasKeyboardFocus + ' · 크기 ' + $e.Current.BoundingRectangle + "`n     형제(FindAll) $kids · 형제(하나씩) $sib`n     위로 $chain")
    } catch { Write-Host ('  [조각] ' + $_.Exception.Message) } } }
}
function Pages(){   # 떠 있는 창(위에서부터)과 브라우저의 쪽 주소가 어떻게 보이는지
  Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public class Wl { delegate bool EP(IntPtr h, IntPtr l); [DllImport("user32.dll")] static extern bool EnumWindows(EP f, IntPtr l); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n); [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i); [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
 public static string[] All() { List<string> r = new List<string>(); EnumWindows(delegate (IntPtr h, IntPtr l) { if (IsWindowVisible(h)) { StringBuilder c = new StringBuilder(80), t = new StringBuilder(200); GetClassName(h, c, 80); GetWindowText(h, t, 200); int k = 0; DwmGetWindowAttribute(h, 14, out k, 4); r.Add(h.ToInt64() + " " + c + " '" + t + "' 내려짐=" + IsIconic(h) + " 가려둠=" + k + " ex=" + GetWindowLong(h, -20).ToString("x")); } return true; }, IntPtr.Zero); return r.ToArray(); } }
"@
  Start-Process 'https://example.com/a/b?menuId=3&token=abc#/list?x=1'; Start-Sleep 6
  $dc = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Document)
  foreach($x in [Wl]::All()){ Write-Host ('  [보이는 창] ' + $x); if($x -notmatch '^(\d+) Chrome_WidgetWin_'){ continue }
    $sw = [Diagnostics.Stopwatch]::StartNew(); $e = $AE::FromHandle([IntPtr][long]$Matches[1]); $d = $e.FindFirst($TS::Descendants, $dc); $ms = $sw.ElapsedMilliseconds
    if($d){ $o = $null; $v = '(값 없음)'; if($d.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$o)){ $v = $o.Current.Value }; Write-Host ("     [문서] '" + $d.Current.Name + "' 주소 '" + $v + "' · 화면 밖 " + $d.Current.IsOffscreen + " · id '" + $d.Current.AutomationId + "' · 창 이름 '" + $e.Current.Name + "' · ${ms}ms") } else { Write-Host "     [문서 없음] ${ms}ms" } }
  $sh = New-Object -ComObject Shell.Application; $sh.MinimizeAll(); Start-Sleep 2; Write-Host '  -- 모두 내린 뒤'; foreach($x in [Wl]::All()){ Write-Host ('  [보이는 창] ' + $x) }; $sh.UndoMinimizeALL(); Start-Sleep 2
}
function Chain($e){ $w = [System.Windows.Automation.TreeWalker]::RawViewWalker; $o = ''; for($i = 0; $i -lt 40 -and $e; $i++){ $c = $e.Current; $o += $c.ControlType.ProgrammaticName.Replace('ControlType.', '') + '/' + $c.ClassName + $(if($c.NativeWindowHandle){ '#' + $c.NativeWindowHandle }) + ' < '; $e = $w.GetParent($e) }; return $o }
function Furniture(){   # 브라우저 창의 단추와 쪽의 단추가 나무에서 어떻게 다른지 · 알림창(confirm)이 떠 있을 때의 키보드 자리
  $h = Join-Path $Out 'ask.html'; [System.IO.File]::WriteAllText($h, '<!doctype html><html lang="ko"><meta charset="utf-8"><title>가구 시험</title><p>내용</p><button>닫기</button> <button>확인</button><script>setTimeout(function(){ confirm("정말 할까요?") }, 2500)</script>', $utf8)
  Start-Process $h; $true1 = [System.Windows.Automation.Condition]::TrueCondition; $bt = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
  foreach($t in 2, 5){ Start-Sleep $t; Write-Host "  == $t 초 뒤 · 키보드: $(try { $AE::FocusedElement.Current.Name } catch {}) | $(try { Chain $AE::FocusedElement } catch {})"
    foreach($w in $AE::RootElement.FindAll($TS::Children, $true1)){ if($w.Current.ClassName -notlike 'Chrome_WidgetWin_*'){ continue }; Write-Host ("  [브라우저 창] '" + $w.Current.Name + "' " + $w.Current.ClassName + '#' + $w.Current.NativeWindowHandle + ' ' + $w.Current.FrameworkId)
      foreach($b in $w.FindAll($TS::Descendants, $bt)){ if($b.Current.Name -match '닫기|확인|취소|최소화|Close|OK|Cancel|새로|Refresh'){ Write-Host ("     '" + $b.Current.Name + "' 화면 밖 " + $b.Current.IsOffscreen + ' ' + $b.Current.FrameworkId + ' ' + $b.Current.BoundingRectangle + ' | ' + (Chain $b)) } } } }
  [Hand]::Key(0x1B)
}
function Tail([string]$dir, [int]$n = 14){ Write-Host "  --- 실행 기록 끝 ($dir)"; foreach($x in @((LogText $dir) -split '\r?\n' | Where-Object { $_ -ne '' } | Select-Object -Last $n)){ Write-Host ('     ' + $x) } }
function RunEnd([string]$dir, [double]$sec){   # 끝난 줄을 돌려줌. 기록이 60초 동안 그대로면 멈춘 것으로 보고 화면·기록을 남김
  $end = [DateTime]::Now.AddSeconds($sec); $was = ''; $at = [DateTime]::Now
  while([DateTime]::Now -lt $end){
    $t = ''; try { $t = LogText $dir } catch {}; if($t -match '(?m)=== (끝까지|멈춤|끝냄|오류)[^\r\n]*'){ $r = $Matches[0]; if($r -notlike '=== 끝까지*'){ Tail $dir }; return $r }
    if($t -ne $was){ $was = $t; $at = [DateTime]::Now } elseif(([DateTime]::Now - $at).TotalSeconds -gt $(if($was -eq '' -and $Lang -eq 'py'){ 240 } else { 60 })){ break }; Start-Sleep -Milliseconds 400   # 파이썬은 처음에 부품을 설치하느라 오래 걸림
  }
  Tail $dir; try { Look '매크로가 멈춰 있음' } catch {}; return $null
}

Write-Host ("PowerShell $($PSVersionTable.PSVersion) · $([Environment]::OSVersion.VersionString) · 화면 $([System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Size) · 언어 $((Get-Culture).Name) · 매크로 $Lang · 대화형 $([Environment]::UserInteractive)")
$p = $null; $q = $null
try {
  Write-Host '① 프로그램 열기'
  if($How -eq 'py'){
    $py = (Get-Command python).Source; & $py (Join-Path (Split-Path -Parent $PSScriptRoot) 'win_py_test.py') $App; Ok ($LASTEXITCODE -eq 0) '파이썬 프로그램의 윈도우 부분 시험'
    foreach($x in 'workspace.json', 'backup'){ $x = Join-Path $App ('program\' + $x); if(Test-Path -LiteralPath $x){ Remove-Item -LiteralPath $x -Recurse } }
    $p = Start-Process -FilePath (Join-Path (Split-Path -Parent $py) 'pythonw.exe') -ArgumentList ('"' + (Join-Path $App 'MacroStudio.pyw') + '"') -PassThru
  } else { $p = Start-Process -FilePath $env:ComSpec -ArgumentList ('/c ""' + (Join-Path $App 'STUDIO.bat') + '""') -PassThru }
  $w = Until { Win '매크로 설계소' } 60; Ok $w '창이 뜸'; Shot 'open'
  Ok (Until { Test-Path -LiteralPath (Join-Path $App 'tools\macros.json') } 60) '화면이 뜨고 PC 쪽과 이어짐 (도구 파일을 씀)'; Shot 'boot'
  Ok ((Ws).loops[0].name -eq '연습장') '웹에서 만든 작업방이 들어옴'
  if(-not (Until { $x = Win '매크로 설계소'; if($x){ Part $x '▶ 실행' 'Button' } } 30)){ Ok $false '창 안의 단추가 보임'; throw '창 안을 볼 수 없어 여기서 멈춤' }
  Write-Host '② 연습장 끝까지'
  try { [System.Windows.Forms.Clipboard]::Clear() } catch {}
  Ok (Push '▶ 실행') '[▶ 실행]'; Start-Sleep 12; Shot 'practice'
  $e = RunEnd 'macro-1' 240; Shot 'practice-end'; Ok ($e -like '=== 끝까지*') ('매크로가 끝까지 감: ' + $e)
  if($e -notlike '=== 끝까지*'){ try { Dates } catch { Write-Host $_.Exception.Message } }
  if(-not $e){ [Hand]::Key(0x78); $x = Until { if((LogText 'macro-1') -match '(?m)=== 멈춤[^\r\n]*'){ $Matches[0] } } 20; Ok $x ('F9 로 멈춤: ' + $x) }
  $c = ''; try { $c = [System.Windows.Forms.Clipboard]::GetText() } catch {}; Ok ($c -match '9/9') ('연습장 채점 9/9: ' + $c)
  Ok (Until { $x = Win '매크로 설계소'; if($x){ Part $x '*끝까지 했어요*' } } 20) '프로그램에 결과가 나옴'; Shot 'result'
  [System.IO.File]::WriteAllText((Join-Path $Out 'practice-log.txt'), (LogText 'macro-1'), $utf8)
  try { Pages; Furniture } catch { Write-Host $_.Exception.Message }
  Write-Host '② -2 날짜·시간·숫자·목록·체크 칸'
  Ok (Push '칸 시험*') '[칸 시험] 작업방 고르기'; Start-Sleep 1; Ok (Push '▶ 실행') '[▶ 실행]'; $e = RunEnd 'macro-2' 150; Shot 'times'; Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e)
  $want = '09:30 | 14:05 | 2026-12-22 | 2027-01-04T18:20 | 2026-11 | 2026-W07 | 42 | 회계팀 | 켜짐'; $tt = ''; foreach($w in $AE::RootElement.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)){ if($w.Current.Name -like '칸 시험 |*'){ $tt = $w.Current.Name } }
  Ok ($tt.Contains($want)) ('값이 정말 들어감: ' + $tt)
  if($e -notlike '=== 끝까지*'){ try { Dates } catch { Write-Host $_.Exception.Message }; [Hand]::Key(0x78); [void](Until { (LogText 'macro-2') -match '(?m)=== 멈춤' } 20) }
  [void](Until { $x = Win '매크로 설계소'; if($x){ Part $x '*끝까지 했어요*' } } 20)
  Write-Host '③ 녹화'
  $flag = Join-Path $Out 'target.txt'; $tp = Join-Path $Out 'target.ps1'
  [System.IO.File]::WriteAllText($tp, @'
param([string]$Flag)
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$f = New-Object System.Windows.Forms.Form; $f.Text = '시험 창'; $f.StartPosition = 'Manual'; $f.Location = New-Object System.Drawing.Point 40, 40; $f.Size = New-Object System.Drawing.Size 380, 200; $f.TopMost = $true
$b = New-Object System.Windows.Forms.Button; $b.Text = '시험 단추'; $b.SetBounds(20, 20, 140, 36)
$t = New-Object System.Windows.Forms.TextBox; $t.AccessibleName = '시험 칸'; $t.SetBounds(20, 80, 300, 28); $f.Controls.AddRange(@($b, $t)); $script:n = 0
$b.Add_Click({ $script:n++; $t.Text = ''; [System.IO.File]::AppendAllText($Flag, "click`r`n") }); $t.Add_TextChanged({ if($t.Text -ne ''){ [System.IO.File]::AppendAllText($Flag, 'text=' + $t.Text + "`r`n") } })
[System.Windows.Forms.Application]::Run($f)
'@, (New-Object System.Text.UTF8Encoding $true))
  $q = Start-Process powershell -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -STA -File "' + $tp + '" -Flag "' + $flag + '"') -PassThru
  $tw = Until { Win '시험 창' } 30; Ok $tw '시험 창이 뜸'
  # 옛날식 프로그램의 단추가 PowerShell 매크로에서 무엇으로 보이나: 그냥 부를 때 / 앱의 한 줄을 먼저 부를 때
  $ask = 'Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, WindowsBase; WAKE; foreach($w in [System.Windows.Automation.AutomationElement]::RootElement.FindAll(2, [System.Windows.Automation.Condition]::TrueCondition)){ if($w.Current.ProcessId -eq ' + $q.Id + '){ foreach($e in $w.FindAll(4, [System.Windows.Automation.Condition]::TrueCondition)){ [Console]::Write($e.Current.ControlType.ProgrammaticName + '' '') } } }'
  $seen = foreach($k in '', $wake){ $c = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($ask.Replace('WAKE', $k))); (& powershell -NoProfile -EncodedCommand $c 2>$null | Out-String).Trim() }
  Write-Host ('  [단추 종류] 그냥: ' + $seen[0] + ' · 먼저 켜고: ' + $seen[1]); Ok ($seen[1] -match 'ControlType\.Button') '옛날식 프로그램의 단추를 단추로 봄'
  Ok (Push '+ 새 작업방') '[+ 새 작업방]'; Ok (Until { @((Ws).loops).Count -eq 3 } 15) '새 작업방이 저장됨'
  # 녹화기는 프로그램이 보낸 입력을 일부러 안 적음(제 재생을 다시 녹화하지 않게) → 이 시험의 마우스·키보드도 프로그램이 보낸 것이라, 시험용 폴더의 녹화기만 그 거르기를 끔
  $rf = Join-Path $App 'tools\record.ps1'; $rt = [System.IO.File]::ReadAllText($rf, $utf8); $r2 = $rt.Replace('if ((m.flags & 3) == 0) {', 'if (true) {').Replace('if ((k.flags & 0x10) == 0 && (down || up)) {', 'if (down || up) {')
  Ok (-not $r2.Contains('(m.flags & 3) == 0') -and -not $r2.Contains('(k.flags & 0x10) == 0 && (down') -and $r2.Length -lt $rt.Length) '(시험용 녹화기로 바꿈)'; [System.IO.File]::WriteAllText($rf, $r2, (New-Object System.Text.UTF8Encoding $true))
  Ok (Push '● 녹화') '[● 녹화]'; $rw = Until { Win '동작 녹화 — 매크로 설계소' } 40; Ok $rw '녹화 창이 뜸'; Start-Sleep 3; Shot 'record'
  $r = (Part $tw '시험 단추' 'Button').Current.BoundingRectangle; [Hand]::Click([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2))
  $r = (Part $tw '시험 칸').Current.BoundingRectangle; [Hand]::Click([int]($r.X + 40), [int]($r.Y + $r.Height / 2))
  foreach($k in 0x41, 0x42, 0x43){ [Hand]::Key($k) }; Start-Sleep 1; Shot 'recorded'; [Hand]::Key(0x78)
  $s = Until { $x = @((Ws).loops[2].steps); if($x.Count -gt 0){ ,$x } } 30; $j = $s | ConvertTo-Json -Depth 8 -Compress
  Ok ($j -match '시험 단추') ('단추를 이름으로 녹화: ' + $j); Ok ($j -match '(?i)"abc"') '친 글자를 녹화'; Shot 'recorded-end'
  Write-Host '④ 녹화한 것을 실행'
  [System.IO.File]::WriteAllText($flag, ''); Ok (Push '▶ 실행') '[▶ 실행]'; $dir = [string](Ws).loops[2].folder; $e = RunEnd $dir 90; Shot 'replay'
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); $got = [System.IO.File]::ReadAllText($flag, $utf8); Ok ($got -match 'click' -and $got -match '(?i)text=abc') ('단추가 눌리고 글자가 들어감: ' + ($got -replace '\r?\n', ' / '))
  [System.IO.File]::WriteAllText((Join-Path $Out 'replay-log.txt'), (LogText $dir), $utf8)
  Ok (Until { $x = Win '매크로 설계소'; if($x){ Part $x '*끝까지 했어요*' } } 20) '녹화한 것도 결과가 나옴'   # 도는 중에 닫으면 한 번 물으므로 끝난 것을 보고 닫음
  Write-Host '⑤ 닫기'
  $w = Win '매크로 설계소'; $w.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).Close(); Ok ($p.WaitForExit(20000)) '프로그램이 닫힘'; Ok (@((Ws).loops).Count -eq 3) '작업방이 남아 있음'
} catch { $script:fail++; Write-Host ('✗ 시험이 멈춤: ' + $_.Exception.Message + ' @' + $_.InvocationInfo.ScriptLineNumber); Shot 'stopped'; try { Look '멈춘 때' } catch {} }
finally {
  foreach($x in @($q, $p)){ if($x -and -not $x.HasExited){ & taskkill /PID $x.Id /T /F 2>$null | Out-Null } }   # 이 시험이 켠 것만
  $f = Join-Path $App 'program\workspace.json'; if(Test-Path -LiteralPath $f){ Copy-Item -LiteralPath $f -Destination $Out }
}
Write-Host ("윈도우 시험: $script:pass 통과 / $script:fail 실패"); exit $(if($script:fail){ 1 } else { 0 })
