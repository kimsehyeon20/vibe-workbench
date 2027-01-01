# 개발용: 진짜 윈도우를 '대본'대로 만지고, 동작마다 화면 사진을 돌려줌 (자유 사용 평가 · 버그 다시 겪어 보기). free.mjs 가 GitHub 의 빌린 윈도우에서 돌림
# - 대본 한 줄 = 손동작 하나. 마우스·키보드를 진짜로 움직이므로 쓰고 있는 PC 에서는 돌리지 말 것. 명령 설명은 free.md
param([string]$App, [string]$Out, [string]$Script, [string]$How = 'py', [string]$State = $env:STATE)
$ErrorActionPreference = 'Stop'; [void][System.IO.Directory]::CreateDirectory($Out); [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes, WindowsBase
$utf8 = New-Object System.Text.UTF8Encoding $false
foreach($f in 'run.ps1', 'human.ps1'){   # Hand(마우스·키)·Ime(한/영) 은 시험에 있는 것을 그대로 씀
  $t = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot $f), $utf8); $i = $t.IndexOf('Add-Type @"'); $b = $t.IndexOf("`n", $i) + 1; Add-Type -TypeDefinition $t.Substring($b, $t.IndexOf("`n`"@", $b) - $b) }
try { [void][System.Windows.Automation.ClientSettings].GetMethod('RegisterClientSideProviders').Invoke($null, @(,[System.Windows.Automation.ClientSideProviderDescription[]]@())) } catch {}
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public class See {
  [DllImport("user32.dll")] public static extern short VkKeyScanW(char c);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(P p); [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e); [DllImport("user32.dll")] static extern uint MapVirtualKey(uint c, uint t);
  public struct P { public int x, y; }
  [DllImport("user32.dll")] static extern bool SystemParametersInfoW(uint a, int p, IntPtr v, uint f);
  public static bool Scale(int step) { return SystemParametersInfoW(0x9F, step, IntPtr.Zero, 1); }   // 화면 배율: 권장에서 몇 칸 위 (100 → 125 → 150)
  public static string At(int x, int y) { P p; p.x = x; p.y = y; StringBuilder s = new StringBuilder(300); GetWindowTextW(GetAncestor(WindowFromPoint(p), 2), s, 300); return s.ToString(); }
  delegate bool Each(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongW")] static extern int StyleOf(IntPtr h, int i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "GetClassNameW")] static extern int ClassName(IntPtr h, StringBuilder b, int n);
  public static string Info(IntPtr h) { StringBuilder c = new StringBuilder(80), s = new StringBuilder(200); ClassName(h, c, 80); GetWindowTextW(h, s, 200); return c + " '" + s + "' style " + StyleOf(h, -16).ToString("X"); }
  public static long[] Pops() { System.Collections.Generic.List<long> o = new System.Collections.Generic.List<long>(); EnumWindows(delegate(IntPtr h, IntPtr p) { int s = StyleOf(h, -16); if (IsWindowVisible(h) && (s & 0x80000000) != 0 && (s & 0xC00000) != 0xC00000) o.Add(h.ToInt64()); return true; }, IntPtr.Zero); return o.ToArray(); }
  static bool Ext(int v) { return (v >= 0x21 && v <= 0x28) || v == 0x2D || v == 0x2E || (v >= 0x5B && v <= 0x5D); }
  [DllImport("imm32.dll")] static extern IntPtr ImmGetDefaultIMEWnd(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint ms, out IntPtr r);
  [DllImport("user32.dll", EntryPoint = "GetForegroundWindow")] static extern IntPtr Fg();
  public static void Han(bool on) { IntPtr r, w = ImmGetDefaultIMEWnd(Fg()); if (w == IntPtr.Zero) return; if (on) SendMessageTimeout(w, 0x283, new IntPtr(6), new IntPtr(1), 2, 300, out r); SendMessageTimeout(w, 0x283, new IntPtr(2), new IntPtr(on ? 1 : 0), 2, 300, out r); }
  public static void Down(int v) { keybd_event((byte)v, (byte)MapVirtualKey((uint)v, 0), Ext(v) ? 1u : 0u, UIntPtr.Zero); System.Threading.Thread.Sleep(35); }
  public static void Up(int v) { keybd_event((byte)v, (byte)MapVirtualKey((uint)v, 0), Ext(v) ? 3u : 2u, UIntPtr.Zero); System.Threading.Thread.Sleep(35); }
}
"@
[void][Hand]::SetProcessDPIAware()
$AE = [System.Windows.Automation.AutomationElement]; $TS = [System.Windows.Automation.TreeScope]; $all = [System.Windows.Automation.Condition]::TrueCondition
$script:n = 0; $script:last = ''; $jpg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }; $jq = New-Object System.Drawing.Imaging.EncoderParameters 1; $jq.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]62)
function Shot([int]$x = 0, [int]$y = 0, [int]$w = 0, [int]$h = 0){   # 지금 화면 → jpg. 앞 사진과 똑같으면 안 남김
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; if($w -le 0){ $w = $b.Width; $h = $b.Height }
  $i = New-Object System.Drawing.Bitmap $w, $h; $g = [System.Drawing.Graphics]::FromImage($i)
  try { $g.CopyFromScreen($x, $y, 0, 0, $i.Size); if($w -eq $b.Width){ $c = [System.Windows.Forms.Cursor]::Position; $g.DrawEllipse([System.Drawing.Pens]::Red, $c.X - 7, $c.Y - 7, 14, 14) } } catch { return '(사진을 못 찍음: ' + $_.Exception.Message + ')' }
  $m = New-Object System.IO.MemoryStream; $i.Save($m, $jpg, $jq); $g.Dispose(); $i.Dispose(); $a = $m.ToArray(); $k = [BitConverter]::ToString([System.Security.Cryptography.MD5]::Create().ComputeHash($a)); if($k -eq $script:last){ return '화면 그대로' }; $script:last = $k
  $f = '{0:000}.jpg' -f $script:n; [System.IO.File]::WriteAllBytes((Join-Path $Out $f), $a); return "사진 $f"
}
function Wins(){ foreach($i in 1..3){ try { return @($AE::RootElement.FindAll($TS::Children, $all)) } catch { if($i -eq 3){ return @() }; Start-Sleep -Milliseconds 200 } } }
function Rect($e){ $r = $e.Current.BoundingRectangle; if($r.IsEmpty){ return $null }; return $r }
function Pops(){ foreach($h in [See]::Pops()){ try { $e = $AE::FromHandle([IntPtr]$h); $r = Rect $e; if($r -and $r.Width -gt 60 -and $r.Height -gt 30 -and $r.Height -lt 895 -and $e.Current.ClassName -notmatch 'Progman|WorkerW|Shell_TrayWnd'){ $e } } catch {} } }   # 제목 줄 없이 떠 있는 창(오른쪽 단추 메뉴)
function Vis($e){ try { $r = Rect $e; return ($r -and -not $e.Current.IsOffscreen -and $r.Width -gt 2 -and $r.Height -gt 2) } catch { return $false } }
function Kind($e){ return $e.Current.ControlType.ProgrammaticName.Replace('ControlType.', '') }
$hot = 'Button', 'Hyperlink', 'Edit', 'ListItem', 'MenuItem', 'CheckBox', 'RadioButton', 'TabItem', 'ComboBox', 'TreeItem', 'SplitButton', 'DataItem'
function Find([string]$name, [string]$win){   # 앞에 있는 창부터: 똑같은 이름 → 이름에 들어 있음. 누를 수 있는 종류를 먼저
  if($name -match '^@(.+)$'){ $m = $Matches[1]; foreach($w in (Pops)){ foreach($e in $w.FindAll($TS::Descendants, $all)){ try { if($e.Current.Name -like "$m*" -and (Vis $e)){ return $e } } catch {} } }; return $null }   # "@이름" = 떠 있는 메뉴 안에서만
  $ws = @(Wins | Where-Object { try { ($win -eq '' -or $_.Current.Name -like "*$win*") -and (Vis $_) } catch { $false } }); $like = $null
  foreach($w in $ws){
    $s = @($w.FindAll($TS::Subtree, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $name, [System.Windows.Automation.PropertyConditionFlags]::IgnoreCase))) | Where-Object { Vis $_ }); if($s.Count){ $h = @($s | Where-Object { $hot -contains (Kind $_) }); return $(if($h.Count){ $h[0] } else { $s[0] }) }
  }
  foreach($w in $ws){
    $c = New-Object System.Windows.Automation.CacheRequest; $c.Add($AE::NameProperty); $r = $c.Activate(); try { $l = $w.FindAll($TS::Descendants, $all) } finally { $r.Dispose() }
    $s = @($l | Where-Object { $_.Cached.Name -and $_.Cached.Name.IndexOf($name, [StringComparison]::OrdinalIgnoreCase) -ge 0 } | Where-Object { Vis $_ }); if($s.Count){ $h = @($s | Where-Object { $hot -contains (Kind $_) }); if($h.Count){ return $h[0] }; if(-not $like){ $like = $s[-1] } }
  }
  return $like
}
function Spot($a){   # 자리(x y) 또는 "이름" ["창"] → @(x, y, 말)
  if($a.Count -ge 2 -and $a[0] -match '^-?\d+$' -and $a[1] -match '^-?\d+$'){ return @([int]$a[0], [int]$a[1], '') }
  $w = $(if($a.Count -ge 2){ $a[1] } else { '' }); $t = [DateTime]::Now.AddSeconds(6); $e = $null
  while(-not $e){ try { $e = Find $a[0] $w } catch {}; if($e -or [DateTime]::Now -gt $t){ break }; Start-Sleep -Milliseconds 300 }
  if(-not $e){ return $null }; $r = Rect $e; $x = [int]($r.X + $r.Width / 2); $y = [int]($r.Y + $r.Height / 2); $k = Kind $e; $nm = [string]$e.Current.Name; if($nm.Length -gt 60){ $nm = $nm.Substring(0, 60) + '…' }
  return @($x, $y, " → $k '$nm' ($x, $y) · 그 자리에 보이는 창 '$([See]::At($x, $y))'")
}
$VK = @{ ctrl = 0x11; shift = 0x10; alt = 0x12; win = 0x5B; enter = 0x0D; tab = 9; esc = 0x1B; space = 0x20; backspace = 8; delete = 0x2E; del = 0x2E; insert = 0x2D; home = 0x24; end = 0x23; pageup = 0x21; pagedown = 0x22; left = 0x25; up = 0x26; right = 0x27; down = 0x28; hangul = 0x15; printscreen = 0x2C; menu = 0x5D; plus = 0xBB; minus = 0xBD }; 1..12 | ForEach-Object { $VK["f$_"] = 0x6F + $_ }
function Keys([string]$s){ $v = @(foreach($k in $s.ToLower() -split '\+'){ if($VK.ContainsKey($k)){ $VK[$k] } elseif($k.Length -eq 1){ [See]::VkKeyScanW([char]$k) -band 0xFF } else { throw "모르는 키: $k" } }); foreach($k in $v){ [See]::Down($k) }; [array]::Reverse($v); foreach($k in $v){ [See]::Up($k) } }
$HL = 'r', 'R', 's', 'e', 'E', 'f', 'a', 'q', 'Q', 't', 'T', 'd', 'w', 'W', 'c', 'z', 'x', 'v', 'g'; $HM = 'k', 'o', 'i', 'O', 'j', 'p', 'u', 'P', 'h', 'hk', 'ho', 'hl', 'y', 'n', 'nj', 'np', 'nl', 'b', 'm', 'ml', 'l'
$HF = '', 'r', 'R', 'rt', 's', 'sw', 'sg', 'e', 'f', 'fr', 'fa', 'fq', 'ft', 'fx', 'fv', 'fg', 'a', 'q', 'qt', 't', 'T', 'd', 'w', 'c', 'z', 'x', 'v', 'g'
function One([char]$c){ $k = [See]::VkKeyScanW($c); if($k -eq -1){ return $false }; $s = ($k -shr 8) -band 1; if($s){ [See]::Down(0x10) }; [See]::Down($k -band 0xFF); [See]::Up($k -band 0xFF); if($s){ [See]::Up(0x10) }; return $true }
function HanSet([bool]$on){   # 한/영 키를 누르고, 그래도 안 바뀌면(빌린 윈도우의 메모장) 입력기에 직접
  [See]::Down(0x15); [See]::Up(0x15); foreach($i in 1..4){ Start-Sleep -Milliseconds 60; if((HanOn) -eq $on){ return } }; [See]::Han($on); Start-Sleep -Milliseconds 120
}
function HanOn(){ return ([Ime]::State() -match '0412') -and [Ime]::On() }   # 한국어 자판이 아닌 창은 늘 영문
function TypeText([string]$s){   # 사람처럼 자판으로: 한글은 두벌식 자모를 하나씩, 한/영은 필요할 때 바꿈
  $han = $s -match '[가-힣]'; if($han -and [Ime]::State() -notmatch '0412'){ [void][Ime]::Korean() }; $bad = ''
  foreach($c in $s.Replace('\n', "`n").Replace('\t', "`t").ToCharArray()){
    $u = [int]$c; if($u -ge 0xAC00 -and $u -le 0xD7A3){ if(-not (HanOn)){ HanSet $true }; $u -= 0xAC00; foreach($k in ($HL[[math]::Floor($u / 588)] + $HM[[math]::Floor(($u % 588) / 28)] + $HF[$u % 28]).ToCharArray()){ [void](One $k) }; continue }
    if($c -eq "`n"){ [See]::Down(0x0D); [See]::Up(0x0D); continue }; if($c -eq "`t"){ [See]::Down(9); [See]::Up(9); continue }
    if([char]::IsLetter($c) -and (HanOn)){ HanSet $false }
    if(-not (One $c)){ $bad += $c }
  }
  if($bad){ return " (자판에 없는 글자는 못 침: $bad)" }; return ''
}
function RecOpen(){   # 녹화기는 프로그램이 보낸 입력을 일부러 안 적음 → 이 도구의 손도 '프로그램이 보낸 것'이라, 이 PC 의 녹화기만 그 거르기를 끔
  $f = Join-Path $App 'tools\record.ps1'; if(-not (Test-Path -LiteralPath $f)){ return }; try { $t = [System.IO.File]::ReadAllText($f, $utf8); $u = $t.Replace('if ((m.flags & 3) == 0) {', 'if (true) {').Replace('if ((k.flags & 0x10) == 0 && (down || up)) {', 'if (down || up) {'); if($u -ne $t){ [System.IO.File]::WriteAllText($f, $u, (New-Object System.Text.UTF8Encoding $true)) } } catch {}
}
function Words([string]$s){ return @([regex]::Matches($s, '"([^"]*)"|(\S+)') | ForEach-Object { if($_.Groups[1].Success){ $_.Groups[1].Value } else { $_.Groups[2].Value } }) }
function Path1([string]$p){ $d = [Environment]::GetFolderPath('DesktopDirectory'); return [Environment]::ExpandEnvironmentVariables(($p -replace '^바탕 ?화면', $d -replace '^다운로드', (Join-Path $env:USERPROFILE 'Downloads') -replace '^문서', [Environment]::GetFolderPath('MyDocuments'))) }
function StartApp(){
  if($How -eq 'ps'){ Start-Process -FilePath $env:ComSpec -ArgumentList ('/c ""' + (Join-Path $App 'STUDIO.bat') + '""') -WindowStyle Minimized } else { Start-Process -FilePath (Join-Path (Split-Path -Parent (Get-Command python).Source) 'pythonw.exe') -ArgumentList ('"' + (Join-Path $App 'MacroStudio.pyw') + '"') }
  $t = [DateTime]::Now.AddSeconds(50); while([DateTime]::Now -lt $t){ foreach($w in (Wins)){ try { if($w.Current.Name -eq '매크로 설계소' -and $w.Current.ClassName -ne '#32770' -and (Test-Path -LiteralPath (Join-Path $App 'tools\macros.json'))){ $k = [DateTime]::Now.AddSeconds(15); while([DateTime]::Now -lt $k){ $e = $null; try { $e = Find '● 녹화' '매크로 설계소' } catch {}; if($e){ break }; Start-Sleep -Milliseconds 400 }; return ' → 창이 떴어요' } } catch {} }; Start-Sleep -Milliseconds 500 }; return ' → 50초 안에 창이 안 떴어요'
}
function Act([string]$line){
  $c, $rest = $line -split '\s+', 2; $rest = [string]$rest; $a = @(Words $rest); $c = $c.ToLower()
  switch($c){
    { $_ -in 'click', 'dclick', 'rclick', 'move' } {
      $p = Spot $a; if(-not $p){ return " → ✗ '$($a[0])' 을(를) 화면에서 못 찾음" }
      if($c -eq 'rclick'){ [Hand]::Right($p[0], $p[1]) } elseif($c -eq 'dclick'){ [Hand]::Twice($p[0], $p[1]) } elseif($c -eq 'move'){ [void][Hand]::SetCursorPos($p[0], $p[1]); Start-Sleep -Milliseconds 700 } else { [Hand]::Click($p[0], $p[1]) }
      return $p[2] }
    'drag' { [Hand]::Drag([int]$a[0], [int]$a[1], [int]$a[2], [int]$a[3]); return '' }
    'scroll' { [void][Hand]::SetCursorPos([int]$a[0], [int]$a[1]); Start-Sleep -Milliseconds 150; $k = $(if($a.Count -gt 3){ [int]$a[3] } else { 3 }); foreach($i in 1..$k){ [Hand]::Wheel($(if($a[2] -eq 'up'){ 120 } else { -120 })) }; return '' }
    'type' { return (TypeText $rest) }
    'paste' { [System.Windows.Forms.Clipboard]::SetText($rest.Replace('\n', "`r`n").Replace('\t', "`t")); Keys 'ctrl+v'; return '' }
    'key' { foreach($k in $a){ Keys $k; Start-Sleep -Milliseconds 120 }; return '' }
    'wait' { Start-Sleep -Milliseconds ([int]([double]$a[0] * 1000)); return '' }
    'waitfor' { $sec = $(if($a.Count -gt 1){ [double]$a[1] } else { 20 }); $t0 = [DateTime]::Now; while(([DateTime]::Now - $t0).TotalSeconds -lt $sec){ $e = $null; try { $e = Find $a[0] '' } catch {}; if($e){ return (" → {0:0.0}초 만에 보임" -f ([DateTime]::Now - $t0).TotalSeconds) }; Start-Sleep -Milliseconds 400 }; return " → ✗ $sec 초를 기다려도 안 보임" }
    'program' { return (StartApp) }
    'open' { $t = $(if($a[0] -eq '업무포털'){ $k = [Uri](Join-Path (Split-Path -Parent $PSScriptRoot) 'blind\web\office.html'); $k.AbsoluteUri } else { Path1 $a[0] }); if($t -match '^(https?|file)://|\.html?$'){ Start-Process msedge -ArgumentList ('"' + $t + '"') } else { if($a.Count -gt 1){ Start-Process -FilePath $t -ArgumentList (($a[1..9] | Where-Object { $_ } | ForEach-Object { '"' + (Path1 $_) + '"' }) -join ' ') } else { Start-Process -FilePath $t } }; Start-Sleep 2; return '' }
    'pops' { $o = ''; foreach($w in (Pops)){ $r = Rect $w; $o += "`n    [뜬 창] " + [See]::Info([IntPtr]$w.Current.NativeWindowHandle) + ' ' + (Kind $w) + " '" + $w.Current.Name + "' (" + [int]$r.X + ', ' + [int]$r.Y + ') ' + [int]$r.Width + 'x' + [int]$r.Height; $k = 0; foreach($e in $w.FindAll($TS::Descendants, $all)){ try { if($k -lt 40 -and $e.Current.Name.Trim() -and (Vis $e)){ $r = Rect $e; $k++; $o += "`n      " + (Kind $e) + " '" + $e.Current.Name + "' (" + [int]($r.X + $r.Width / 2) + ', ' + [int]($r.Y + $r.Height / 2) + ')' } } catch {} } }; return $o }
    'who' { $o = ''; $e = $AE::FromPoint((New-Object System.Windows.Point ([double]$a[0]), ([double]$a[1]))); $tw = [System.Windows.Automation.TreeWalker]::ControlViewWalker; for($d = 0; $e -and $d -lt 14; $d++){ $h = $e.Current.NativeWindowHandle; $o += "`n      " + (Kind $e) + " '" + $e.Current.Name + "'" + $(if($h){ ' · ' + [See]::Info([IntPtr]$h) }); $e = $tw.GetParent($e) }; return $o }
    'ime' { return ' → ' + [Ime]::State() }
    'probe' {   # 그 자리에 무엇이 있느냐고 여러 번 물어 보기 (브라우저의 답이 언제 맞아지나)
      $q = Spot $a; $p = New-Object System.Windows.Point ([double]$q[0]), ([double]$q[1]); $o = $q[2]; $sw = [System.Diagnostics.Stopwatch]::StartNew(); $tw = [System.Windows.Automation.TreeWalker]::RawViewWalker
      foreach($ms in 0, 60, 120, 250, 500, 1000){ while($sw.ElapsedMilliseconds -lt $ms){ Start-Sleep -Milliseconds 10 }; $t1 = $sw.ElapsedMilliseconds; $e = $AE::FromPoint($p); $s = ''; for($c = $e; $c -and $s.Length -lt 160; $c = $tw.GetParent($c)){ $s += ' < ' + (Kind $c) + "'" + ([string]$c.Current.Name) + "'" }; $o += "`n      ${t1}ms (답 " + ($sw.ElapsedMilliseconds - $t1) + 'ms 걸림)' + $s }
      return $o }
    'probe2' {   # (재어 보기용) 같은 자리를 여러 길로 물음
      if(-not ('Msaa' -as [type])){ Add-Type -ReferencedAssemblies Accessibility -TypeDefinition @'
using System; using System.Runtime.InteropServices; using Accessibility;
public static class Msaa {
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X, Y; }
  [DllImport("oleacc.dll")] static extern int AccessibleObjectFromPoint(PT p, [MarshalAs(UnmanagedType.Interface)] out IAccessible a, out object c);
  [DllImport("user32.dll")] static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(PT p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, System.Text.StringBuilder s, int n);
  public static string At(int x, int y) { PT p; p.X = x; p.Y = y; IAccessible a; object c; int r = AccessibleObjectFromPoint(p, out a, out c); if (r != 0 || a == null) return "0x" + r.ToString("x"); try { return a.get_accRole(c) + " '" + a.get_accName(c) + "' child=" + c; } catch (Exception e) { return e.GetType().Name; } }
  public static void Nudge(int x, int y) { mouse_event(1, x, y, 0, UIntPtr.Zero); }
  public static string Win(int x, int y) { PT p; p.X = x; p.Y = y; var s = new System.Text.StringBuilder(200); IntPtr h = WindowFromPoint(p); GetClassNameW(h, s, 200); return s.ToString(); }
}
'@ }
      $q = Spot $a; $x = [int]$q[0]; $y = [int]$q[1]; $p = New-Object System.Windows.Point ([double]$x), ([double]$y); $tw = [System.Windows.Automation.TreeWalker]::RawViewWalker; $o = $q[2] + ' 창 종류 ' + [Msaa]::Win($x, $y)
      $one = { $e = $AE::FromPoint($p); $s = (Kind $e) + " '" + $e.Current.Name + "' " + (Rect $e); $u = $tw.GetParent($e); if($u){ $s += ' < ' + (Kind $u) + " '" + $u.Current.Name + "'" }; $s }
      foreach($k in 1..3){ $o += "`n      UIA $k  " + (& $one); Start-Sleep -Milliseconds 70 }
      foreach($k in 1..3){ $o += "`n      MSAA $k " + [Msaa]::At($x, $y); Start-Sleep -Milliseconds 70 }
      [void][Hand]::SetCursorPos($x - 6, $y); Start-Sleep -Milliseconds 120; foreach($k in 1..6){ [Msaa]::Nudge(1, 0); Start-Sleep -Milliseconds 40 }; Start-Sleep -Milliseconds 200
      foreach($k in 1..3){ $o += "`n      흔든 뒤 UIA $k  " + (& $one); Start-Sleep -Milliseconds 70 }
      foreach($k in 1..2){ $o += "`n      흔든 뒤 MSAA $k " + [Msaa]::At($x, $y); Start-Sleep -Milliseconds 70 }
      $p0 = $p; $p = New-Object System.Windows.Point ([double]($x + 500)), ([double]($y + 300)); $null = $AE::FromPoint($p); Start-Sleep -Milliseconds 90; $o += "`n      빈 곳      " + (& $one); $p = $p0; Start-Sleep -Milliseconds 90
      foreach($k in 1..3){ $o += "`n      빈 곳 물은 뒤 UIA $k  " + (& $one); Start-Sleep -Milliseconds 70 }
      return $o }
    'probe3' {   # (재어 보기용) 빈 곳을 먼저 물어 답을 지운 뒤 그 자리를 물음
      $q = Spot $a; $x = [int]$q[0]; $y = [int]$q[1]; $tw = [System.Windows.Automation.TreeWalker]::RawViewWalker; $o = ''
      $one = { param($x, $y) $e = $AE::FromPoint((New-Object System.Windows.Point ([double]$x), ([double]$y))); $s = (Kind $e) + " '" + $e.Current.Name + "'"; $u = $tw.GetParent($e); if($u){ $s += ' < ' + (Kind $u) + " '" + $u.Current.Name + "'" }; $s }
      foreach($k in 1..3){ $o += "`n      그냥 $k  " + (& $one $x $y); Start-Sleep -Milliseconds 70 }
      foreach($k in 1..2){ $null = & $one ($x + 560) ($y + 8); Start-Sleep -Milliseconds 90 }; $o += "`n      빈 곳  " + (& $one ($x + 560) ($y + 8)); Start-Sleep -Milliseconds 90
      foreach($k in 1..3){ $o += "`n      뒤에 $k  " + (& $one $x $y); Start-Sleep -Milliseconds 70 }
      return $q[2] + $o }
    'windows' { $o = ''; foreach($w in (Wins)){ try { $r = Rect $w; if($w.Current.Name -and $r){ $o += "`n      '" + $w.Current.Name + "' (" + [int]$r.X + ', ' + [int]$r.Y + ') ' + [int]$r.Width + 'x' + [int]$r.Height } } catch {} }; return $o }
    'list' { $o = ''; $k = 0; foreach($w in (Wins)){ try { if($w.Current.Name -notlike ('*' + $a[0] + '*')){ continue }; $o += "`n    [창] '" + $w.Current.Name + "'"; foreach($e in $w.FindAll($TS::Descendants, $all)){ try { if($k -lt 260 -and $e.Current.Name.Trim() -and (Vis $e)){ $r = Rect $e; $k++; $nm = $e.Current.Name; if($nm.Length -gt 90){ $nm = $nm.Substring(0, 90) + '…' }; $o += "`n      " + (Kind $e) + " '" + ($nm -replace '\s+', ' ') + "' (" + [int]($r.X + $r.Width / 2) + ', ' + [int]($r.Y + $r.Height / 2) + ')' + $(if(-not $e.Current.IsEnabled){ ' 회색' }) } } catch {} } } catch {} }; return $o }
    'clip' { return ' → 복사해 둔 글: ' + [System.Windows.Forms.Clipboard]::GetText() }
    'mkfile' { $f = Path1 $a[0]; [void][System.IO.Directory]::CreateDirectory((Split-Path -Parent $f)); [System.IO.File]::WriteAllText($f, ([string]$a[1]).Replace('\n', "`r`n").Replace('\t', "`t"), (New-Object System.Text.UTF8Encoding $true)); return '' }
    'file' { $f = Path1 $a[0]; if(Test-Path -LiteralPath $f -PathType Container){ return "`n      " + ((Get-ChildItem -LiteralPath $f | ForEach-Object { $_.LastWriteTime.ToString('MM-dd HH:mm') + '  ' + $(if($_.PSIsContainer){ '[폴더] ' } else { '' + $_.Length + '바이트 ' }) + $_.Name }) -join "`n      ") }; if(-not (Test-Path -LiteralPath $f)){ return ' → 그런 파일·폴더가 없어요' }; $s = New-Object System.IO.FileStream $f, 'Open', 'Read', 'ReadWrite'; $r = New-Object System.IO.StreamReader $s, $utf8; try { $x = $r.ReadToEnd() } finally { $r.Close() }; if($x.Length -gt 6000){ $x = $x.Substring(0, 6000) + ' …(뒤 생략)' }; return "`n      " + ($x -replace '\r?\n', "`n      ") }
    'scale' { $k = @(100, 125, 150, 175, 200).IndexOf([int]$a[0]); $r = [See]::Scale($k); Start-Sleep 3; return " → $r" }
    'winpos' { foreach($w in (Wins)){ try { if($w.Current.Name -like ('*' + $a[0] + '*')){ $v = $w.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern); $v.SetWindowVisualState('Normal'); Start-Sleep -Milliseconds 300; $v = $w.GetCurrentPattern([System.Windows.Automation.TransformPattern]::Pattern); $v.Resize([double]$a[3], [double]$a[4]); $v.Move([double]$a[1], [double]$a[2]); return '' } } catch { return ' → ✗ ' + $_.Exception.Message } }; return ' → ✗ 그런 창이 없어요' }
    'close' { foreach($w in (Wins)){ try { if($w.Current.Name -like ('*' + $a[0] + '*')){ $w.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).Close(); return '' } } catch {} }; return ' → ✗ 그런 창이 없어요' }
    { $_ -in 'look', 'note' } { return '' }
    default { return " → ✗ 모르는 명령" }
  }
}
Write-Host '@@LOG'; $t0 = [DateTime]::Now; $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; Write-Host "화면 $($b.Width)x$($b.Height)"
if($State){ $d = Join-Path $App 'program'; [void][System.IO.Directory]::CreateDirectory($d); $m = New-Object System.IO.Compression.GZipStream (New-Object System.IO.MemoryStream (,[Convert]::FromBase64String($State))), ([System.IO.Compression.CompressionMode]::Decompress); $r = New-Object System.IO.StreamReader $m, $utf8; [System.IO.File]::WriteAllText((Join-Path $d 'workspace.json'), $r.ReadToEnd(), $utf8); Write-Host '(지난번에 만든 것을 이어서 씀)' }
$lines = @([System.IO.File]::ReadAllText($Script, $utf8) -split '\r?\n' | ForEach-Object { $_.Trim() } | Where-Object { $_ -and $_[0] -ne '#' })
if($lines.Count -and $lines[0] -eq 'nohelp'){   # 평가용: 도움말·안내서로 가는 길을 화면에서 뺌
  $f = Join-Path $App 'program\app\style.css'; [System.IO.File]::AppendAllText($f, "`n#help-btn, .start-more, a[href*='guide.html'], #start-practice { display: none !important }`n", $utf8); Get-ChildItem -LiteralPath $App -Filter '*.txt' | Remove-Item; $lines = @($lines | Select-Object -Skip 1) }
if($lines.Count -and $lines[0] -ne 'nostart'){ Write-Host ('[000] program' + (StartApp) + ' · ' + (Shot)) } else { $lines = @($lines | Select-Object -Skip 1) }
foreach($line in $lines){
  if(([DateTime]::Now - $t0).TotalSeconds -gt 600){ Write-Host '(10분이 넘어 여기서 끊음)'; break }
  $script:n++; RecOpen; $s = [DateTime]::Now; $o = try { Act $line } catch { ' → ✗ ' + $_.Exception.Message + ' @' + $_.InvocationInfo.ScriptLineNumber }
  $w = $(if($line -match '^(look|note|wait|waitfor|windows|list|clip|file|mkfile)\b'){ 0 } else { 450 }); if($w){ Start-Sleep -Milliseconds $w }
  $a = @(Words $line); $p = $(if($line -match '^(note|clip|file|mkfile|windows|list)\b'){ '' } elseif($a[0] -eq 'look' -and $a.Count -eq 5){ Shot ([int]$a[1]) ([int]$a[2]) ([int]$a[3]) ([int]$a[4]) } else { Shot })
  Write-Host (('[{0:000}] {1:0}초 {2}' -f $script:n, ($s - $t0).TotalSeconds, $line) + $(if($p){ " · $p" }) + $o)
}
$script:n++; Write-Host ("[{0:000}] (대본 끝) · {1}" -f $script:n, (Shot)); Write-Host '@@END'
# 만드는 쪽이 볼 것: 작업방·실행 기록·오류 (평가자에게는 안 보여 줌)
$keep = Join-Path $Out 'keep'; [void][System.IO.Directory]::CreateDirectory($keep)
foreach($f in @((Join-Path $App 'program\workspace.json'), (Join-Path $env:LOCALAPPDATA 'MacroStudio\error.txt'))){ if(Test-Path -LiteralPath $f){ Copy-Item -LiteralPath $f -Destination $keep } }
Get-ChildItem -LiteralPath $App -Recurse -Filter '*.log' -ErrorAction SilentlyContinue | ForEach-Object { try { $s = New-Object System.IO.FileStream $_.FullName, 'Open', 'Read', 'ReadWrite'; $r = New-Object System.IO.StreamReader $s, $utf8; [System.IO.File]::WriteAllText((Join-Path $keep ($_.Directory.Parent.Name + '-' + $_.Name)), $r.ReadToEnd(), $utf8); $r.Close() } catch {} }
