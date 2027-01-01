# 개발용(E4): 진짜 윈도우에서 사람처럼 써 보는 시험 (Windows PowerShell 5.1).  powershell -STA -File _dev\win\run.ps1 -App <...\macro-studio> -Out <결과 폴더>
# - ① MacroStudio.pyw(또는 STUDIO.bat) → 창이 뜨고 화면과 PC 쪽이 이어짐 ② [▶ 실행] → 연습장 9/9, 칸 값 넣기, 시작 화면 맞추기 ③ 새 작업방에서 [● 녹화] → 단추·글자 → F9 → 목록에 들어옴 ④ 녹화한 것을 [▶ 실행] → 그대로 됨 ④-2 엣지 알림창(confirm·alert)의 [확인]을 녹화 → 재생 ⑤ 바탕화면 아이콘 만들기 ⑥ 닫으면 저장 ⑦ 닫은 채 Ctrl+Alt+1 두 번 → 한 번만 돎 ⑧ 작업 스케줄러: 정한 시각에 저절로 돎 · 사람 없으면 끝냄 · F9 = 이번엔 안 함 · 잠긴 화면이면 안 함
# - 마우스·키보드를 진짜로 움직이므로 쓰고 있는 PC 에서는 돌리지 말 것 (GitHub 의 빌린 윈도우용)
param([string]$App, [string]$Out, [string]$How = 'py', [string]$Lang = 'ps', [string]$Half = 'a')   # How: py = MacroStudio.pyw(파이썬), bat = STUDIO.bat(파이썬 없이 받은 것), own = STUDIO.bat(파이썬이 같이 든 것, own.ps1 다음에) · Lang = 매크로 종류(ps 무설치 · py 파이썬) · Half = a: 프로그램 전체 + 녹화→재생, b: 녹화→고치기→실행(edits.ps1). 나란히 돌리려고 나눔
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
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowW(string c, string t);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RB r);
  [DllImport("user32.dll")] static extern bool GetWindowDisplayAffinity(IntPtr h, out uint n);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(PB p);
  public struct RB { public int l, t, r, b; } public struct PB { public int x, y; }
  public static string Strip() {   // 🪧 도는 중 띠: 보이나 · 어디 · 마우스가 지나가나 · 앞 창을 안 뺏나 · 화면 찍기에서 빠지나
    IntPtr h = FindWindowW("MacroStudioStrip", null); if (h == IntPtr.Zero) return "없음"; RB r; GetWindowRect(h, out r); uint a; GetWindowDisplayAffinity(h, out a); PB p; p.x = (r.l + r.r) / 2; p.y = (r.t + r.b) / 2;
    return (IsWindowVisible(h) ? "보임" : "숨음") + (WindowFromPoint(p) != h ? " 지나감" : " 막음") + (GetForegroundWindow() != h ? " 안뺏음" : " 뺏음") + " 찍기" + a + " " + (r.r - r.l) + "x" + (r.b - r.t) + "@" + r.l + "," + r.t;
  }
  delegate bool EachW(IntPtr h, IntPtr p); [DllImport("user32.dll")] static extern bool EnumWindows(EachW f, IntPtr p); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, System.Text.StringBuilder s, int n);
  public static string Ring() {   // 👀 빨간 동그라미: 2초만 떠서 접근성으로 창을 훑으면 그사이 사라질 수 있음(답 없는 창이 하나라도 있으면 느림) → 윈도우에 바로 물음
    string o = ""; EnumWindows(delegate(IntPtr h, IntPtr p) { if (!IsWindowVisible(h)) return true; RB r; GetWindowRect(h, out r); int w = r.r - r.l, t = r.b - r.t; if (w < 100 || w > 320 || Math.Abs(w - t) > 3) return true;
      System.Text.StringBuilder c = new System.Text.StringBuilder(80); GetClassNameW(h, c, 80); if (!c.ToString().StartsWith("WindowsForms10")) return true; o = (r.l + w / 2) + "," + (r.t + t / 2) + " 지름 " + w; return false; }, IntPtr.Zero); return o;
  }
  [DllImport("user32.dll")] static extern uint MapVirtualKey(uint c, uint t);   // 스캔 코드: 파이썬 keyboard 부품은 이것으로 단축키를 봄
  static void M(uint f) { var a = new IN[1]; a[0].type = 0; a[0].u.m.flags = f; if (SendInput(1, a, Marshal.SizeOf(typeof(IN))) != 1) throw new Exception("마우스를 못 움직임 " + Marshal.GetLastWin32Error()); }
  public static void Click(int x, int y) { SetCursorPos(x, y); System.Threading.Thread.Sleep(250); M(2); System.Threading.Thread.Sleep(60); M(4); System.Threading.Thread.Sleep(500); }
  public static void Right(int x, int y) { SetCursorPos(x, y); System.Threading.Thread.Sleep(250); M(8); System.Threading.Thread.Sleep(60); M(16); System.Threading.Thread.Sleep(500); }
  public static void Wheel(int d) { var a = new IN[1]; a[0].type = 0; a[0].u.m.flags = 0x800; a[0].u.m.data = unchecked((uint)d); SendInput(1, a, Marshal.SizeOf(typeof(IN))); System.Threading.Thread.Sleep(120); }
  public static void Twice(int x, int y) { SetCursorPos(x, y); System.Threading.Thread.Sleep(250); for (int i = 0; i < 2; i++) { M(2); System.Threading.Thread.Sleep(40); M(4); System.Threading.Thread.Sleep(70); } System.Threading.Thread.Sleep(500); }
  public static void Drag(int x, int y, int x2, int y2) { SetCursorPos(x, y); System.Threading.Thread.Sleep(250); M(2); for (int i = 1; i <= 12; i++) { System.Threading.Thread.Sleep(30); SetCursorPos(x + (x2 - x) * i / 12, y + (y2 - y) * i / 12); M(1); } System.Threading.Thread.Sleep(120); M(4); System.Threading.Thread.Sleep(500); }
  public static void Hold(ushort a, ushort c) { K(a, 0); K(c, 0); K(c, 2); K(a, 2); System.Threading.Thread.Sleep(150); }
  static uint Ex(ushort v) { return (v >= 0x21 && v <= 0x28) || v == 0x2D || v == 0x2E || (v >= 0x5B && v <= 0x5D) || v == 0x90 ? 1u : 0u; }   // 진짜 자판의 화살표·Home·End·Win 키는 '확장 키'로 옴
  public static void Tabs(int n) { K(0x12, 0); for (int i = 0; i < n; i++) { K(9, 0); K(9, 2); System.Threading.Thread.Sleep(300); } K(0x12, 2); System.Threading.Thread.Sleep(700); }   // Alt 를 누른 채 Tab n 번
  static void K(ushort vk, uint f) { f |= Ex(vk); var a = new IN[1]; a[0].type = 1; a[0].u.k.vk = vk; a[0].u.k.scan = (ushort)MapVirtualKey(vk, 0); a[0].u.k.flags = f; SendInput(1, a, Marshal.SizeOf(typeof(IN))); System.Threading.Thread.Sleep(40); }
  public static void Chord(ushort a, ushort b, ushort c) { K(a, 0); K(b, 0); K(c, 0); K(c, 2); K(b, 2); K(a, 2); }
  public static void Key(ushort vk) { var a = new IN[1]; a[0].type = 1; a[0].u.k.vk = vk; a[0].u.k.scan = (ushort)MapVirtualKey(vk, 0); a[0].u.k.flags = Ex(vk); SendInput(1, a, Marshal.SizeOf(typeof(IN))); System.Threading.Thread.Sleep(40); a[0].u.k.flags = 2 | Ex(vk); SendInput(1, a, Marshal.SizeOf(typeof(IN))); System.Threading.Thread.Sleep(90); }
}
"@
[void][Hand]::SetProcessDPIAware()
$AE = [System.Windows.Automation.AutomationElement]; $TS = [System.Windows.Automation.TreeScope]; $utf8 = New-Object System.Text.UTF8Encoding $false
function Ok($c, [string]$m){ if($c){ $script:pass++; Write-Host ('  ✔ ' + $m) } else { $script:fail++; Write-Host ('✗ ' + $m); if($script:fail -le 8){ try { Look $m } catch {} } } }
function Until([scriptblock]$f, [double]$sec){ $t = [DateTime]::Now.AddSeconds($sec); while($true){ $v = $null; try { $v = & $f } catch {}; if($v){ return $v }; if([DateTime]::Now -gt $t){ return $null }; Start-Sleep -Milliseconds 300 } }
$script:shot = 0
function Shot([string]$n){ try { $b = [System.Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size); $script:shot++; $i.Save((Join-Path $Out ('{0:00}-{1}.png' -f $script:shot, $n))); $g.Dispose(); $i.Dispose() } catch { Write-Host ('  (사진 실패: ' + $_.Exception.Message + ')') } }
function Wins(){   # 맨 위 창 목록. 창이 막 생기고 닫히는 순간엔 윈도우가 가끔 목록 대신 오류(0x8000FFFF)를 줌 (r71) → 잠깐 뒤 다시, 세 번째도 안 되면 그대로 오류
  foreach($i in 1..3){ try { return @($AE::RootElement.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)) } catch { if($i -eq 3){ throw }; Start-Sleep -Milliseconds 200 } }
}
function Win([string]$name){ foreach($w in (Wins)){ if($w.Current.Name -eq $name -and $w.Current.ClassName -ne '#32770'){ return $w } }; return $null }   # #32770 = 안내 상자(이름이 같음)
function Look([string]$why){   # 사진은 밖에서 못 볼 수 있어, 떠 있는 창과 그 안의 글을 기록에
  Write-Host ("  --- 지금 화면 ($why)"); foreach($w in (Wins)){ try {
    $c = $w.Current; Write-Host ("  [창] '" + $c.Name + "' · " + $c.ClassName + ' · ' + $c.BoundingRectangle + ' · pid ' + $c.ProcessId); if($c.ClassName -in 'Progman', 'Shell_TrayWnd', 'WorkerW'){ continue }
    $n = 0; $rn = @(); if($c.Name -like '매크로 설계소*'){ try { $rn = @((Ws).loops | ForEach-Object { [string]$_.name }) } catch {} }   # 작업방 이름은 빼고 (결과 글이 보이게)
    foreach($e in $w.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)){ try { $t = [string]$e.Current.Name; if($t.Trim() -ne '' -and $t -notlike '*할 일 더 보기' -and -not ($c.Name -like '매크로 설계소*' -and $rn -contains $t)){ $n++; if($n -le $(if($c.Name -like '매크로 설계소*' -or $c.Name -like '동작 녹화*'){ 45 } else { 8 })){ Write-Host ('     ' + $e.Current.ControlType.ProgrammaticName.Replace('ControlType.', '') + ': ' + $t.Substring(0, [Math]::Min(150, $t.Length)).Replace("`n", ' / ')) } } } catch {} }
  } catch {} }
  $er = Join-Path $env:LOCALAPPDATA 'MacroStudio\error.txt'; if(Test-Path -LiteralPath $er){ Write-Host ([System.IO.File]::ReadAllText($er, $utf8)) }
  try { $m = Get-CimInstance Win32_OperatingSystem; Write-Host ('  [메모리] 남은 램 ' + [int]($m.FreePhysicalMemory / 1024) + 'MB · 더 쓸 수 있는 것 ' + [int]($m.FreeVirtualMemory / 1024) + ' / ' + [int]($m.TotalVirtualMemorySize / 1024) + 'MB') } catch {}
  try { foreach($v in @(Get-WinEvent -FilterHashtable @{ LogName = 'Application', 'System'; Level = 1, 2; StartTime = [DateTime]::Now.AddMinutes(-3) } -MaxEvents 6 -ErrorAction Stop)){ $z = ([string]$v.Message -replace '\s+', ' '); Write-Host ('  [윈도우 기록] ' + $v.TimeCreated.ToString('HH:mm:ss') + ' ' + $v.ProviderName + ': ' + $z.Substring(0, [Math]::Min(260, $z.Length))) } } catch {}
  try { Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and [string]$_.CommandLine -like ('*' + $App + '*') } | ForEach-Object { $z = [string]$_.CommandLine; Write-Host ('  [도는 것] ' + $_.ProcessId + ' ← ' + $_.ParentProcessId + ' ' + $z.Substring(0, [Math]::Min(200, $z.Length))) } } catch {}
  Write-Host ('  프로그램: ' + $(if($p){ if($p.HasExited){ '끝남 ' + $p.ExitCode } else { '돌고 있음' } } else { '없음' }))
}
function Part($w, [string]$like, [string]$type = ''){ foreach($e in $w.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)){ try { if($e.Current.Name -like $like -and ($type -eq '' -or $e.Current.ControlType.ProgrammaticName -eq "ControlType.$type")){ return $e } } catch {} }; return $null }
function Home(){   # 매크로가 끝나면 내려가 있던 프로그램 창이 다시 맨 앞으로 — 그 뒤에 만짐(사람도 안 보이는 창은 못 누름). 안 돌아오면 그것도 잘못
  $w = Until { $x = Win '매크로 설계소'; $o = $null; if($x -and $x.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$o) -and [string]$o.Current.WindowVisualState -ne 'Minimized' -and (Part $x '*끝까지 했어요*')){ $x } } 20
  [void](Until { $AE::FromHandle([Hand]::GetForegroundWindow()).Current.Name -eq '매크로 설계소' } 5); $f = try { $AE::FromHandle([Hand]::GetForegroundWindow()).Current.Name } catch { '(없음)' }
  Ok ($w -and $f -eq '매크로 설계소') "끝나면 프로그램 창이 다시 맨 앞으로 (맨 앞: '$f')"; Start-Sleep -Milliseconds 500
}
function Push([string]$like){ $b = Until { $w = Win '매크로 설계소'; if($w){ $p = Part $w $like 'Button'; if($p -and $p.Current.IsEnabled){ $p } } } 25; if(-not $b){ return $false }; $b.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke(); if($like -eq '▶ 실행'){ $q = Until { $w = Win '매크로 설계소'; if($w){ Part $w '▶ 진짜로 실행' 'Button' } } 3; if($q){ if(-not $script:Asked){ $script:Asked = $true; Start-Sleep 1; Shot 'run-ask' }; $q.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke() } }; return $true }   # [▶ 실행] 뒤 '진짜로 실행할까요?' 가 뜨면 [▶ 진짜로 실행] (연습장은 안 물음)
function Ws(){ return ([System.IO.File]::ReadAllText((Join-Path $App 'program\workspace.json'), $utf8) | ConvertFrom-Json) }
function LogText([string]$dir){ $d = Join-Path (Join-Path $App $dir) '실행기록'; if(-not (Test-Path -LiteralPath $d)){ return '' }; $f = @(Get-ChildItem -LiteralPath $d -Filter '*.log' | Sort-Object Name)[-1]; $s = New-Object System.IO.FileStream $f.FullName, 'Open', 'Read', 'ReadWrite'; $r = New-Object System.IO.StreamReader $s, $utf8; try { return $r.ReadToEnd() } finally { $r.Dispose() } }
function Count([string]$dir, [string]$re){ $n = 0; foreach($f in Get-ChildItem -LiteralPath (Join-Path $App ($dir + '\실행기록')) -Filter '*.log' -ErrorAction SilentlyContinue){ $s = New-Object System.IO.FileStream $f.FullName, 'Open', 'Read', 'ReadWrite'; $r = New-Object System.IO.StreamReader $s, $utf8; try { $n += [regex]::Matches($r.ReadToEnd(), $re).Count } finally { $r.Dispose() } }; return $n }   # 모든 날짜의 기록 (0시를 넘기면 새 파일)
function Dates(){   # 진짜 엣지의 날짜 조각이 어떻게 보이는지 (이름·범위·값·형제)
  $all = [System.Windows.Automation.Condition]::TrueCondition; $sp = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Spinner); $raw = [System.Windows.Automation.TreeWalker]::RawViewWalker
  foreach($w in (Wins)){ if($w.Current.Name -notlike '매크로 연습장*' -and $w.Current.Name -notlike '칸 시험 |*'){ continue }
    foreach($e in $w.FindAll($TS::Descendants, $sp)){ try {
      $o = $null; $g = ''; if($e.TryGetCurrentPattern([System.Windows.Automation.RangeValuePattern]::Pattern, [ref]$o)){ $g = "$($o.Current.Minimum)~$($o.Current.Maximum) = $($o.Current.Value)" }; $v = ''; if($e.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$o)){ $v = $o.Current.Value }
      $up = $raw.GetParent($e); $kids = @($up.FindAll($TS::Children, $sp) | ForEach-Object { $_.Current.Name }) -join ','; $sib = ''; $x = $raw.GetFirstChild($up); while($x){ $sib += $x.Current.ControlType.ProgrammaticName.Replace('ControlType.', '') + "'" + $x.Current.Name + "' "; $x = $raw.GetNextSibling($x) }
      $chain = ''; $x = $up; for($i = 0; $i -lt 5 -and $x; $i++){ $chain += $x.Current.ControlType.ProgrammaticName.Replace('ControlType.', '') + "'" + $x.Current.Name + "' < "; $x = $raw.GetParent($x) }
      Write-Host ("  [조각] '" + $e.Current.Name + "' 범위 $g · 글 '$v' · 키보드 " + $e.Current.HasKeyboardFocus + ' · 크기 ' + $e.Current.BoundingRectangle + "`n     형제(FindAll) $kids · 형제(하나씩) $sib`n     위로 $chain")
    } catch { Write-Host ('  [조각] ' + $_.Exception.Message) } } }
}
function PyLook([string]$title){   # 파이썬 부품에 보이는 창 속 (PowerShell 과 다르게 전체 보기로 걸음): 브라우저면 문서만, 다른 프로그램이면 모두
  $f = Join-Path $Out 'look.py'; [System.IO.File]::WriteAllText($f, @'
import sys, time, traceback
sys.stdout.reconfigure(encoding='utf-8')
def main(title):
    import uiautomation as u
    u.SetGlobalSearchTimeout(1); f = u.GetFocusedControl(); t = f.GetTopLevelControl() if f else None
    print("  [파이썬] 키보드 자리 %s '%s' < 창 '%s' %s" % (f and f.ControlTypeName, f and f.Name, t and t.Name, t and t.ClassName))
    for x, y in (108, 161), (138, 109):
        p = u.ControlFromPoint(x, y); q = p.GetTopLevelControl() if p else None; print("  [파이썬] 자리 %d,%d = %s '%s' < '%s'" % (x, y, p and p.ControlTypeName, p and p.Name, q and q.Name))
    for w in u.GetRootControl().GetChildren():
        if title not in (w.Name or ''): continue
        web = (w.ClassName or '').startswith('Chrome_WidgetWin_'); print("  [파이썬이 본 창] '%s' %s %s" % (w.Name, w.ClassName, w.BoundingRectangle)); path = {}; t0 = time.time(); n = 0
        for c, d in u.WalkControl(w, maxDepth=40):
            n += 1; path[d] = '%s/%s' % (c.ControlTypeName[:-7], c.ClassName)
            if web and c.ControlTypeName != 'DocumentControl': continue
            v = ''
            try: p = c.GetPattern(u.PatternId.ValuePattern); v = p.Value if p else '(없음)'
            except Exception as e: v = '(오류 %s)' % e
            print("     %s%s '%s' id '%s' %s 화면 밖 %s · 켜짐 %s · 보통 보기 %s · 자식 %d · 값 '%s' | %s" % ('  ' * min(d, 6), path[d], c.Name, c.AutomationId, c.BoundingRectangle, c.IsOffscreen, c.IsEnabled, c.IsControlElement, len(c.GetChildren()), v[:80], ' > '.join(path[i] for i in range(max(1, d - 3), d)) if web else ''))
        print('     모두 %d개 · %.1f초' % (n, time.time() - t0))
try: main(sys.argv[1])
except Exception: print(traceback.format_exc())
'@, $utf8)
  $was = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; try { $(if(Get-Command py -ErrorAction SilentlyContinue){ & py -3 $f $title 2>&1 } else { & python $f $title 2>&1 }) | ForEach-Object { Write-Host ('' + $_) } } finally { $ErrorActionPreference = $was }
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

$all = [System.Windows.Automation.Condition]::TrueCondition
function Yes([string]$say){ foreach($w in (Wins)){ if($w.Current.ClassName -like 'Chrome_WidgetWin_*' -and $w.Current.Name -ne '매크로 설계소' -and (Part $w $say)){ foreach($n in '확인', 'OK'){ $b = Part $w $n 'Button'; if($b){ return $b } } } }; return $null }
function Chain($e){ $s = ''; for($i = 0; $i -lt 9 -and $e; $i++){ $s += $e.Current.ControlType.ProgrammaticName.Replace('ControlType.', '') + '/' + $e.Current.ClassName + " '" + $e.Current.Name + "' hwnd " + $e.Current.NativeWindowHandle + ' < '; $e = [System.Windows.Automation.TreeWalker]::RawViewWalker.GetParent($e) }; return $s }
function Mid($e){ $r = $e.Current.BoundingRectangle; [Hand]::Click([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2)) }
# 녹화기는 프로그램이 보낸 입력을 일부러 안 적음(제 재생을 다시 녹화하지 않게) → 이 시험의 마우스·키보드도 프로그램이 보낸 것이라, 시험용 폴더의 녹화기만 그 거르기를 끔
# -Slow = 느린 PC 흉내: 첫 동작이 적힌 바로 뒤 녹화 창(화면 줄기)이 3초 멈춤 → 그사이의 클릭·키도 다 적혀야 함
# -Late = 훅 줄기만 2.5초 멈춤(임시 폴더에 rec-late.txt 가 생기면 한 번): 윈도우가 그사이의 누름을 훅에 안 알려 줌 → 그래도 다 적혀야 함. rec-behind.txt 면 적는 줄기가 다음 일을 꺼내기 전에 1.5초 멈춤(앞의 일에 밀린 것처럼)
function TestRec([switch]$Slow, [switch]$Why, [switch]$Late){ $rf = Join-Path $App 'tools\record.ps1'; $rt = [System.IO.File]::ReadAllText($rf, $utf8); $r2 = $rt.Replace('if ((m.flags & 3) == 0) {', 'if (true) {').Replace('if ((k.flags & 0x10) == 0 && (down || up)) {', 'if (down || up) {'); $n0 = $rt.Length
if($Slow){ $tick = '    $sig = $hook.Signal'; Ok ($r2.Contains($tick)) '(느린 PC 흉내를 넣을 자리)'; $r2 = $r2.Replace($tick, '    if($script:rec -and -not $script:slow -and $core.Snapshot().Length -ge 2){ $script:slow = 1; [System.Threading.Thread]::Sleep(3000) }' + "`r`n" + $tick); $n0 = $r2.Length + 1 }
if($Late){ $tick = 'while (q.TryDequeue(out r)) { '; Ok ($r2.Contains($tick)) '(밀린 녹화 흉내를 넣을 자리)'; $r2 = $r2.Replace($tick, $tick + 'string bf = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "rec-behind.txt"); if (r.Kind == 1 && System.IO.File.Exists(bf)) { System.IO.File.Delete(bf); Thread.Sleep(1500); } ')
$tick = 'if (m.message == 0x113) Beat();'; Ok ($r2.Contains($tick)) '(늦은 훅 흉내를 넣을 자리)'; $r2 = $r2.Replace($tick, 'if (m.message == 0x113) { Beat(); string lf = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "rec-late.txt"); if (System.IO.File.Exists(lf)) { System.IO.File.Delete(lf); Thread.Sleep(2500); } }').Replace('Found++; try { Handle(r); }', 'Found++; try { System.IO.File.AppendAllText(System.IO.Path.Combine(System.IO.Path.GetTempPath(), "rec-why.txt"), "훅이 놓쳐 채움: " + (r.Kind == 1 ? "누름" : r.Kind == 2 ? "뗌" : "휠") + " (" + r.X + "," + r.Y + ") " + (Environment.TickCount - r.Ev) + "ms 뒤\r\n"); } catch { } try { Handle(r); }'); $n0 = $r2.Length + 1 }
if($Why){ $tick = '  void Shaky() {'; Ok ($r2.Contains($tick)) '(멈칫한 때를 적을 자리)'; $r2 = $r2.Replace($tick, $tick + ' try { string zs = ""; lock (gateS) foreach (int[] z in stalls) zs += " " + (z[1] - z[0]) + "ms(끝나기 " + (Environment.TickCount - z[1]) + "ms 전)"; if (zs.Length > 0) System.IO.File.AppendAllText(System.IO.Path.Combine(System.IO.Path.GetTempPath(), "rec-why.txt"), "PC 가 멈칫함:" + zs + "\r\n"); } catch { }') }
if($Why){ $tick = 'r.Hold.WaitOne(120);'; Ok ($r2.Contains($tick)) '(붙잡은 시간을 적을 자리)'; $r2 = $r2.Replace($tick, 'int h0 = Environment.TickCount; bool h1 = r.Hold.WaitOne(120); h0 = Environment.TickCount - h0; string hs = "붙잡고 먼저 봄 (" + r.X + "," + r.Y + ") " + h0 + "ms" + (h1 ? "" : " 안에 답 없음") + "\r\n"; ThreadPool.QueueUserWorkItem(delegate (object hz) { for (int hi = 0; hi < 20; hi++) try { System.IO.File.AppendAllText(System.IO.Path.Combine(System.IO.Path.GetTempPath(), "rec-why.txt"), hs); break; } catch { Thread.Sleep(20); } });')
   # 이름으로 못 적었거나 누르기 전 것으로 바꾼 누름마다 무엇이 보였는지 한 줄 (녹화한 폴더의 시험용 사본에만)
  $say = 'RecTarget v = o == null ? null : RecUia.Vanished(o, x, y, r.Tick, downTarget, 900); if (v != null) { downTarget = v; sure = true; }'; Ok ($r2.Contains($say)) '(까닭을 적을 자리)'
  $r2 = $r2.Replace($say, 'int w0 = Environment.TickCount; RecTarget d0 = downTarget; ' + $say + @'

        if (v != null || downTarget == null || !downTarget.Findable) try {
          Func<RecTarget, string> S = delegate (RecTarget t) { return t == null ? "-" : t.Name + ":" + t.CType + " " + t.Nth + "/" + t.Count + "+" + t.Off + " " + t.Zone + (t.Findable ? "" : " (못 찾음)"); };
          Func<AutomationElement, string> N = delegate (AutomationElement e) { try { return e == null ? "-" : e.Current.Name + ":" + e.Current.ControlType.ProgrammaticName.Substring(12) + " " + e.Current.BoundingRectangle + (e.Current.IsOffscreen ? " 가려짐" : "") + " 보임" + RecUia.Shown(e); } catch (Exception z) { return z.GetType().Name + " 보임" + RecUia.Shown(e); } };
          System.IO.File.AppendAllText(System.IO.Path.Combine(System.IO.Path.GetTempPath(), "rec-why.txt"), "(" + x + "," + y + ") " + (r.Data == 1 ? "오른쪽 " : "") + "본 뒤 " + (w0 - r.Tick) + "ms · 고르기 " + (Environment.TickCount - w0) + "ms · 물어 둠 " + (a != null) + " 멈춤 " + (was == null ? "없음" : (r.Tick - was.T0) + "ms 전") + " 막 누름 " + (p == null ? "없음" : "" + p.On) + " | 누른 뒤 " + S(d0) + " | 결과 " + S(v) + (o == null ? "" : " | 처음 " + N(o.E) + " = " + S(o.Full) + " (이름만 " + S(o.Box[0]) + ") | 둘째 " + (o.T2 == 0 ? "아직" : (r.Tick - o.T2) + "ms 전 ") + N(o.E2) + " = " + S(o.Full2) + " (이름만 " + S(o.Box2[0]) + ")") + "\r\n");
        } catch { }
        else try { RecPress k = r.Known; System.IO.File.AppendAllText(System.IO.Path.Combine(System.IO.Path.GetTempPath(), "rec-why.txt"), "(" + x + "," + y + ") 적음 " + downTarget.Name + " | 미리 " + (k == null ? "없음" : (r.Tick - k.T0) + "ms 전 " + (k.Box[0] == null ? "-" : k.Box[0].Name) + (k.E2 == null ? " (다시 물어도 같음 " : " → " + (k.Box2[0] == null ? "-" : k.Box2[0].Name) + " (") + (k.T2 == 0 ? "아직" : (r.Tick - k.T2) + "ms 전") + ")") + " | 누르는 순간 " + (r.Early == null ? "-" : (r.Early.Src != null ? "그대로 " : "") + (r.Early.Box[0] == null ? "-" : r.Early.Box[0].Name) + (r.Early.On ? "" : " (뗀 뒤)")) + (r.Old ? " 오래됨" : "") + "\r\n"); } catch { }
'@) ; $n0 = $r2.Length + 1 }
Ok (-not $r2.Contains('(m.flags & 3) == 0') -and -not $r2.Contains('(k.flags & 0x10) == 0 && (down') -and ($r2.Length -lt $n0 -or $rt.Contains('if (true) {'))) '(시험용 녹화기로 바꿈)'; [System.IO.File]::WriteAllText($rf, $r2, (New-Object System.Text.UTF8Encoding $true)) }   # [▶ 실행]할 때마다 원래 것으로 다시 써지므로 녹화 전마다 부름

Write-Host ("PowerShell $($PSVersionTable.PSVersion) · $([Environment]::OSVersion.VersionString) · 화면 $([System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Size) · 언어 $((Get-Culture).Name) · 매크로 $Lang · 대화형 $([Environment]::UserInteractive)")
$p = $null; $q = $null
try {
  Write-Host '① 프로그램 열기'
  if($How -eq 'py'){
    $py = (Get-Command python).Source; & $py (Join-Path (Split-Path -Parent $PSScriptRoot) 'win_py_test.py') $App; Ok ($LASTEXITCODE -eq 0) '파이썬 프로그램의 윈도우 부분 시험'
    foreach($x in 'workspace.json', 'backup'){ $x = Join-Path $App ('program\' + $x); if(Test-Path -LiteralPath $x){ Remove-Item -LiteralPath $x -Recurse } }
    $p = Start-Process -FilePath (Join-Path (Split-Path -Parent $py) 'pythonw.exe') -ArgumentList ('"' + (Join-Path $App 'MacroStudio.pyw') + '"') -PassThru
  } else { $p = Start-Process -FilePath $env:ComSpec -ArgumentList ('/c ""' + (Join-Path $App 'STUDIO.bat') + '""') -PassThru }
  if($How -eq 'own'){ $o = Join-Path $App 'program\python\pythonw.exe'; $p = Until { Get-Process pythonw -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $o } | Select-Object -First 1 } 40; Ok $p 'STUDIO.bat 이 같이 든 파이썬으로 엶'; if($p){ [void]$p.Handle } }
  $w = Until { Win '매크로 설계소' } 60; Ok $w '창이 뜸'; Shot 'open'
  Ok (Until { Test-Path -LiteralPath (Join-Path $App 'tools\macros.json') } 60) '화면이 뜨고 PC 쪽과 이어짐 (도구 파일을 씀)'; Shot 'boot'
  Ok ((Ws).loops[0].name -eq '연습장') '웹에서 만든 작업방이 들어옴'
  if(-not (Until { $x = Win '매크로 설계소'; if($x){ Part $x '▶ 실행' 'Button' } } 30)){ Ok $false '창 안의 단추가 보임'; throw '창 안을 볼 수 없어 여기서 멈춤' }
  $only = Join-Path $PSScriptRoot 'only.txt'; $few = Test-Path -LiteralPath $only; $end = '(뒤쪽 절반을 마침)'
  if($few -or $Half -eq 'b'){ . (Join-Path $PSScriptRoot 'human.ps1'); if($Half -eq 'b'){ . (Join-Path $PSScriptRoot 'edits.ps1'); . (Join-Path $PSScriptRoot 'agent.ps1') }; if($few){ throw '(only.txt: 사람처럼 하는 시험만 하고 끝냄)' }; throw $end }
  Write-Host '② 연습장 끝까지'
  try { [System.Windows.Forms.Clipboard]::Clear() } catch {}
  Ok (Push '▶ 실행') '[▶ 실행]'; $sp = Until { $x = [Hand]::Strip(); if($x -like '보임*'){ $x } } 60; Ok ($sp -like '보임 지나감 안뺏음 찍기17 *') ('🪧 도는 중 띠가 뜨고, 마우스를 안 막고, 화면 찍기에는 안 나옴: ' + $(if($sp){ $sp } else { [Hand]::Strip() })); Start-Sleep 9; Shot 'practice'
  $e = RunEnd 'macro-1' 240; Shot 'practice-end'; Ok ($e -like '=== 끝까지*') ('매크로가 끝까지 감: ' + $e)
  if($e -notlike '=== 끝까지*'){ try { Dates } catch { Write-Host $_.Exception.Message } }
  if(-not $e){ [Hand]::Key(0x78); $x = Until { if((LogText 'macro-1') -match '(?m)=== 멈춤[^\r\n]*'){ $Matches[0] } } 20; Ok $x ('F9 로 멈춤: ' + $x) }
  $c = ''; try { $c = [System.Windows.Forms.Clipboard]::GetText() } catch {}; Ok ($c -match '9/9') ('연습장 채점 9/9: ' + $c)
  Ok (Until { $x = Win '매크로 설계소'; if($x){ Part $x '*끝까지 했어요*' } } 20) '프로그램에 결과가 나옴'; Shot 'result'
  Ok (Until { [Hand]::Strip() -eq '없음' } 5) '끝나면 띠가 없어짐'
  try {   # 띠가 어떻게 보이나: 화면 찍기에 나오게 바꿔 한 번 띄워 사진으로
    $sf = Get-ChildItem -LiteralPath (Join-Path $App 'macro-1') -Filter '*.ps1' | Where-Object { [System.IO.File]::ReadAllText($_.FullName, $utf8).Contains('public class McStrip') } | Select-Object -First 1
    if($sf){ $st = [System.IO.File]::ReadAllText($sf.FullName, $utf8); $i = $st.IndexOf('public class McStrip'); $cs = $st.Substring($i, $st.IndexOf("`n`"@", $i) - $i).Replace('(h, 0x11)', '(h, 0)').Replace('U.Con()', 'IntPtr.Zero')
      Add-Type -TypeDefinition ("using System; using System.Runtime.InteropServices;`n" + $cs + "`npublic struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int x, y; }")
      [McStrip]::Start($false); [McStrip]::Say("3/9번 · '수량' 칸 ← 20", '   |   매크로가 하는 중 — 마우스·키보드는 쉬어 주세요 · F9 = 끝내기', $false); Start-Sleep 5; Shot 'strip-run'; [McStrip]::Say('✋ 매크로가 멈춰서 기다려요 — 검은 창을 보세요', '', $true); Start-Sleep 1; $sp = [Hand]::Strip(); Shot 'strip-wait'; [McStrip]::Stop(); Start-Sleep 1; Ok ($sp -like '보임 지나감*' -and [Hand]::Strip() -eq '없음') ('무설치 띠: ' + $sp) }
  } catch { Ok $false ('무설치 띠를 못 띄움: ' + $_.Exception.Message) }
  [System.IO.File]::WriteAllText((Join-Path $Out 'practice-log.txt'), (LogText 'macro-1'), $utf8)
  if($Lang -eq 'py'){ try { PyLook '연습장' } catch { Write-Host $_.Exception.Message } }
  Write-Host '② -2 날짜·시간·숫자·목록·체크 칸'
  Ok (Push '칸 시험*') '[칸 시험] 작업방 고르기'; Start-Sleep 1; Ok (Push '▶ 실행') '[▶ 실행]'; $e = RunEnd 'macro-2' 150; Shot 'times'; Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e)
  $want = '09:30 | 14:05 | 2026-12-22 | 2027-01-04T18:20 | 2026-11 | 2026-W07 | 42 | 회계팀 | 켜짐'; $tt = ''; foreach($w in (Wins)){ if($w.Current.Name -like '칸 시험 |*'){ $tt = $w.Current.Name } }
  Ok ($tt.Contains($want)) ('값이 정말 들어감: ' + $tt)
  if($e -notlike '=== 끝까지*'){ try { Dates } catch { Write-Host $_.Exception.Message }; [Hand]::Key(0x78); [void](Until { (LogText 'macro-2') -match '(?m)=== 멈춤' } 20) }
  Home
  Write-Host '② -2b 안 되면 처음부터 다시 · 다른 작업방 실행'
  Ok (Push '부르기 시험*') '[부르기 시험] 작업방 고르기'; Start-Sleep 1; Ok (Push '▶ 실행') '[▶ 실행]'; $e = RunEnd 'macro-4' 90; $x = LogText 'macro-4'
  Ok ($e -like '=== 끝까지*') ('부른 작업방이 읽은 값을 부른 쪽에서 봄: ' + $e); Ok ([regex]::Matches($x, '→ \[다시\] 묶음').Count -eq 1) '첫 번에 못 찾으면 묶음의 처음부터 한 번 더'; Ok ($x -match '\[다시\] 묶음[^\r\n]*비슷한 이름이 보여요: 「부서」') ('비슷한 이름을 알려 줌: ' + [regex]::Match($x, '\[다시\] 묶음[^\r\n]*').Value); Ok ($x -match '#cl\d+--cl\d+') '기록에 부른 작업방의 동작'; if($e -notlike '=== 끝까지*'){ [Hand]::Key(0x78); [void](Until { (LogText 'macro-4') -match '(?m)=== 멈춤' } 20) }
  Home
  Write-Host '② -2c 🔒 암호: 처음에만 묻고, 프로그램이 기억'
  Ok (Push '암호 시험*') '[암호 시험] 작업방 고르기'; Start-Sleep 1; Ok (Push '▶ 실행') '[▶ 실행]'; $x = Until { Part (Win '매크로 설계소') '*암호를 넣어 주세요*' } 15; Ok $x '모자란 암호를 창에서 물음'; Shot 'secret-ask'
  foreach($k in @(@('{아이디}*', @(0x51, 0x37, 0x57, 0x39, 0x4B, 0x32, 0x4D, 0x34)), @('{비밀번호}*', @(0x5A, 0x35, 0x58, 0x38, 0x4A, 0x33, 0x4E, 0x36)))){ $x = Until { Part (Win '매크로 설계소') $k[0] 'Edit' } 8; Ok ($x -and $x.Current.IsPassword) ('가려진 칸: ' + $k[0]); if($x){ $r = $x.Current.BoundingRectangle; [Hand]::Click([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2)); foreach($v in $k[1]){ [Hand]::Key($v) } } }
  [Hand]::Key(0x0D); $e = RunEnd 'macro-7' 120; $tt = ''; foreach($w in (Wins)){ if($w.Current.Name -like '암호 시험 |*'){ $tt = $w.Current.Name } }; Shot 'secret-end'
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); Ok ($tt.Contains('암호 시험 | q7w9k2m4 | z5x8j3n6')) ('넣은 암호가 웹 칸에 정말 들어감: ' + $tt); Home
  $x = $null; foreach($w in (Wins)){ if($w.Current.ClassName -like 'Chrome_WidgetWin_*'){ foreach($n in '*암호*저장*', '*비밀번호*저장*', 'Save password*', '*save your password*'){ $z = Part $w $n; if($z -and $z.Current.Name -notlike '*저장 안 해요*' -and $z.Current.Name -notlike '*저장하지 않*'){ $x = $z.Current.Name } } } }; Ok (-not $x) ('브라우저가 암호를 저장하겠다고 안 물음 ' + $x)
  Start-Sleep 1; Ok (Push '▶ 실행') '[▶ 실행] 한 번 더'; $x = Until { if([regex]::Matches((LogText 'macro-7'), '(?m)=== 끝까지').Count -ge 2){ 'ok' } elseif(Part (Win '매크로 설계소') '*암호를 넣어 주세요*'){ '또 물음' } } 120; Ok ($x -eq 'ok') ('두 번째는 안 묻고 끝까지: ' + $x); Tail 'macro-7' 16
  $x = @(Get-ChildItem -LiteralPath $App -Recurse -File | Where-Object { $_.Length -lt 3000000 } | Where-Object { $z = [System.IO.File]::ReadAllText($_.FullName, $utf8); $z -match '.{0,50}(q7w9k2m4|z5x8j3n6).{0,30}' } | ForEach-Object { [void]([System.IO.File]::ReadAllText($_.FullName, $utf8) -match '.{0,50}(q7w9k2m4|z5x8j3n6).{0,30}'); $_.Directory.Name + '\' + $_.Name + ': ' + $Matches[0] });   # 8글자: 3글자면 동작의 임의 id(7글자)에 우연히 들어 있음
  Ok ($x.Count -eq 0) ('프로그램 폴더의 어떤 파일에도 암호가 없음 ' + ($x -join ', '))
  if((LogText 'macro-7') -notmatch '(?m)=== 끝까지'){ [Hand]::Key(0x78); [void](Until { (LogText 'macro-7') -match '(?m)=== 멈춤' } 20) }; Home
  Write-Host '② -2d ✅ 값 확인 · 다른 웹 페이지면 묶음 처음부터'
  Ok (Push '확인 시험*') '[확인 시험] 작업방 고르기'; Start-Sleep 1; Ok (Push '▶ 실행') '[▶ 실행]'; $x = Until { $t = LogText 'macro-8'; if($t -match '\[확인 틀림\][^\r\n]*3000|=== (끝까지|멈춤|끝냄|오류)'){ $t } } 90; Shot 'check'
  Ok ($x -match '→ 확인 맞음: [^\r\n]*1000') '값이 맞으면 지나감'; Ok ([regex]::Matches($x, '→ 확인 맞음').Count -eq 2) '화면에 있는지 확인'; Ok ($x -match '\[주의\] \[확인 틀림\][^\r\n]*2000[^\r\n]*지금: "1,000"') '적어 두고 계속: 지금 값도 적음'; Ok ($x -match "\[다시\] 묶음 '쪽 찾기'") '다른 웹 페이지면 묶음 처음부터'; Ok ($x -match '\[확인 틀림\][^\r\n]*3000') '틀리면 멈추고 물음'
  if($x -match '\[확인 틀림\][^\r\n]*3000'){ foreach($k in 1..8){ Start-Sleep -Milliseconds 1200; if((LogText 'macro-8') -match '건너뜀\(F7\)'){ break }; [Hand]::Key(0x76) } }; $e = RunEnd 'macro-8' 60; Ok ($e -like '=== 끝까지*') ('F7 로 넘기고 끝까지: ' + $e); Tail 'macro-8' 24
  if($e -notlike '=== 끝까지*'){ [Hand]::Key(0x78); [void](Until { (LogText 'macro-8') -match '(?m)=== 멈춤' } 20) }; Home

  Write-Host '② -2e 🧹 갑자기 뜨는 창 치우기: 겹친 공지 · 글자 치기 직전의 공지 · 브라우저 알림 창 · 신청서의 닫기는 그대로'
  Ok (Push '뜨는 창 시험*') '[뜨는 창 시험] 작업방 고르기'; Start-Sleep 1; Ok (Push '▶ 실행') '[▶ 실행]'; $e = RunEnd 'macro-9' 150; $tt = ''; foreach($w in (Wins)){ if($w.Current.Name -like '뜨는 창 시험 |*'){ $tt = $w.Current.Name } }; Shot 'popup'
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); Ok ($tt -like '뜨는 창 시험 | 조회 1 | 가나다 | 라마바 | 공지 3 | 신청서 닫기 0 | 완료 1*') ('화면: ' + $tt); $n9 = [regex]::Matches((LogText 'macro-9'), '\[치움\]').Count; Ok ($n9 -eq 4) ("치운 횟수 $n9 (공지 3 · 알림 1)"); Tail 'macro-9' 40
  if($e -notlike '=== 끝까지*'){ [Hand]::Key(0x78); [void](Until { (LogText 'macro-9') -match '(?m)=== 멈춤' } 20) }; Home
  Write-Host '② -3 시작 화면 맞추기'
  Ok (Push '시작 시험*') '[시작 시험] 작업방 고르기'; Start-Sleep 1; Ok (Push '▶ 실행') '[▶ 실행]'
  $x = Until { $t = LogText 'macro-3'; if($t -match '녹화할 때와 다른 화면이라|=== (끝까지|멈춤|끝냄|오류)'){ $t } } 150; Shot 'scene'; $box = ''
  foreach($w in (Wins)){ if($w.Current.Name -like '매크로 연습장*' -and $w.Current.ClassName -like 'Chrome_WidgetWin_*'){ $r = $w.Current.BoundingRectangle; $box += "$($r.X),$($r.Y),$($r.Width),$($r.Height) " } }
  Ok ($box.Contains('120,40,900,900')) ('창 크기·자리를 맞춤: ' + $box); Ok ($x -match '녹화할 때와 다른 화면이라[^\r\n]*example\.com/other[^\r\n]*지금: file:') '다른 페이지면 자리를 안 누르고 멈춤 (지금 주소도 알려 줌)'
  if($x -match '녹화할 때와 다른'){ [void](Until { (LogText 'macro-3') -match '📷 사진' } 20); foreach($k in 1..6){ Start-Sleep -Milliseconds 1200; if((LogText 'macro-3') -match '건너뜀\(F7\)'){ break }; [Hand]::Key(0x76) } }; $e = RunEnd 'macro-3' 60;   # 멈춤 창이 다 뜨기 전에 누른 키는 일부러 무시함 → 뜬 뒤에
   Ok ($e -like '=== 끝까지*') ('F7 로 넘기고 끝까지: ' + $e)
  $x = LogText 'macro-3'; $sc = @([regex]::Matches($x, '→ 시작 화면: ([^\r\n]*)') | ForEach-Object { $_.Groups[1].Value }); Ok (($sc -join ' | ') -match '^(주소를 열었어요|이미 떠 있는 웹 페이지) \| 바탕화면 \| 내려 둔 창에 있던 웹 페이지 \| 떠 있는 창을 앞으로$') ('시작 화면 기록: ' + ($sc -join ' | ')); Tail 'macro-3' 24
  if($e -notlike '=== 끝까지*'){ [Hand]::Key(0x78); [void](Until { (LogText 'macro-3') -match '(?m)=== 멈춤' } 20) }
  Home
  Write-Host '③ 녹화'
  $flag = Join-Path $Out 'target.txt'; $tp = Join-Path $Out 'target.ps1'
  [System.IO.File]::WriteAllText($tp, @'
param([string]$Flag)
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$f = New-Object System.Windows.Forms.Form; $f.Text = '시험 창'; $f.StartPosition = 'Manual'; $f.Location = New-Object System.Drawing.Point 40, 40; $f.Size = New-Object System.Drawing.Size 380, 200; $f.TopMost = $true
$b = New-Object System.Windows.Forms.Button; $b.Text = '시험 단추'; $b.SetBounds(20, 20, 140, 36)
$t = New-Object System.Windows.Forms.TextBox; $t.AccessibleName = '시험 칸'; $t.SetBounds(20, 80, 300, 28); $script:n = 0
$l1 = New-Object System.Windows.Forms.Label; $l1.Text = '접수번호'; $l1.SetBounds(20, 122, 70, 22); $l2 = New-Object System.Windows.Forms.Label; $l2.Text = 'A-2026-17'; $l2.SetBounds(100, 122, 120, 22); $f.Controls.AddRange(@($b, $t, $l1, $l2))
$b.Add_Click({ $script:n++; $t.Text = ''; [System.IO.File]::AppendAllText($Flag, "click`r`n") }); $t.Add_TextChanged({ if($t.Text -ne ''){ [System.IO.File]::AppendAllText($Flag, 'text=' + $t.Text + "`r`n") } })
[System.Windows.Forms.Application]::Run($f)
'@, (New-Object System.Text.UTF8Encoding $true))
  $q = Start-Process powershell -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -STA -File "' + $tp + '" -Flag "' + $flag + '"') -PassThru
  $tw = Until { Win '시험 창' } 30; Ok $tw '시험 창이 뜸'
  # 옛날식 프로그램의 단추가 PowerShell 매크로에서 무엇으로 보이나: 그냥 부를 때 / 앱의 한 줄을 먼저 부를 때
  $ask = 'Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, WindowsBase; WAKE; foreach($w in [System.Windows.Automation.AutomationElement]::RootElement.FindAll(2, [System.Windows.Automation.Condition]::TrueCondition)){ if($w.Current.ProcessId -eq ' + $q.Id + '){ foreach($e in $w.FindAll(4, [System.Windows.Automation.Condition]::TrueCondition)){ [Console]::Write($e.Current.ControlType.ProgrammaticName + '' '') } } }'
  $seen = foreach($k in '', $wake){ $c = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($ask.Replace('WAKE', $k))); (& powershell -NoProfile -EncodedCommand $c 2>$null | Out-String).Trim() }
  Write-Host ('  [단추 종류] 그냥: ' + $seen[0] + ' · 먼저 켜고: ' + $seen[1]); Ok ($seen[1] -match 'ControlType\.Button') '옛날식 프로그램의 단추를 단추로 봄'
  $n = @((Ws).loops).Count; Ok (Push '+ 새 작업방') '[+ 새 작업방]'; Ok (Until { @((Ws).loops).Count -eq ($n + 1) } 15) '새 작업방이 저장됨'
  TestRec -Slow
  Ok (Push '● 녹화') '[● 녹화]'; $rw = Until { Win '동작 녹화 — 매크로 설계소' } 40; Ok $rw '녹화 창이 뜸'; Start-Sleep 3; Shot 'record'
  $r = (Part $tw '시험 단추' 'Button').Current.BoundingRectangle; [Hand]::Click([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2))
  $r = (Part $tw '시험 칸').Current.BoundingRectangle; [Hand]::Click([int]($r.X + 40), [int]($r.Y + $r.Height / 2))
  foreach($k in 0x41, 0x42, 0x43){ [Hand]::Key($k) }; Start-Sleep 1
  # 📌 F7 메뉴 (J5b): 앞 창·키보드 자리를 안 뺏고 마우스 옆에 뜸 → 숫자 키로 고름
  foreach($m in @(@('시험 단추', 0x31, '올리기'), @('A-2026-17', 0x32, '읽기'), @('시험 단추', 0x33, '보일 때까지'), @('A-2026-17', 0x35, '값 확인'))){
    $r = (Part $tw $m[0]).Current.BoundingRectangle; [void][Hand]::SetCursorPos([int]($r.X + 20), [int]($r.Y + $r.Height / 2)); Start-Sleep -Milliseconds 400; $fg = [Hand]::GetForegroundWindow(); [Hand]::Key(0x76)
    $pw = Until { Win '매크로 설계소 — 고르기' } 12; $say = ''; if($pw){ $say = (@($pw.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition) | ForEach-Object { $_.Current.Name }) -join ' / ') -replace '\s+', ' ' }
    Ok ($pw -and [Hand]::GetForegroundWindow() -eq $fg) ('F7 메뉴(' + $m[2] + '): 앞 창은 그대로 — ' + $say + $(if($pw){ ' · ' + $pw.Current.BoundingRectangle })); Shot 'f7'; [Hand]::Key($m[1]); Ok (Until { -not (Win '매크로 설계소 — 고르기') } 5) '고르면 닫힘'
  }
  Shot 'recorded'; [Hand]::Key(0x78)
  $s = Until { $x = @((Ws).loops[-1].steps); if($x.Count -gt 0){ ,$x } } 30; $j = $s | ConvertTo-Json -Depth 8 -Compress
  Ok (@($s | Where-Object { $_.type -eq 'webclick' })[0].name -eq '시험 단추') ('첫 클릭부터 단추를 이름으로 녹화: ' + $j); Ok ($j -match '(?i)"abc"') '친 글자를 녹화'; Ok ((@($s | Where-Object { $_.type -eq 'webclick' } | ForEach-Object { $_.act }) -join ',') -eq 'click,click,move,read,none,read' -and $j -match '"readTo":"접수번호"' -and (@($s | Where-Object { $_.type -ne 'check' }) | ConvertTo-Json -Depth 8 -Compress) -notmatch 'A-2026-17') 'F7 로 고른 것을 녹화 (읽기에는 읽힌 값이 안 적힘)'; $ck = @($s)[-1]; Ok ($ck.type -eq 'check' -and $ck.varName -eq '접수번호2' -and $ck.value -eq 'A-2026-17' -and $ck.fail -eq 'stop') ('F7 → 5: 지금 글자가 맞는지 확인이 읽기 뒤에 — ' + ($ck | ConvertTo-Json -Compress -Depth 4)); Ok (@($s)[0].type -eq 'scene' -and @($s)[0].on -eq 'app' -and @($s)[0].win -eq '시험 창') '맨 앞에 시작 화면(누른 창)을 적음'; Shot 'recorded-end'
  # 📷 누른 곳의 그림 (K4): 작업방 폴더\녹화그림 에 360×200(배율만큼), 누른 자리에 빨간 동그라미
  $pn = @($s | Where-Object { $_.pic } | ForEach-Object { [string]$_.pic }); $bad = @(); foreach($n in $pn){ $pf = Join-Path $App ($n.Replace('/', '\녹화그림\') + '.png'); if(-not (Test-Path -LiteralPath $pf)){ $bad += "없음 $n"; continue }; $i = New-Object System.Drawing.Bitmap $pf; $red = 0; for($a = 0; $a -lt $i.Width; $a += 2){ for($z = 0; $z -lt $i.Height; $z += 2){ $c = $i.GetPixel($a, $z); if($c.R -gt 190 -and $c.G -lt 90 -and $c.B -lt 120){ $red++ } } }; if($i.Width -lt 360 -or $i.Height -lt 200 -or $red -lt 15){ $bad += ("$n " + $i.Width + 'x' + $i.Height + ' 빨강 ' + $red) }; $i.Dispose() }
  Ok ($pn.Count -eq 6 -and $bad.Count -eq 0) ('누른 곳의 그림 ' + $pn.Count + '장 ' + ($bad -join ' · '))
  Write-Host '④ 녹화한 것을 실행'
  [System.IO.File]::WriteAllText($flag, ''); Ok (Push '▶ 실행') '[▶ 실행]'; $dir = [string](Ws).loops[-1].folder; $e = RunEnd $dir 90; if($e -notlike '=== 끝까지*' -and $Lang -eq 'py'){ PyLook '시험 창'; [Hand]::Click(400, 110); PyLook '시험 창' }; Shot 'replay'
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); $got = [System.IO.File]::ReadAllText($flag, $utf8); Ok ($got -match 'click' -and $got -match '(?i)text=abc') ('단추가 눌리고 글자가 들어감: ' + ($got -replace '\r?\n', ' / '))
  [System.IO.File]::WriteAllText((Join-Path $Out 'replay-log.txt'), (LogText $dir), $utf8)
  Ok (Until { $x = Win '매크로 설계소'; if($x){ Part $x '*끝까지 했어요*' } } 20) '녹화한 것도 결과가 나옴'   # 도는 중에 닫으면 한 번 물으므로 끝난 것을 보고 닫음
  Write-Host '④-2 엣지 알림창의 [확인]'
  & taskkill /PID $q.Id /T /F 2>$null | Out-Null; $q = $null   # 맨 위에 떠 있는 시험 창은 치움
  $dlg = ([Uri](Join-Path $PSScriptRoot 'dialogs.html')).AbsoluteUri; Start-Process msedge -ArgumentList ('--new-window "' + $dlg + '"')
  function EdgeWin(){ foreach($w in (Wins)){ if($w.Current.Name -like '알림 시험*' -and $w.Current.ClassName -like 'Chrome_WidgetWin_*'){ return $w } }; return $null }
  $ew = Until { $x = EdgeWin; if($x -and (Part $x '저장' 'Button')){ $x } } 40; Ok $ew '알림 시험 쪽이 뜸'
  $n = @((Ws).loops).Count; Ok (Push '+ 새 작업방') '[+ 새 작업방]'; Ok (Until { @((Ws).loops).Count -eq ($n + 1) } 15) '새 작업방이 저장됨'
  TestRec; Ok (Push '● 녹화') '[● 녹화]'; Ok (Until { Win '동작 녹화 — 매크로 설계소' } 40) '녹화 창이 뜸'; Start-Sleep 3
  Shot 'alert-before'
  Mid (Part $ew '저장' 'Button'); $b = Until { Yes '*저장하시겠습니까?*' } 15; Ok $b '확인을 묻는 알림창이 뜸'; Shot 'confirm'; if($b){ Write-Host ('  [알림창] ' + (Chain $b)); Start-Sleep 1; Mid $b }
  $b = Until { Yes '*저장했습니다.*' } 15; Ok $b '알려 주는 알림창이 뜸'; if($b){ Start-Sleep 1; Mid $b }
  Ok (Until { Part (EdgeWin) '*저장 1 · 알림 1 · 취소 0*' } 10) '손으로 한 번'; Start-Sleep 1; [Hand]::Key(0x78)
  $s = Until { $x = @((Ws).loops[-1].steps); if($x.Count -gt 0){ ,$x } } 30; $j = $s | ConvertTo-Json -Depth 8 -Compress; Write-Host ('  녹화: ' + $j)
  Ok ((@($s | Where-Object { $_.type -eq 'webclick' } | ForEach-Object { $_.name }) -join ',') -match '^저장,(확인|OK),(확인|OK)$') '[저장] → [확인] → [확인] 셋 다 이름으로 녹화 (첫 클릭도)'
  Ok (Push '▶ 실행') '[▶ 실행]'; $dir = [string](Ws).loops[-1].folder; $e = RunEnd $dir 90; Shot 'alert-replay'; Tail $dir 16
  Ok ($e -like '=== 끝까지*') ('끝까지: ' + $e); Ok (Until { Part (EdgeWin) '*저장 2 · 알림 2 · 취소 0*' } 10) '재생해도 저장·알림이 한 번씩 더'
  if($e -notlike '=== 끝까지*'){ [Hand]::Key(0x78); [void](Until { (LogText $dir) -match '(?m)=== 멈춤' } 20) }
  Home
  . (Join-Path $PSScriptRoot 'human.ps1'); if($How -eq 'own'){ $agOne = $true; . (Join-Path $PSScriptRoot 'agent.ps1'); $rooms++ }   # 에이전트가 만든 작업방 하나
  Write-Host '⑤ 바탕화면 아이콘 · 단축키'
  $desk = [Environment]::GetFolderPath('DesktopDirectory'); $lnk = Join-Path $desk '아이콘 시험.lnk'; function Lnk(){ $k = (New-Object -ComObject Shell.Application).NameSpace($desk).ParseName((Split-Path -Leaf $lnk)).GetLink; $s = ''; $n = $k.GetIconLocation([ref]$s); return @{ TargetPath = $k.Path; Arguments = $k.Arguments; Hotkey = $k.Hotkey; WindowStyle = $k.ShowCommand; IconLocation = "$s,$n"; WorkingDirectory = $k.WorkingDirectory } }   # WScript.Shell 은 한글 윈도우가 아니면 한글 이름의 바로 가기를 못 읽음
  Ok (Push '아이콘 시험*') '[아이콘 시험] 작업방 고르기'; Start-Sleep 1; $w = Win '매크로 설계소'; Mid (Part $w '아이콘 시험*' 'Button'); $r = (Part $w '▶ 실행' 'Button').Current.BoundingRectangle; [Hand]::Right([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2))
  $i = Until { Part (Win '매크로 설계소') '*바탕화면 아이콘*' 'MenuItem' } 8; Ok $i '[▶ 실행] 우클릭 → 바탕화면 아이콘'; Shot 'icon-menu'; if($i){ Mid $i }
  $ic = Until { $c = Part (Win '매크로 설계소') '단축키*' 'ComboBox'; if($c -and $c.Current.IsEnabled){ $c } } 40; Ok $ic '바탕화면을 다 보고 단축키를 고를 수 있음'; Start-Sleep 1; [Hand]::Key(9); Start-Sleep -Milliseconds 300; [Hand]::Key(0x28); Start-Sleep -Milliseconds 300   # 단축키는 처음에 '없음' → Tab · ↓ 로 Ctrl+Alt+1
  Ok (Push '만들기') '[만들기]'; Ok (Until { Test-Path -LiteralPath $lnk } 60) '바탕화면에 아이콘이 생김'; Start-Sleep 2; Shot 'icon-made'
  $x = Lnk; Write-Host ('  [바로 가기] ' + $x.TargetPath + ' ' + $x.Arguments + ' · ' + $x.Hotkey + ' · 창 ' + $x.WindowStyle + ' · 그림 ' + $x.IconLocation + ' · ' + $x.WorkingDirectory); Ok ($x.TargetPath -eq (Join-Path $App 'macro-6\RUN.bat') -and $x.Arguments -eq '--icon' -and $x.Hotkey -eq 0x631 -and (2, 7) -contains $x.WindowStyle) '그 작업방 · Ctrl+Alt+1 · 작업 표시줄에만'
  $ico = Join-Path $App 'program\macro.ico'; $z = 0; try { $z = (New-Object System.Drawing.Icon $ico, 48, 48).Width; Copy-Item -LiteralPath $ico -Destination $Out } catch { Write-Host ('  [그림] ' + $_.Exception.Message) }; Ok ($z -eq 48 -and $x.IconLocation -like '*macro.ico,0') '아이콘 그림'; Ok (Until { [string](Ws).loops[5].icon -eq '1' } 15) '작업방에 배지가 저장됨'
  Write-Host '⑤ -2 정해진 시각에 저절로 (화면에서 켜기)'
  $r = (Part (Win '매크로 설계소') '▶ 실행' 'Button').Current.BoundingRectangle; [Hand]::Right([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2)); $i = Until { Part (Win '매크로 설계소') '*정해진 시각에 저절로*' 'MenuItem' } 8; Ok $i '[▶ 실행] 우클릭 → 정해진 시각에 저절로'; if($i){ Mid $i }
  Ok (Push '켜기') '[켜기]'; Ok (Until { [string](Ws).loops[5].when -eq '08:50/62' } 60) '작업방에 배지가 저장됨 (평일 08:50)'; Shot 'when-made'
  $k = $null; try { $k = Get-ScheduledTask -TaskPath '\MacroStudio\' -TaskName 'macro-6' } catch { Write-Host ('  ' + $_.Exception.Message) }; if($k){ Write-Host ('  [작업] ' + $k.Actions[0].Execute + ' ' + $k.Actions[0].Arguments + ' · ' + $k.Principal.LogonType + ' · ' + $k.Principal.RunLevel + ' · 요일 ' + $k.Triggers[0].DaysOfWeek + ' · ' + $k.Triggers[0].StartBoundary + ' · ' + $k.Settings.DisallowStartIfOnBatteries + $k.Settings.StopIfGoingOnBatteries + ' · ' + $k.Settings.ExecutionTimeLimit + ' · ' + $k.Description) }
  Ok ($k -and $k.Actions[0].Arguments -eq ('/c ""' + (Join-Path $App 'macro-6\RUN.bat') + '" --auto"') -and [string]$k.Principal.LogonType -eq 'Interactive' -and [string]$k.Principal.RunLevel -eq 'Limited' -and $k.Triggers[0].DaysOfWeek -eq 62 -and $k.Triggers[0].StartBoundary -like '*T08:50:00*' -and -not $k.Settings.DisallowStartIfOnBatteries) '작업 스케줄러에 등록됨 (내 계정 · 로그인해 있을 때 · 관리자 아님)'
  Write-Host '⑥ 닫기'
  $w = Win '매크로 설계소'; $w.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).Close(); $gone = $p.WaitForExit(20000); if(-not $gone){ foreach($e in $w.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)){ try { if([string]$e.Current.Name -match '나가|머무|떠나|저장되지|Leave|Stay|Cancel|취소|saved'){ Write-Host ('  [닫기 물음] ' + $e.Current.ControlType.ProgrammaticName + ' ' + $e.Current.Name) } } catch {} } }; Ok $gone '프로그램이 닫힘'; $left = @((Ws).loops).Count; Ok ($left -eq $rooms) "작업방이 남아 있음 ($left = $rooms)"
  Write-Host '⑦ 프로그램을 닫은 채 Ctrl+Alt+1'
  function Logs(){ $n = 0; $d = Join-Path $App 'macro-6\실행기록'; if(Test-Path -LiteralPath $d){ foreach($f in Get-ChildItem -LiteralPath $d -Filter '*.log'){ $n += [regex]::Matches([System.IO.File]::ReadAllText($f.FullName, $utf8), '(?m)=== 시작').Count } }; return $n }
  $ew = EdgeWin; $r = $ew.Current.BoundingRectangle; [Hand]::Click([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height - 60)); $fg = [Hand]::GetForegroundWindow()
  function Cons([string]$say){ $h = [Hand]::GetForegroundWindow(); $n = try { $w = $AE::FromHandle($h); "'" + $w.Current.Name + "' " + $w.Current.ClassName } catch { '(없음)' }; Write-Host ('  [' + $say + '] 맨 앞 ' + $h + ' ' + $n + ' · 쓰던 창 ' + $fg); foreach($c in (Wins)){ try { if($c.Current.Name -like '*아이콘 시험*' -or $c.Current.ClassName -eq 'ConsoleWindowClass'){ Write-Host ('  [' + $say + "] '" + $c.Current.Name + "' " + $c.Current.ClassName + ' ' + $c.Current.BoundingRectangle + $(if($c.Current.NativeWindowHandle -eq [int64][Hand]::GetForegroundWindow()){ ' ← 맨 앞' })) } } catch {} } }
  # 윈도우는 단축키를 또 누르면 그 바로 가기로 띄운 창을 앞으로 꺼냄 → 켜지는 중에 한 번, 도는 중에 한 번 더 눌러 봄
  [Hand]::Chord(0x11, 0x12, 0x31); Start-Sleep -Milliseconds 700; Cons '한 번'; [Hand]::Chord(0x11, 0x12, 0x31); Start-Sleep -Milliseconds 300; Cons '또'; $ran = Until { (LogText 'macro-6') -match '=== 시작' } 45; Ok $ran 'Ctrl+Alt+1 로 매크로가 켜짐'; Cons '도는 중'; Ok (Until { [Hand]::GetForegroundWindow() -eq $fg } 3) '쓰던 창(엣지)이 그대로 앞에 있음'
  [Hand]::Chord(0x11, 0x12, 0x31); Start-Sleep -Milliseconds 1200; Cons '도는 중에 또'; Ok (Until { [Hand]::GetForegroundWindow() -eq $fg } 5) '도는 중에 또 눌러도 쓰던 창이 그대로'; Shot 'icon-run'
  if(-not $ran){ Write-Host '  (단축키가 안 됨 → 두 번 눌러 봄)'; Invoke-Item -LiteralPath $lnk; Ok (Until { (LogText 'macro-6') -match '=== 시작' } 45) '아이콘을 두 번 누르면 켜짐' }
  Ok (Until { (LogText 'macro-6') -match '=== 끝까지' } 40) '끝까지 함'; Start-Sleep 3; $n = Logs; Ok ($n -eq 1) ('여러 번 눌러도 한 번만 돎: ' + $n); Tail 'macro-6' 6
  Ok (Until { @(Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" | Where-Object { $_.CommandLine -like '*macro-6*' }).Count -eq 0 } 15) '끝나면 창이 저절로 닫힘'
  $rq = Join-Path $Out 'icon.json'; [System.IO.File]::WriteAllText($rq, '{"what":"del","folder":"macro-6"}', $utf8); & powershell -NoProfile -ExecutionPolicy Bypass -STA -File (Join-Path $App 'program\studio.ps1') -Root $App -Icon $rq; Ok (-not (Test-Path -LiteralPath $lnk)) ('아이콘 지우기: ' + [System.IO.File]::ReadAllText($rq + '.out', $utf8))
  Write-Host '⑧ 정해진 시각에 저절로'
  function When([string]$j){ $f = Join-Path $Out 'when.json'; [System.IO.File]::WriteAllText($f, $j, $utf8); & powershell -NoProfile -ExecutionPolicy Bypass -STA -File (Join-Path $App 'program\studio.ps1') -Root $App -Icon $f; return [System.IO.File]::ReadAllText($f + '.out', $utf8) }
  function Left([string]$like){ return @(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like $like -and $_.ProcessId -ne $PID }) }
  $ew = EdgeWin; $r = $ew.Current.BoundingRectangle; [Hand]::Click([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height - 60)); $fg = [Hand]::GetForegroundWindow()
  $at = (Get-Date).AddSeconds(85).ToString('HH:mm'); $o = When ('{"do":"when","what":"set","folder":"macro-6","name":"아이콘 시험","times":["' + $at + '"],"days":127}'); Write-Host ('  ' + (Get-Date).ToString('HH:mm:ss') + ' ' + $o); Ok ($o -match '"ok":true' -and $o -match [regex]::Escape($at) -and $o -match '"next":"20') "$at 로 바꿈"
  Ok (Until { (LogText 'macro-6') -match '\[저절로\]' } 130) '정한 시각이 되니 저절로 켜짐'; Start-Sleep 2; Cons '알림'; Shot 'auto-soon'; Ok (Until { (Count 'macro-6' '=== 시작') -eq 2 } 60) '10초 뒤 시작'; Ok (Until { [Hand]::GetForegroundWindow() -eq $fg } 4) '도는 동안 쓰던 창이 앞에'; Cons '저절로 도는 중'
  Ok (Until { (Count 'macro-6' '=== 끝까지') -eq 2 } 40) '끝까지 함'; Ok (Until { @(Left '*macro-6*').Count -eq 0 } 20) '잘 끝나면 창이 저절로 닫힘'; Tail 'macro-6' 6; Start-Sleep 1; $i = Get-ScheduledTaskInfo -TaskPath '\MacroStudio\' -TaskName 'macro-6'; Ok ($i.LastTaskResult -eq 0) ('작업 스케줄러의 지난 결과: ' + $i.LastTaskResult + ' · 다음 ' + $i.NextRunTime)
  # 기다리는 시간을 줄여서: 아무도 없으면 끝냄
  $af = Join-Path $App 'tools\auto.ps1'; $t = [System.IO.File]::ReadAllText($af, $utf8); $t2 = $t.Replace('$SOON = 10;', '$SOON = 4;').Replace('$IDLE = 600;', '$IDLE = 8;'); Ok ($t2 -ne $t) '시험용으로 시간을 줄임'; [System.IO.File]::WriteAllText($af, $t2, (New-Object System.Text.UTF8Encoding $true))
  $m0 = Count 'macro-3' '=== 멈춤'; $o = When '{"do":"when","what":"set","folder":"macro-3","name":"시작 시험","times":["03:00"],"days":1}'; Ok ($o -match '"ok":true') '둘째 작업방도 켬'; Start-ScheduledTask -TaskPath '\MacroStudio\' -TaskName 'macro-3'
  Ok (Until { (LogText 'macro-3') -match '=== 멈춤: 10분 동안 아무도 없어 끝냈어요' } 150) '멈춤 창에서 아무도 없으면 끝냄'; Start-Sleep 2; Tail 'macro-3' 6; Shot 'auto-stay'; Ok (@(Left '*macro-3*macro.*').Count -eq 0) '기다리던 매크로도 끝남'; $n = @(Left '*auto.ps1*macro-3*').Count; Ok ($n -ge 1) "까닭을 적은 창은 남아 있음 ($n)"
  $c0 = Count 'macro-3' '\[저절로\]'; Start-ScheduledTask -TaskPath '\MacroStudio\' -TaskName 'macro-3'; [void](Until { (Count 'macro-3' '\[저절로\]') -gt $c0 } 40); foreach($k in 1..8){ if((LogText 'macro-3') -match '종료\(F9\) — 시작 전에'){ break }; [Hand]::Key(0x78); Start-Sleep -Milliseconds 400 }
  Ok ((LogText 'macro-3') -match '종료\(F9\) — 시작 전에') 'F9 = 이번엔 안 함'; Ok (Until { @(Left '*auto.ps1*macro-3*').Count -eq 0 } 15) '지난번에 남겨 둔 까닭 창도 닫힘'
  $o = When '{"do":"when","what":"del","folder":"macro-3"}'; Ok ($o -match '"ok":true' -and $o -notmatch 'macro-3' -and $o -match 'macro-6') ('끄기는 그 작업방 것만: ' + $o)
  # 맨 끝: 화면을 잠근 채
  Add-Type -Namespace Lk -Name W -MemberDefinition '[DllImport("user32.dll")] public static extern bool LockWorkStation();'
  $b0 = [Lk.W]::LockWorkStation(); $lk = Until { Get-Process -Name LogonUI -ErrorAction SilentlyContinue } 15; Write-Host ('  [잠금] ' + $b0 + ' · LogonUI ' + [bool]$lk); $s0 = Count 'macro-6' '=== 시작'; Start-ScheduledTask -TaskPath '\MacroStudio\' -TaskName 'macro-6'
  $x = Until { (LogText 'macro-6') -match '=== 멈춤: 화면이 잠겨 있어' } 45; if($lk){ Ok $x '잠긴 화면이면 시작하지 않고 까닭을 적음' } else { Write-Host '  (이 윈도우는 잠기지 않아 못 봄)' }; Tail 'macro-6' 4
  $o = When '{"do":"when","what":"del","folder":"macro-6"}'; Ok ($o -match '"list":\[\]') ('모두 끔: ' + $o)
  foreach($x in (Left '*auto.ps1*macro-*')){ & taskkill /PID $x.ProcessId /T /F 2>$null | Out-Null }
} catch { if($end -and $_.Exception.Message -eq $end){ Write-Host "  $end" } else { $script:fail++; Write-Host ('✗ 시험이 멈춤: ' + $_.Exception.Message + ' @' + $_.InvocationInfo.ScriptLineNumber); Shot 'stopped'; try { Look '멈춘 때' } catch {} } }
finally {
  foreach($x in @($q, $p)){ if($x -is [System.Diagnostics.Process] -and -not $x.HasExited){ & taskkill /PID $x.Id /T /F 2>$null | Out-Null } }   # 이 시험이 켠 것만
  $f = Join-Path $App 'program\workspace.json'; if(Test-Path -LiteralPath $f){ Copy-Item -LiteralPath $f -Destination $Out }
}
Write-Host ("윈도우 시험: $script:pass 통과 / $script:fail 실패"); exit $(if($script:fail){ 1 } else { 0 })
