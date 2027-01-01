# -*- 매크로 설계소 PC 프로그램 -*-  (파이썬이 없는 PC 용 — 있으면 MacroStudio.pyw. STUDIO.bat 이 여는 창: 작업방·녹화·고치기·AI·실행을 한곳에서)
# 창 안에는 program\app 의 화면을 그대로 띄우고, 화면이 부탁한 "정해 둔 일"만 여기서 해요. 포트를 열지 않고, AI 요청 말고는 밖으로 나가지 않아요.
param([switch]$NoWindow, [string]$Root = '', [string]$Data = '', [string]$Icon = '')
$ErrorActionPreference = 'Stop'
if($Root -eq ''){ $Root = Split-Path -Parent $PSScriptRoot }
if($Data -eq ''){ $Data = Join-Path $env:LOCALAPPDATA 'MacroStudio' }
$Root = [System.IO.Path]::GetFullPath($Root); $Prog = Join-Path $Root 'program'
$AppUrl = 'https://macro-studio.example/'   # 이 창 안에서만 통하는 가짜 주소 (.example 은 실제로 쓰이지 않게 정해진 이름)
$Enc = New-Object System.Text.UTF8Encoding $false
$psExe = 'powershell.exe'
if("$env:SystemRoot" -ne ''){ $x = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'; if(Test-Path -LiteralPath $x){ $psExe = $x } }
$script:sec = New-Object 'System.Collections.Generic.Dictionary[string,object]'; $script:hours = 12   # 🔒 기억한 암호 (작업방<탭>이름 → 잠근 글·넣은 때) — 메모리에만. <탭>api = 저장하지 않기로 한 API 키
$script:parts = @{}; $script:run = $null; $script:rec = $null; $script:asks = @{}; $script:http = $null; $script:bye = $false
$script:Hide = {}; $script:Back = {}   # 창 부분이 채움: 실행·녹화 동안 창 내리기 / 다시 올리기

# ---------- 글자·파일 ----------
function J($v){   # 값 → JSON (PS 5.1 의 변환 한도에 안 걸리게 직접)
  if($null -eq $v){ return 'null' }
  if($v -is [bool]){ return $(if($v){ 'true' } else { 'false' }) }
  if($v -is [int] -or $v -is [long] -or $v -is [double]){ return $v.ToString([System.Globalization.CultureInfo]::InvariantCulture) }
  if($v -is [System.Collections.IDictionary]){ $a = New-Object System.Collections.ArrayList; foreach($k in @($v.Keys)){ [void]$a.Add((J ([string]$k)) + ':' + (J $v[$k])) }; return '{' + ($a.ToArray() -join ',') + '}' }
  if($v -is [System.Array]){ $a = New-Object System.Collections.ArrayList; foreach($k in $v){ [void]$a.Add((J $k)) }; return '[' + ($a.ToArray() -join ',') + ']' }
  $t = ([string]$v).Replace('\', '\\').Replace('"', '\"').Replace("`r", '\r').Replace("`n", '\n').Replace("`t", '\t')
  return '"' + [regex]::Replace($t, '[\x00-\x1f\x7f\u2028\u2029]', { param($m) '\u' + ([int][char]$m.Value[0]).ToString('x4') }) + '"'
}
function ReadText([string]$p){   # 백신·다른 프로그램이 잠깐 잡고 있으면 조금 뒤 다시
  if(-not (Test-Path -LiteralPath $p -PathType Leaf)){ return $null }
  for($i = 0; $i -lt 5; $i++){ try { return [System.IO.File]::ReadAllText($p) } catch { Start-Sleep -Milliseconds 50 } }
  return [System.IO.File]::ReadAllText($p)
}
function NeedDir([string]$d){ if(-not (Test-Path -LiteralPath $d)){ [void][System.IO.Directory]::CreateDirectory($d) } }
function WriteSafe([string]$p, [byte[]]$b){   # 임시 파일에 다 쓴 뒤 바꿔치기 (중간에 꺼져도 반쪽 파일이 안 남게)
  NeedDir (Split-Path -Parent $p); $tmp = $p + '.tmp'
  [System.IO.File]::WriteAllBytes($tmp, $b)
  if(Test-Path -LiteralPath $p){
    try { [System.IO.File]::Replace($tmp, $p, [NullString]::Value) } catch { [System.IO.File]::Copy($tmp, $p, $true); [System.IO.File]::Delete($tmp) }
  } else { [System.IO.File]::Move($tmp, $p) }
}
function Bytes([string]$t, [bool]$bom){ $b = $Enc.GetBytes($t); if($bom){ $r = New-Object byte[] ($b.Length + 3); $r[0] = 0xEF; $r[1] = 0xBB; $r[2] = 0xBF; [Array]::Copy($b, 0, $r, 3, $b.Length); return ,$r }; return ,$b }
function SameFile([string]$p, [byte[]]$b){
  if(-not (Test-Path -LiteralPath $p -PathType Leaf)){ return $false }
  if((New-Object System.IO.FileInfo $p).Length -ne $b.Length){ return $false }
  return [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($p)) -ceq [Convert]::ToBase64String($b)
}
# 화면이 쓸 수 있는 파일은 이것뿐 (이미지·variables.txt·실행기록·녹화·프로그램 자신은 못 건드림)
$PutOk = '\A(START\.bat|README\.txt|tools/(menu|find-xy|pick-region|ocr-test|record|pc-check|auto|images|look)\.ps1|tools/macros\.json|macro-[0-9]{1,6}/(RUN\.bat|macro\.ps1|part\.ps1|macro\.py))\z'
function LoopDir([string]$f){ if($f -cnotmatch '\Amacro-[0-9]{1,6}\z'){ throw "작업방 폴더 이름이 이상해요: $f" }; return (Join-Path $Root $f) }
function TextOf($m){   # 나눠 보낸 글이면 합침
  $k = [string]$m.key; if($k -eq ''){ return [string]$m.text }
  if(-not $script:parts.ContainsKey($k)){ throw '보낸 글이 끊겼어요. 다시 해 주세요.' }
  $t = $script:parts[$k].ToString(); $script:parts.Remove($k); return $t
}

# ---------- 작업방 ----------
function DoHello($m){
  $script:agent = $false
  $ws = Join-Path $Prog 'workspace.json'; $from = 'workspace'
  if($m.alt -eq $true -and (Test-Path -LiteralPath $ws)){   # 작업방 파일이 깨졌음: 따로 남기고 프로그램이 남긴 가장 최근 판으로
    [System.IO.File]::Copy($ws, (Join-Path $Prog 'workspace.bad.json'), $true); [System.IO.File]::Delete($ws)
    $bd = Join-Path $Prog 'backup'; if(Test-Path -LiteralPath $bd){ $f = @(Get-ChildItem -LiteralPath $bd -Filter 'workspace-*.json' | Sort-Object Name -Descending)[0]; if($f){ [System.IO.File]::Copy($f.FullName, $ws, $true) } }
  }
  $text = ReadText $ws
  if($null -eq $text -and (Test-Path -LiteralPath ($ws + '.tmp'))){ $text = ReadText ($ws + '.tmp') }
  if($null -eq $text){   # 처음 열었으면: 지금까지 쓰던 macro-studio 폴더의 가장 최근 백업
    $from = ''; $d = Join-Path $Root 'tools'
    if(Test-Path -LiteralPath $d){ $f = @(Get-ChildItem -LiteralPath $d -Filter 'backup-*.json' | Sort-Object Name -Descending)[0]; if($f){ $text = ReadText $f.FullName; $from = 'backup' } }
  }
  $web = ReadText (Join-Path $Prog 'from-web.json')
  $w = 0; $h = 0; try { $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $w = $b.Width; $h = $b.Height } catch {}
  return @{ root = $Root; site = (Site); text = $text; from = $from; web = $web; screen = @{ w = $w; h = $h }; ai = (AiInfo) }
}
function DoWsSave($m){
  $t = TextOf $m; if($t.Length -lt 2 -or $t[0] -ne '{'){ throw '저장할 내용이 비었어요' }
  $p = Join-Path $Prog 'workspace.json'
  if(Test-Path -LiteralPath $p){   # 하루의 첫 저장 때 어제까지의 모습을 남김 (최근 30개)
    $bd = Join-Path $Prog 'backup'; $bf = Join-Path $bd ('workspace-' + (Get-Date).ToString('yyyyMMdd') + '.json')
    if(-not (Test-Path -LiteralPath $bf)){ NeedDir $bd; [System.IO.File]::Copy($p, $bf, $false); @(Get-ChildItem -LiteralPath $bd -Filter 'workspace-*.json' | Sort-Object Name -Descending | Select-Object -Skip 30) | ForEach-Object { [System.IO.File]::Delete($_.FullName) } }
  }
  WriteSafe $p (Bytes $t $false); return @{}
}
function DoWebDone(){ $p = Join-Path $Prog 'from-web.json'; if(Test-Path -LiteralPath $p){ [System.IO.File]::Delete($p) }; return @{} }
function DoPut($m){
  $n = [string]$m.name; if($n -cnotmatch $PutOk){ throw "쓸 수 없는 파일이에요: $n" }
  $b = Bytes (TextOf $m) ($m.bom -eq $true); $p = Join-Path $Root $n.Replace('/', [string][System.IO.Path]::DirectorySeparatorChar)
  if(SameFile $p $b){ return @{ wrote = $false } }
  WriteSafe $p $b; return @{ wrote = $true }
}

$KeepDir = '내가 만든 파일'; $KeepOk = '\A[^\\/:*?"<>|\x00-\x1f. ][^\\/:*?"<>|\x00-\x1f]{0,90}\.(html|json)\z'
function DoKeep($m){   # 📄 설명서·백업처럼 사람이 쓸 파일 → '내가 만든 파일' 폴더 (어디 있는지 모르는 일이 없게). 같은 이름이 있고 내용이 다르면 (2)
  $n = [string]$m.name; if($n -cnotmatch $KeepOk){ throw ('쓸 수 없는 파일 이름이에요: ' + $n.Substring(0, [Math]::Min(60, $n.Length))) }
  $b = Bytes (TextOf $m) $false; $x = [System.IO.Path]::GetExtension($n); $a = $n.Substring(0, $n.Length - $x.Length); $d = Join-Path $Root $KeepDir
  for($k = 1; $k -lt 100; $k++){
    $f = $a + $(if($k -gt 1){ " ($k)" } else { '' }) + $x; $p = Join-Path $d $f
    if(-not (Test-Path -LiteralPath $p)){ WriteSafe $p $b; return @{ name = $f; dir = $KeepDir } }
    if(SameFile $p $b){ return @{ name = $f; dir = $KeepDir } }
  }
  throw ('같은 이름의 파일이 너무 많아요. ' + $KeepDir + ' 폴더를 정리해 주세요.')
}

# ---------- 실행 ----------
function StartPs([string]$file, [string]$extra, [string]$style){   # 'Form' = 자기 창이 따로 있는 도구(녹화 창 등): 검은 창을 아예 안 만듦 (Alt+Tab 에 빈 파란 창이 끼어 쓰던 창을 덮던 것)
  if($style -eq 'Form'){ $i = New-Object System.Diagnostics.ProcessStartInfo $psExe, ('-NoProfile -ExecutionPolicy Bypass -STA -File "' + $file + '"' + $extra); $i.UseShellExecute = $false; $i.CreateNoWindow = $true; $i.WorkingDirectory = (Split-Path -Parent $file); return [System.Diagnostics.Process]::Start($i) }
  return (Start-Process -FilePath $psExe -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -STA -File "' + $file + '"' + $extra) -WorkingDirectory (Split-Path -Parent $file) -WindowStyle $style -PassThru -ErrorAction Stop)
}
function LogPath([string]$dir){ return (Join-Path (Join-Path $dir '실행기록') ((Get-Date).ToString('yyyy-MM-dd') + '.log')) }
function LogSize([string]$p){ if(Test-Path -LiteralPath $p){ return (New-Object System.IO.FileInfo $p).Length }; return 0 }
function ReadNew($st){   # 실행기록에 새로 붙은 줄 (끝까지 쓰인 줄만)
  if(-not (Test-Path -LiteralPath $st.log)){ return '' }
  $fs = New-Object System.IO.FileStream $st.log, ([System.IO.FileMode]::Open), ([System.IO.FileAccess]::Read), ([System.IO.FileShare]'ReadWrite, Delete')
  try {
    if($fs.Length -le $st.pos){ return '' }
    $n = [int][Math]::Min(1000000, $fs.Length - $st.pos); $buf = New-Object byte[] $n; [void]$fs.Seek($st.pos, [System.IO.SeekOrigin]::Begin); $n = $fs.Read($buf, 0, $n)
  } finally { $fs.Dispose() }
  $e = [Array]::LastIndexOf($buf, [byte]10, $n - 1); if($e -lt 0){ return '' }
  $st.pos += $e + 1; return $Enc.GetString($buf, 0, $e + 1).TrimStart([char]0xFEFF)
}
$RunArg = @{ run = ''; part = ''; look = ' -Dry'; dry = ' -Dry'; step = ' -Step'; capture = ' -Capture'; editvars = ' -EditVars' }
function RunEnv($m){   # 매크로에 넘길 것을 환경에 (부른 쪽이 켠 뒤 지움) → 넘긴 암호
  $c = $null; if($m.ai -eq $true){ $c = AiLoad }   # AI 판단 단계가 있는 매크로에만, 이 실행에만 키를 넘김
  if($c -and (AiKey $c)){ $env:MACRO_AI = (@{ kind = [string]$c.kind; url = (AiUrl $c '/v1/messages'); model = [string]$c.model; key = [string](AiKey $c) } | ConvertTo-Json -Compress) }   # 🔌 연결 그대로(회사 AI 도), 키는 잠근 채로. 매크로는 읽자마자 환경에서 지움
  $give = SecGive ([string]$m.room) @($m.sec); if($give -ne ''){ $env:MACRO_SECRET = $give }   # 🔒 이 실행이 쓰는 암호만, 잠근 채로. 매크로는 읽자마자 환경에서 지움
  return $give
}
function SecUsed($m, $give){ if($give -ne '' -and $script:hours -eq 0){ foreach($n in @($m.sec)){ [void]$script:sec.Remove([string]$m.room + "`t" + [string]$n) } } }   # 기억 안 함: 한 번 넘겼으면 잊음
function AutoOff(){ if($script:wrun -and -not $script:wrun.proc.HasExited){ throw '🚦 저절로 시작한 매크로가 돌고 있어요. 끝난 뒤에 다시 하세요 (F9 = 끝내기).' } }   # 두 매크로가 마우스를 같이 움직이지 않게
function DoRun($m){
  if($script:run){ throw '지금 돌고 있는 매크로가 있어요. 끝난 뒤에 다시 하세요.' }
  if($script:rec){ throw '녹화를 먼저 끝내세요.' }; AutoOff
  $dir = LoopDir ([string]$m.folder); $mode = [string]$m.mode; if(-not $RunArg.ContainsKey($mode)){ throw "모르는 실행 방법이에요: $mode" }
  $part = ($mode -eq 'part' -or $mode -eq 'look'); $py = ([string]$m.lang -eq 'py' -and -not $part); $file = Join-Path $dir $(if($py){ 'RUN.bat' } elseif($part){ 'part.ps1' } else { 'macro.ps1' })   # part = 이 동작만·여기부터, look = 누르지 않고 자리만 (예약 실행이 쓰는 macro.ps1 은 안 건드림)
  if(-not (Test-Path -LiteralPath $file)){ throw "실행 파일이 없어요: $file" }
  $log = LogPath $dir; $st = @{ dir = $dir; log = $log; pos = (LogSize $log); mode = $mode; t0 = (Get-Date) }
  try {
    $give = RunEnv $m
    if($py){ $env:MACRO_STUDIO = '1'; $a = $RunArg[$mode].Trim().ToLower().Replace('-', '--'); $st.proc = Start-Process -FilePath $env:ComSpec -ArgumentList ('/c ""' + $file + '" ' + $a + '"') -WorkingDirectory $dir -PassThru -ErrorAction Stop }
    else { $st.proc = StartPs $file $RunArg[$mode] $(if($mode -eq 'capture' -or $mode -eq 'editvars'){ 'Minimized' } else { 'Normal' }) }
    try { [void]$st.proc.Handle } catch {}   # 이렇게 잡아 둬야 끝난 뒤 종료 코드를 읽을 수 있음
  } finally { $env:MACRO_AI = $null; $env:MACRO_STUDIO = $null; $env:MACRO_SECRET = $null }   # MACRO_STUDIO = 파이썬 매크로가 끝나면 엔터를 기다리지 않고 닫힘
  SecUsed $m $give
  $script:run = $st; & $script:Hide; return @{}
}
function DoRunStop(){   # 검은 창만 끄면 그 안의 파이썬이 계속 돌므로 같이 끔. 매크로가 연 프로그램(엑셀·브라우저)은 그대로 둠
  if($script:run){
    $p = $script:run.proc; $in = @(); $todo = @($p.Id)
    try { $py = @(Get-CimInstance Win32_Process -ErrorAction Stop | Where-Object { $_.Name -match '^(py|pyw|python[0-9.]*w?)\.exe$' }); while($todo.Count){ $todo = @($py | Where-Object { $todo -contains $_.ParentProcessId -and $in -notcontains $_.ProcessId } | ForEach-Object { [int]$_.ProcessId }); $in += $todo } } catch {}
    try { $p.Kill() } catch {}
    foreach($i in $in){ try { Stop-Process -Id $i -Force -ErrorAction Stop } catch {} }
  }
  return @{}
}
function DoLogRead($m){   # 실행 기록 하나 (끝 1MB). name 이 목록에 없거나 비었으면 가장 최근 것. names = 고를 수 있는 날짜들
  $d = Join-Path (LoopDir ([string]$m.folder)) '실행기록'; if(-not (Test-Path -LiteralPath $d)){ return @{ text = ''; names = @() } }
  $a = @(Get-ChildItem -LiteralPath $d -Filter '*.log' | Sort-Object Name -Descending | Select-Object -First 60); if($a.Count -eq 0){ return @{ text = ''; names = @() } }
  $f = @($a | Where-Object { $_.Name -ceq [string]$m.name })[0]; if(-not $f){ $f = $a[0] }
  $st = @{ log = $f.FullName; pos = [Math]::Max(0, $f.Length - 1000000) }; return @{ text = (ReadNew $st); name = $f.Name; names = @($a | ForEach-Object { $_.Name }) }
}

# ---------- 녹화·가리키기 ----------
function DoRec([bool]$point, $m){   # m.pics = 📷 누른 곳의 작은 그림을 그 작업방 폴더\녹화그림 에 (이 PC 에만)
  if($script:rec){ throw '이미 녹화 창이 열려 있어요.' }
  if($script:run){ throw '매크로가 돌고 있어요. 끝난 뒤에 다시 하세요.' }
  AutoOff
  $f = Join-Path (Join-Path $Root 'tools') 'record.ps1'; if(-not (Test-Path -LiteralPath $f)){ throw "녹화 도구가 없어요: $f" }
  $folder = ''; $pics = ''; if($m){ $folder = [string]$m.folder }; if($folder -ne '' -and -not $point -and $m.pics -eq $true){ $pics = Join-Path (LoopDir $folder) '녹화그림' }
  $d = Join-Path $Data 'live'; NeedDir $d; $live = Join-Path $d ([guid]::NewGuid().ToString('N') + '.json')
  $p = StartPs $f (' -Live "' + $live + '"' + $(if($point){ ' -Point' } else { '' }) + $(if($pics -ne ''){ ' -Pics "' + $pics + '"' } else { '' })) 'Form'; try { [void]$p.Handle } catch {}
  $script:rec = @{ proc = $p; live = $live; seen = ''; wait = 0; ev = $(if($point){ 'pick' } else { 'rec' }); folder = $folder }   # 녹화는 준비가 끝나면 창을 내림 (Poll): 먼저 내리면 느린 PC 에서 녹화 창이 뜨기 전에 한 일이 통째로 빠짐
  if($point){ & $script:Hide }; return @{}
}

function DoPic($m){   # 📷 녹화할 때 누른 곳의 그림 하나
  $n = [string]$m.name; if($n -cnotmatch '\A[0-9a-f]{10}\z'){ throw "그림 이름이 이상해요: $n" }
  $f = Join-Path (Join-Path (LoopDir ([string]$m.folder)) '녹화그림') ($n + '.png')
  if(-not (Test-Path -LiteralPath $f -PathType Leaf) -or (New-Object System.IO.FileInfo $f).Length -gt 3000000){ return @{ img = '' } }
  return @{ img = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($f)) }
}

# ---------- 바탕화면 아이콘 · 단축키 (K7): 그 작업방의 RUN.bat 을 켜는 바로 가기(.lnk) ----------
function LinkType(){
  if('StudioLink' -as [type]){ return }
  Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices; using System.Runtime.InteropServices.ComTypes;
public static class StudioLink {
  [ComImport, Guid("00021401-0000-0000-C000-000000000046")] class Shell { }
  [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")] interface ILink {
    void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int n, IntPtr find, uint flags);
    void GetIDList(out IntPtr p); void SetIDList(IntPtr p);
    void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int n); void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string s);
    void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int n); void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string s);
    void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int n); void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string s);
    void GetHotkey(out ushort k); void SetHotkey(ushort k);
    void GetShowCmd(out int n); void SetShowCmd(int n);
    void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int n, out int i); void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string s, int i);
    void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string s, uint r); void Resolve(IntPtr h, uint flags); void SetPath([MarshalAs(UnmanagedType.LPWStr)] string s);
  }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern void SHChangeNotify(int what, uint flags, string path, IntPtr b);
  public static void Tell(string file, bool made) { SHChangeNotify(made ? 2 : 4, 0x1005, file, IntPtr.Zero); }   // 바탕화면이 바로 알게 (단축키도 이때 외움)
  public static string Read(string file, out int key) {
    object o = new Shell(); try { ((IPersistFile)o).Load(file, 0); StringBuilder s = new StringBuilder(1024); ushort k; ((ILink)o).GetPath(s, s.Capacity, IntPtr.Zero, 4); ((ILink)o).GetHotkey(out k); key = k; return s.ToString(); }
    finally { Marshal.FinalReleaseComObject(o); }
  }
  public static void Write(string file, string target, string args, string dir, string icon, string say, int key) {
    object o = new Shell(); try { ILink l = (ILink)o; l.SetPath(target); l.SetArguments(args); l.SetWorkingDirectory(dir); l.SetDescription(say); if (icon.Length > 0) l.SetIconLocation(icon, 0); l.SetShowCmd(7); l.SetHotkey((ushort)key); ((IPersistFile)o).Save(file, true); }
    finally { Marshal.FinalReleaseComObject(o); }
  }
}
"@
}   # SetShowCmd 7 = 작업 표시줄에만(앞으로 안 나옴): 쓰던 창이 그대로 앞에 있어야 누르고 칠 곳이 안 바뀜
function DeskDir(){ return [Environment]::GetFolderPath('DesktopDirectory') }
function LinkRead([string]$f){ LinkType; $k = 0; $t = [StudioLink]::Read($f, [ref]$k); return @{ target = $t; key = $k } }
function LinkWrite([string]$f, [string]$target, [string]$say, [int]$key){ LinkType; [StudioLink]::Write($f, $target, '--icon', (Split-Path -Parent $target), (IconFile), $say, $key); [StudioLink]::Tell($f, $true) }
function LinkGone([string]$f){ [System.IO.File]::Delete($f); LinkType; [StudioLink]::Tell($f, $false) }
function IconFile(){   # 보라색 네모에 ▶ (한 번 그려 두고 같이 씀). 못 그리면 기본 그림
  $f = Join-Path $Prog 'macro.ico'; if(Test-Path -LiteralPath $f){ return $f }
  try {
    Add-Type -AssemblyName System.Drawing; $sizes = 32, 48, 256; $png = New-Object System.Collections.ArrayList
    foreach($n in $sizes){
      $b = New-Object System.Drawing.Bitmap $n, $n; $g = [System.Drawing.Graphics]::FromImage($b); $g.SmoothingMode = 'AntiAlias'; $r = [int]($n * 0.44); $e = $n - $r - 1
      $p = New-Object System.Drawing.Drawing2D.GraphicsPath; $p.AddArc(0, 0, $r, $r, 180, 90); $p.AddArc($e, 0, $r, $r, 270, 90); $p.AddArc($e, $e, $r, $r, 0, 90); $p.AddArc(0, $e, $r, $r, 90, 90); $p.CloseFigure()
      $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(103, 58, 183))), $p)
      $g.FillPolygon([System.Drawing.Brushes]::White, [System.Drawing.PointF[]]@((New-Object System.Drawing.PointF ($n * 0.37), ($n * 0.26)), (New-Object System.Drawing.PointF ($n * 0.37), ($n * 0.74)), (New-Object System.Drawing.PointF ($n * 0.76), ($n * 0.5))))
      $s = New-Object System.IO.MemoryStream; $b.Save($s, [System.Drawing.Imaging.ImageFormat]::Png); [void]$png.Add($s.ToArray()); $g.Dispose(); $b.Dispose()
    }
    $o = New-Object System.IO.MemoryStream; $w = New-Object System.IO.BinaryWriter $o; $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count); $at = 6 + 16 * $sizes.Count
    for($i = 0; $i -lt $sizes.Count; $i++){ $z = [byte]($sizes[$i] % 256); $w.Write($z); $w.Write($z); $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$png[$i].Length); $w.Write([uint32]$at); $at += $png[$i].Length }
    foreach($x in $png){ $w.Write([byte[]]$x) }; $w.Flush(); [System.IO.File]::WriteAllBytes($f, $o.ToArray()); return $f
  } catch { return '' }
}
function IconAll(){   # 바탕화면의 바로 가기 → 우리 작업방 것(list)과 남이 쓰는 Ctrl+Alt+숫자(busy)
  $list = New-Object System.Collections.ArrayList; $busy = New-Object System.Collections.ArrayList; $d = DeskDir
  if($d -ne '' -and (Test-Path -LiteralPath $d)){ foreach($f in [System.IO.Directory]::GetFiles($d, '*.lnk')){
    try { $x = LinkRead $f } catch { continue }
    $key = $(if(($x.key -shr 8) -eq 6 -and ($x.key -band 255) -ge 48 -and ($x.key -band 255) -le 57){ [string][char]($x.key -band 255) } else { '' }); $dir = Split-Path -Parent ([string]$x.target)
    if([string]$x.target -ne '' -and (Split-Path -Leaf $x.target) -eq 'RUN.bat' -and (Split-Path -Parent $dir) -eq $Root -and (Split-Path -Leaf $dir) -match '\Amacro-[0-9]{1,6}\z'){ [void]$list.Add(@{ folder = (Split-Path -Leaf $dir).ToLowerInvariant(); name = [System.IO.Path]::GetFileNameWithoutExtension($f); key = $key; file = $f }) }
    elseif($key -ne ''){ [void]$busy.Add($key) }
  } }
  return @{ list = $list.ToArray(); busy = $busy.ToArray() }
}
function IconOut(){ $a = IconAll; $l = @($a.list | ForEach-Object { @{ folder = $_.folder; name = $_.name; key = $_.key } }); return @{ list = [array]$l; busy = [array]$a.busy } }
function DoIcon($m){
  $what = [string]$m.what; if($what -eq 'list'){ return (IconOut) }
  $folder = [string]$m.folder; $bat = Join-Path (LoopDir $folder) 'RUN.bat'; $all = IconAll; $old = @($all.list | Where-Object { $_.folder -eq $folder })
  if($what -eq 'del'){ foreach($o in $old){ LinkGone $o.file }; return (IconOut) }
  if($what -ne 'make'){ throw "모르는 부탁이에요: icon $what" }
  if(-not (Test-Path -LiteralPath $bat -PathType Leaf)){ throw "실행 파일이 없어요: $bat" }
  $d = DeskDir; if($d -eq '' -or -not (Test-Path -LiteralPath $d)){ throw '바탕화면 폴더를 못 찾았어요.' }
  $key = [string]$m.key; if($key -cnotmatch '\A[0-9]?\z'){ throw "단축키는 숫자 하나예요: $key" }
  if($key -ne '' -and ($all.busy -contains $key -or @($all.list | Where-Object { $_.key -eq $key -and $_.folder -ne $folder }).Count -gt 0)){ throw "Ctrl+Alt+$key 는 다른 아이콘이 쓰고 있어요." }
  $n = [regex]::Replace([string]$m.name, '[\\/:*?"<>|\x00-\x1f\x7f]', ' ').Trim([char[]]' .'); if($n.Length -gt 60){ $n = $n.Substring(0, 60).TrimEnd([char[]]@([char]32, [char]46, [char]0xD83C, [char]0xD83D, [char]0xD83E)) }
  if($n -eq '' -or $n -match '\A(con|prn|aux|nul|com[0-9]|lpt[0-9])\z'){ $n = ('매크로 ' + $n).Trim() }
  $mine = @($old | ForEach-Object { $_.file }); $f = Join-Path $d ($n + '.lnk'); for($i = 2; (Test-Path -LiteralPath $f) -and $mine -notcontains $f; $i++){ $f = Join-Path $d ($n + " ($i).lnk") }   # 남의 바로 가기는 안 덮어씀
  foreach($o in $mine){ LinkGone $o }
  LinkWrite $f $bat '매크로 설계소에서 만든 매크로 — 두 번 누르면 바로 실행' $(if($key -ne ''){ 0x600 -bor [int][char]$key } else { 0 })
  return (IconOut)
}

# ---------- ⏰ 정해진 시각에 저절로 실행 (L1): 윈도우 작업 스케줄러의 \MacroStudio\<폴더> — 내 계정, 로그인해 있을 때, 보이는 창으로 (START 메뉴의 [매일 자동 실행]과 같은 자리) ----------
function TaskDir([bool]$make){ $s = New-Object -ComObject Schedule.Service; $s.Connect(); try { return $s.GetFolder('\MacroStudio') } catch { if($make){ return $s.GetFolder('\').CreateFolder('MacroStudio', $null) } }; return $null }
function TaskAll(){   # 등록된 것 모두 (args = 무엇을 여나: 다른 곳에 둔 매크로 설계소의 것인지 알아봄)
  $o = New-Object System.Collections.ArrayList; $d = TaskDir $false; if($null -eq $d){ return ,$o.ToArray() }
  foreach($t in $d.GetTasks(1)){
    $times = New-Object System.Collections.ArrayList; $days = 0
    foreach($g in $t.Definition.Triggers){ if([string]$g.StartBoundary -match 'T(\d\d:\d\d)'){ [void]$times.Add($Matches[1]) }; if($g.Type -eq 2){ $days = 127 } elseif($g.Type -eq 3){ $days = $days -bor [int]$g.DaysOfWeek } }
    $next = ''; if($t.Enabled -and ([datetime]$t.NextRunTime).Year -gt 2000){ $next = ([datetime]$t.NextRunTime).ToString('yyyy-MM-ddTHH:mm') }
    [void]$o.Add(@{ folder = [string]$t.Name; times = $times.ToArray(); days = $days; next = $next; args = $(if($t.Definition.Actions.Count -gt 0){ [string]$t.Definition.Actions.Item(1).Arguments } else { '' }) })
  }
  return ,$o.ToArray()
}
function TaskPut([string]$folder, [string]$say, [string]$args1, [string]$dir, [string[]]$times, [int]$days){
  $s = New-Object -ComObject Schedule.Service; $s.Connect(); $d = $s.NewTask(0); $d.RegistrationInfo.Description = $say; $d.Principal.LogonType = 3
  $e = $d.Settings; $e.DisallowStartIfOnBatteries = $false; $e.StopIfGoingOnBatteries = $false; $e.MultipleInstances = 0; $e.ExecutionTimeLimit = 'PT23H'; $e.StartWhenAvailable = $false   # 꺼져 있던 시각은 건너뜀 (늦게 갑자기 돌지 않게)
  foreach($t in $times){ $g = $d.Triggers.Create(3); $g.StartBoundary = (Get-Date).ToString('yyyy-MM-dd') + 'T' + $t + ':00'; $g.DaysOfWeek = $days; $g.WeeksInterval = 1 }
  $a = $d.Actions.Create(0); $a.Path = $env:ComSpec; $a.Arguments = $args1; $a.WorkingDirectory = $dir
  [void](TaskDir $true).RegisterTaskDefinition($folder, $d, 6, $null, $null, 3)
}
function TaskGone([string]$folder){ $d = TaskDir $false; if($d){ $d.DeleteTask($folder, 0) } }
function WhenArgs([string]$folder){ return '/c ""' + (Join-Path (LoopDir $folder) 'RUN.bat') + '" --auto"' }
function WhenOut(){   # other = 같은 번호로 등록돼 있지만 다른 곳에 둔 매크로 설계소의 것
  $l = New-Object System.Collections.ArrayList; $all = TaskAll
  foreach($t in $all){ if([string]$t.folder -cnotmatch '\Amacro-[0-9]{1,6}\z'){ continue }; $mine = ([string]$t.args).ToLowerInvariant().Contains((Join-Path (Join-Path $Root ([string]$t.folder)) 'RUN.bat').ToLowerInvariant()); [void]$l.Add(@{ folder = $t.folder; times = [array]$t.times; days = [int]$t.days; next = [string]$t.next; other = (-not $mine) }) }
  return @{ list = $l.ToArray() }
}
function DoWhen($m){
  $what = [string]$m.what; $no = '윈도우 작업 스케줄러에 등록하지 못했어요 (회사 PC 정책으로 막혔을 수 있어요): '
  if($what -eq 'list'){ return (WhenOut) }
  $folder = [string]$m.folder; $dir = LoopDir $folder; $bat = Join-Path $dir 'RUN.bat'
  if($what -eq 'del'){ if(@((WhenOut).list | Where-Object { $_.folder -eq $folder -and -not $_.other }).Count){ try { TaskGone $folder } catch { throw ('끄지 못했어요: ' + $_.Exception.Message) } }; return (WhenOut) }
  if($what -ne 'set'){ throw "모르는 부탁이에요: when $what" }
  if(-not (Test-Path -LiteralPath $bat -PathType Leaf)){ throw "실행 파일이 없어요: $bat" }
  $times = @($m.times | ForEach-Object { [string]$_ } | Sort-Object -Unique); $days = 0; try { $days = [int]$m.days } catch {}
  if($times.Count -lt 1 -or $times.Count -gt 6 -or @($times | Where-Object { $_ -cnotmatch '\A([01][0-9]|2[0-3]):[0-5][0-9]\z' }).Count -gt 0){ throw '시각을 08:50 처럼 1~6개 정하세요.' }
  if($days -lt 1 -or $days -gt 127){ throw '요일을 하나 이상 고르세요.' }
  $n = ([regex]::Replace([string]$m.name, '[\x00-\x1f\x7f]', ' ')).Trim(); if($n.Length -gt 80){ $n = $n.Substring(0, 80) }
  try { TaskPut $folder ('매크로 설계소: ' + $n) (WhenArgs $folder) $dir $times $days } catch { throw ($no + $_.Exception.Message) }
  return (WhenOut)
}
# 작업방마다 마지막 실행 기록의 끝부분 (L2). 화면이 읽어 ✔·⚠ 로 보여 줌
function DoRuns($m){
  $l = New-Object System.Collections.ArrayList
  foreach($x in @($m.folders | Select-Object -First 200)){
    try { $d = Join-Path (LoopDir ([string]$x)) '실행기록'; if(-not (Test-Path -LiteralPath $d)){ continue }; $f = @(Get-ChildItem -LiteralPath $d -Filter '*.log' | Sort-Object Name -Descending)[0]; if(-not $f){ continue }
      $st = @{ log = $f.FullName; pos = [Math]::Max(0, $f.Length - 60000) }; [void]$l.Add(@{ folder = [string]$x; name = $f.Name; size = $f.Length; at = [int64][Math]::Floor(($f.LastWriteTimeUtc - [datetime]'1970-01-01').TotalSeconds); text = $(if([string]$m.have -ne '' -and ([string]$m.have).Contains('|' + [string]$x + ':' + $f.Name + ':' + $f.Length + '|')){ $null } else { ReadNew $st }) }) } catch {}
  }
  return @{ list = $l.ToArray() }
}

# ---------- 도구·폴더 ----------
function DoTool($m){
  $n = [string]$m.name; if($n -cnotmatch '\A(menu|images|find-xy|pick-region|ocr-test|pc-check)\z'){ throw "모르는 도구예요: $n" }
  $f = Join-Path (Join-Path $Root 'tools') ($n + '.ps1'); if(-not (Test-Path -LiteralPath $f)){ throw "도구 파일이 없어요: $f" }
  [void](StartPs $f '' $(if($n -eq 'pc-check'){ 'Normal' } elseif($n -eq 'menu'){ 'Minimized' } else { 'Form' })); return @{}
}
function OpenUrl([string]$u){ Start-Process $u }
function Site(){ $u = ([string](ReadText (Join-Path $Prog 'site.txt'))).Trim(); if($u -match '\Ahttps://[A-Za-z0-9.\-]+(:\d+)?/[A-Za-z0-9._~/\-]*\z'){ return $u }; return '' }   # 이 프로그램을 받은 곳
function LinkOut([string]$u){   # 새 창으로 열리는 링크: 이 창은 그대로 두고 평소 쓰는 브라우저로 (안내서·연습장은 프로그램 폴더의 파일로)
  if($u -cmatch '\Ahttps://macro-studio\.example/(guide|first|practice)\.html(\z|[?#])'){ OpenUrl (Join-Path (Join-Path $Prog 'app') ($Matches[1] + '.html')) }
  elseif($u -match '\Ahttps?://' -and -not $u.StartsWith($AppUrl)){ OpenUrl $u }
}
function DoOpen($m){
  if([string]$m.what -eq 'site'){   # 🔄 새 판 확인: 받은 곳(zip 에 적힌 주소)을 평소 쓰는 브라우저로 — 화면이 주소를 정하지 못함
    $u = Site; $v = [string]$m.ver; if($u -eq '' -or $v -notmatch '\A[0-9.\-]{1,20}\z'){ throw '받은 곳의 주소를 몰라요. 프로그램을 받았던 웹 페이지를 직접 여세요.' }
    $own = ([string](ReadText (Join-Path $Prog 'python\pack.txt'))).Trim(); OpenUrl ($u + '?have=' + $v + $(if($own -match '\A[0-9.\-]{1,20}\z'){ '&py=' + $own } else { '' })); return @{}   # 같이 든 파이썬 묶음의 번호 (V2)
  }
  $p = $Root; if([string]$m.folder -ne ''){ $p = LoopDir ([string]$m.folder); if([string]$m.what -eq 'log'){ $p = Join-Path $p '실행기록' } } elseif([string]$m.what -eq 'keep'){ $p = Join-Path $p $KeepDir }
  if(-not (Test-Path -LiteralPath $p)){ throw '아직 폴더가 없어요. 한 번 실행하면 생겨요.' }
  Start-Process -FilePath 'explorer.exe' -ArgumentList ('"' + $p + '"') -ErrorAction Stop; return @{}
}

# ---------- 🔒 암호 기억 (M1): 이 프로그램의 메모리에만, 이 윈도우 계정으로 잠근 채. 끄면 사라지고, 파일·기록에는 안 적음. 화면에 값을 다시 돌려주지 않음 ----------
function LockText([string]$t){ $ss = New-Object System.Security.SecureString; foreach($c in $t.ToCharArray()){ $ss.AppendChar($c) }; return (ConvertFrom-SecureString $ss) }   # 명령에 글자째 넘기면 회사 PC 의 PowerShell 기록에 남을 수 있어 한 글자씩
function OpenText([string]$t){
  $p = [IntPtr]::Zero
  try { $p = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR((ConvertTo-SecureString $t)); return [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) }
  catch { throw '이 PC 의 윈도우 계정으로 잠근 것을 풀지 못했어요. 다시 넣어 주세요.' }
  finally { if($p -ne [IntPtr]::Zero){ [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) } }
}
function SecLeft([string]$k){   # 남은 초. -1 = 프로그램을 끌 때까지
  if($script:hours -lt 0 -or ($script:hours -eq 0 -and $k -ceq "`tapi")){ return -1 }
  $gone = ([DateTime]::UtcNow - $script:sec[$k].at).TotalSeconds; if($gone -lt -60){ return 0 }   # 시계를 되돌렸으면 잊음
  $max = $script:hours * 3600; if($max -eq 0){ $max = 600 }   # 매번 묻기(0)는 넣고 바로 실행할 동안만
  return [int][Math]::Max(0, [Math]::Floor($max - $gone))
}
function SecTidy(){ $n = 0; foreach($k in @($script:sec.Keys)){ if((SecLeft $k) -eq 0){ [void]$script:sec.Remove($k); $n++ } }; return ($n -gt 0) }   # 시간이 지난 것을 잊음 → 잊은 것이 있나
function SecSay(){
  $a = New-Object System.Collections.ArrayList
  foreach($k in @($script:sec.Keys)){ $i = $k.IndexOf("`t"); if($i -gt 0){ [void]$a.Add(@{ room = $k.Substring(0, $i); name = $k.Substring($i + 1); left = (SecLeft $k) }) } }
  return @{ list = $a.ToArray(); ai = (AiInfo) }
}
function SecGive([string]$room, $names){   # 이번 실행에 넘길 것: "이름=값" 줄들을 통째로 잠근 글
  $null = SecTidy; if($room -eq ''){ return '' }
  $a = @(); foreach($n in $names){ $k = $room + "`t" + [string]$n; if($n -is [string] -and $script:sec.ContainsKey($k)){ $a += ($n + '=' + (OpenText $script:sec[$k].v)) } }
  if($a.Count -eq 0){ return '' }; return (LockText ($a -join "`n"))
}
function DoSec($m){
  $what = [string]$m.what; $room = [string]$m.room; $name = [string]$m.name
  if($null -ne $m.hours -and @(-1, 0, 1, 4, 8, 12, 24) -contains $m.hours){ $script:hours = [int]$m.hours }
  if(($what -ceq 'set' -or $what -ceq 'use') -and $room -notmatch '\A[^\t\r\n]{1,100}\z'){ throw '작업방을 찾지 못했어요' }
  if($what -ceq 'set'){
    $new = @(); foreach($ln in (TextOf $m).Split([char]10)){
      $i = $ln.IndexOf('='); if($i -lt 1 -or $i -gt 40 -or $ln.Length - $i -lt 2 -or $ln.Length - $i -gt 1001 -or $ln -match '[\x00-\x1f]'){ throw '암호가 비었거나 넣을 수 없는 글자가 있어요' }   # 값은 오류 글에 안 적음
      $new += ,@($ln.Substring(0, $i), $ln.Substring($i + 1))
    }
    foreach($x in $new){ $script:sec[$room + "`t" + $x[0]] = @{ v = (LockText $x[1]); at = [DateTime]::UtcNow } }
  } elseif($what -ceq 'use'){   # 다른 작업방에 넣어 둔 같은 이름의 것을 이 작업방에도 (넣은 때는 그대로)
    $null = SecTidy; $k = [string]$m.from + "`t" + $name; if([string]$m.from -eq '' -or -not $script:sec.ContainsKey($k)){ throw '그 암호는 이미 잊었어요. 새로 넣어 주세요.' }
    $script:sec[$room + "`t" + $name] = $script:sec[$k]
  } elseif($what -ceq 'clear'){   # 이름·작업방을 안 적으면 모두 (기억만 해 둔 API 키까지)
    foreach($k in @($script:sec.Keys)){ if($room -eq '' -or $k -ceq ($room + "`t" + $name) -or ($name -eq '' -and $k.StartsWith($room + "`t", [StringComparison]::Ordinal))){ [void]$script:sec.Remove($k) } }
  } elseif($what -cne 'list'){ throw "모르는 부탁이에요: $what" }
  $null = SecTidy; return (SecSay)
}

# ---------- AI (키는 윈도우 계정으로 잠가 이 PC 에만. 주소와 한 벌이라 주소를 바꾸면 키를 다시 넣어야 함) ----------
function AiFile(){ return (Join-Path $Data 'ai.json') }
function AiLoad(){ try { $t = ReadText (AiFile); if(-not $t){ return $null }; return ($t | ConvertFrom-Json) } catch { return $null } }   # 깨졌거나 잠깐 못 읽음 → 없는 셈
function AiKey($c){ if([string]$c.keep -cne 'mem'){ return [string]$c.key }; $null = SecTidy; if($script:sec.ContainsKey("`tapi")){ return [string]$script:sec["`tapi"].v }; return '' }   # 잠긴 키. keep=mem 이면 파일이 아니라 이 프로그램의 메모리에
function AiInfo(){   # has = 키까지 있음, set = 주소·모델은 정해 둠(키는 잊었을 수 있음)
  $c = AiLoad; if(-not $c){ return @{ has = $false } }
  $k = AiKey $c; $mem = ([string]$c.keep -ceq 'mem'); $left = -1; if($mem -and $k -ne ''){ $left = SecLeft "`tapi" }
  return @{ has = ($k -ne ''); set = $true; kind = [string]$c.kind; base = [string]$c.base; model = [string]$c.model; keep = $(if($mem){ 'mem' } else { 'disk' }); left = $left }
}
function AiBase([string]$t){
  $u = $null; $t = $t.Trim().TrimEnd('/')
  if(-not [Uri]::TryCreate($t, [UriKind]::Absolute, [ref]$u)){ throw 'AI 주소가 올바르지 않아요. https:// 로 시작하는 주소를 넣으세요.' }
  if($u.Scheme -ne 'https' -and -not ($u.Scheme -eq 'http' -and $u.IsLoopback)){ throw 'AI 주소는 https:// 여야 해요 (http 는 키가 그대로 보여요).' }
  if($u.UserInfo -ne '' -or $u.Fragment -ne ''){ throw 'AI 주소에 아이디·# 는 넣을 수 없어요.' }
  return $t
}
function DoAiSet($m){
  $kind = [string]$m.kind; if($kind -cne 'anthropic' -and $kind -cne 'openai'){ throw "모르는 AI 방식이에요: $kind" }
  $base = AiBase ([string]$m.base); $key = ([string]$m.k).Trim(); $old = AiLoad
  $keep = [string]$m.keep; if($keep -eq '' -and $old){ $keep = [string]$old.keep }; if($keep -eq ''){ $keep = 'disk' }; if($keep -cne 'mem' -and $keep -cne 'disk'){ throw "모르는 기억 방법이에요: $keep" }
  $at = [DateTime]::UtcNow; if($key -eq '' -and $script:sec.ContainsKey("`tapi")){ $at = $script:sec["`tapi"].at }   # 키를 그대로 두고 모델만 바꾸면 넣은 때도 그대로
  if($key -eq ''){ if($old -and $old.kind -ceq $kind -and $old.base -ceq $base -and (AiKey $old) -ne ''){ $sec = AiKey $old } else { throw 'API 키를 넣어 주세요. (주소를 바꾸면 키도 다시 넣어야 해요)' } }
  else { if($key -notmatch '\A[\x21-\x7e]{1,4000}\z'){ throw 'API 키에 한글이나 빈칸이 섞여 있어요.' }; $sec = LockText $key }
  [void]$script:sec.Remove("`tapi"); if($keep -ceq 'mem'){ $script:sec["`tapi"] = @{ v = $sec; at = $at } }
  WriteSafe (AiFile) (Bytes (J @{ kind = $kind; base = $base; model = ([string]$m.model).Trim(); keep = $keep; key = $(if($keep -ceq 'mem'){ '' } else { $sec }) }) $false)
  return @{ ai = (AiInfo) }
}
function DoAiClear(){ $f = AiFile; if(Test-Path -LiteralPath $f){ [System.IO.File]::Delete($f) }; [void]$script:sec.Remove("`tapi"); return @{ ai = (AiInfo) } }
function AiUrl($c, [string]$path){
  if($c.kind -ceq 'openai'){ $b = [string]$c.base; if($path -ceq 'models'){ return ($b -replace '\A([^?]*?)(/chat/completions)?/?(\?.*)?\z', '$1/models$3') }; if($b -match '/chat/completions(\?.*)?\z'){ return $b }; return ($b + '/chat/completions') }
  if($path -cnotmatch '\A/v1/(messages|models)(\?[A-Za-z0-9_=&.-]{0,200})?\z'){ throw "쓸 수 없는 AI 요청이에요: $path" }
  return (([string]$c.base) -replace '/v1\z', '') + $path
}
function Http(){
  if($script:http){ return $script:http }
  Add-Type -AssemblyName System.Net.Http
  try { [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12 } catch {}
  $h = New-Object System.Net.Http.HttpClientHandler; $h.AllowAutoRedirect = $false   # 다른 주소로 넘기면 키가 따라가므로 안 따라감
  try { $px = [System.Net.WebRequest]::GetSystemWebProxy(); $px.Credentials = [System.Net.CredentialCache]::DefaultCredentials; $h.Proxy = $px; $h.UseProxy = $true } catch {}   # 회사 프록시(윈도우 설정 그대로)
  $c = New-Object System.Net.Http.HttpClient $h; $c.Timeout = [TimeSpan]::FromMinutes(10); $c.MaxResponseContentBufferSize = 20000000
  $script:http = $c; return $c
}
function DoAiCall($m, [int]$id){   # 보내기만 하고, 답은 Poll 이 받아서 돌려줌 (창이 안 멈추게)
  $c = AiLoad; if(-not $c -or (AiKey $c) -eq ''){ throw 'API 키를 먼저 넣어 주세요. ([🔌 AI 에이전트 연결])' }
  $body = TextOf $m; $url = AiUrl $c ([string]$m.path); $cl = Http
  $q = New-Object System.Net.Http.HttpRequestMessage $(if($body -eq ''){ [System.Net.Http.HttpMethod]::Get } else { [System.Net.Http.HttpMethod]::Post }), $url
  $key = OpenText (AiKey $c)
  if($c.kind -ceq 'anthropic'){
    [void]$q.Headers.TryAddWithoutValidation('x-api-key', $key)
    foreach($n in @('version', 'beta')){ $v = [string]$m.$n; if($v -match '\A[\x21-\x7e]{1,500}\z'){ [void]$q.Headers.TryAddWithoutValidation(('anthropic-' + $n), $v) } }
  } elseif($url -match '\Ahttps://[^/]*\.azure\.com/' -or $url -match '[?&]api-version='){ [void]$q.Headers.TryAddWithoutValidation('api-key', $key) }
  else { [void]$q.Headers.TryAddWithoutValidation('Authorization', ('Bearer ' + $key)) }
  if($body -ne ''){ $q.Content = New-Object System.Net.Http.StringContent $body, $Enc, 'application/json' }
  $cts = New-Object System.Threading.CancellationTokenSource
  $script:asks[$id] = @{ task = $cl.SendAsync($q, $cts.Token); cts = $cts }
}
function DoAiAbort($m){ $k = [int]$m.which; if($script:asks.ContainsKey($k)){ $script:asks[$k].cts.Cancel() }; return @{} }
function AiReply([int]$id, $a){
  $t = $a.task
  if($t.IsCanceled){ return @{ id = $id; ok = $false; why = 'abort'; err = '취소했어요' } }
  if($t.IsFaulted){ $e = $t.Exception; while($e.InnerException){ $e = $e.InnerException }; if($a.cts.IsCancellationRequested){ return @{ id = $id; ok = $false; why = 'abort'; err = '취소했어요' } }; return @{ id = $id; ok = $false; why = 'net'; err = $e.Message } }
  $r = $t.Result; $b = $r.Content.ReadAsByteArrayAsync().Result; $ty = ''; try { $ty = [string]$r.Content.Headers.ContentType.MediaType } catch {}
  $o = @{ id = $id; ok = $true; status = [int]$r.StatusCode; type = $ty; body = $Enc.GetString($b) }; $r.Dispose(); return $o
}

# ---------- 🚦 파일이 생기거나 창이 뜨면 실행 (P4): 이 프로그램이 켜져 있는 동안만 봄. 무엇을 볼지는 화면이 켤 때·바꿀 때 통째로 보냄 (studio.py 와 같은 규칙) ----------
$script:watch = New-Object 'System.Collections.Generic.Dictionary[string,object]'; $script:wq = New-Object System.Collections.ArrayList; $script:wrun = $null; $script:wjob = $null; $script:wnext = [DateTime]::MinValue; $script:wsaid = ''; $script:every = 3.0; $script:wps = $null
$WatchLook = @'
param($jobs)
$out = @{}
foreach($j in $jobs){   # 폴더 바로 안의 맞는 파일 → 이름 = 크기:고친 때, 다 됐나, 고친 때, 아직 열어 둔 데가 있나. 폴더를 못 보면 $null
  $r = @{}
  try {
    foreach($e in (New-Object System.IO.DirectoryInfo $j.dir).EnumerateFiles()){
      $n = $e.Name; if($n -notmatch $j.rx -or $n -match '\A~\$|\.(crdownload|partial|part|tmp|download|opdownload)\z'){ continue }
      try {
        $s = [string]$e.Length + ':' + $e.LastWriteTimeUtc.Ticks; $ok = $true; $busy = $false
        if([string]$j.seen[$n] -cne $s){
          $e.Refresh(); $s = [string]$e.Length + ':' + $e.LastWriteTimeUtc.Ticks; $ok = $e.Length -gt 0
          try { (New-Object System.IO.FileStream $e.FullName, 'Open', 'Read', 'ReadWrite, Delete').Dispose() } catch { $ok = $false }
          if($ok -and [string]$j.calm[$n] -ceq $s){ try { (New-Object System.IO.FileStream $e.FullName, 'Open', 'Read', 'Read, Delete').Dispose() } catch { $busy = $true } }   # 크기가 멈춘 것만: 다른 프로그램이 아직 쓰려고 열어 두고 있나 (studio.py held 와 같음)
        }
        $r[$n] = @($s, $ok, $e.LastWriteTimeUtc.Ticks, $busy)
      } catch {}
    }
  } catch { $r = $null }
  $out[$j.folder] = $r
}
$out
'@
function Titles(){ return @() }   # 창 부분이 채움: 지금 보이는 창들의 제목
function StartAuto([string]$file){ return (Start-Process -FilePath $env:ComSpec -ArgumentList ('/c ""' + $file + '" --auto"') -WorkingDirectory (Split-Path -Parent $file) -PassThru -ErrorAction Stop) }
$script:Shown = { $false }
function Places(){   # 다운로드 폴더와 바탕화면이 진짜로 있는 곳 (원드라이브나 D: 로 옮겨 두었을 수 있음)
  $h = [Environment]::GetFolderPath('UserProfile'); $o = @{ down = (Join-Path $h 'Downloads'); desk = (Join-Path $h 'Desktop') }
  try { $r = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders' -ErrorAction Stop; foreach($k in @(@('down', '{374DE290-123F-4565-9164-39C4925E467B}'), @('desk', 'Desktop'))){ $v = [Environment]::ExpandEnvironmentVariables([string]$r.($k[1])); if($v -ne ''){ $o[$k[0]] = $v } } } catch {}
  return $o
}
function WatchSpec($x){
  if([string]$x.kind -eq 'win'){ $t = ([string]$x.title -replace '\s+', ' ').Trim(); if($t.Length -gt 120){ $t = $t.Substring(0, 120) }; if($t.Length -lt 2){ throw '창 제목에 든 글자를 두 글자 이상 적으세요.' }; return @{ kind = 'win'; title = $t; dir = ''; pat = ''; same = $false; rx = '' } }
  $d = [Environment]::ExpandEnvironmentVariables(([string]$x.dir).Trim().Trim('"')); $p = ([string]$x.pat).Trim(); if($p.Length -gt 200){ $p = $p.Substring(0, 200) }
  $root = $false; try { $root = [System.IO.Path]::IsPathRooted($d) } catch {}; if([string]$x.kind -ne 'file' -or -not $root){ throw '폴더를 C:\… 처럼 처음부터 적으세요.' }
  if($p.Replace(';', '').Trim() -eq ''){ throw '파일 이름을 *.xlsx 처럼 적으세요.' }
  $rx = '\A(?:' + ((@($p -split ';') | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' } | ForEach-Object { [regex]::Escape($_).Replace('\*', '.*').Replace('\?', '.') }) -join '|') + ')\z'
  return @{ kind = 'file'; title = ''; dir = $d; pat = $p; same = ($x.same -eq $true); rx = $rx }
}
function WatchSay(){ $a = New-Object System.Collections.ArrayList; foreach($f in $script:watch.Keys){ $w = $script:watch[$f]; [void]$a.Add(@{ folder = $f; err = $w.err; say = $w.say; wait = @($script:wq | Where-Object { $_.folder -eq $f }).Count; on = [bool]($script:wrun -and $script:wrun.folder -eq $f) }) }; return ,$a.ToArray() }
function WatchNote($w, [string]$t){ $w.say = (Get-Date).ToString('HH:mm ') + $t }
function DoWatch($m){
  $what = [string]$m.what
  if($what -eq 'places'){ return (Places) }
  if($what -eq 'look'){   # 켜기 전에 미리 보기
    $w = WatchSpec $m; if($w.kind -eq 'win'){ return @{ titles = @(@(Titles) | Select-Object -First 60); n = 0; last = '' } }
    $r = (& ([scriptblock]::Create($WatchLook)) @(@{ folder = 'x'; dir = $w.dir; rx = $w.rx; seen = @{}; calm = @{} }))['x']; if($null -eq $r){ throw ('그 폴더를 열 수 없어요: ' + $w.dir) }
    return @{ titles = @(); n = $r.Count; last = [string](@($r.Keys | Sort-Object { $r[$_][2] } -Descending)[0]) }
  }
  if($what -ne 'set'){ throw "모르는 부탁이에요: watch $what" }
  $new = New-Object 'System.Collections.Generic.Dictionary[string,object]'
  foreach($x in @(@($m.list) | Where-Object { $_ } | Select-Object -First 100)){
    $f = [string]$x.folder; [void](LoopDir $f); $w = WatchSpec $x; $old = $null; if($script:watch.ContainsKey($f)){ $old = $script:watch[$f] }
    if($old -and @('kind', 'title', 'dir', 'pat', 'same' | Where-Object { [string]$old[$_] -cne [string]$w[$_] }).Count -eq 0){ $w = $old }   # 그대로면 이미 본 것을 잊지 않음
    else { $w.seen = $null; $w.fresh = @{}; $w.miss = @{}; $w.on = $null; $w.off = 0; $w.err = ''; $w.say = ''; $w.cool = [DateTime]::MinValue }
    $w.m = @{ room = [string]$x.room; sec = @($x.sec | Where-Object { $_ }); ai = ($x.ai -eq $true) }; $new[$f] = $w
  }
  $script:watch = $new; $script:wnext = [DateTime]::MinValue
  foreach($q in @($script:wq)){ if(-not ($new.ContainsKey($q.folder) -and [object]::ReferenceEquals($new[$q.folder], $q.w))){ $script:wq.Remove($q) } }
  return @{ list = (WatchSay) }
}
function WatchHit([string]$f, $w, [string]$file, [string]$why){
  if(@($script:wq | Where-Object { $_.folder -eq $f }).Count -ge 20){ WatchNote $w '한꺼번에 너무 많이 생겨 20개까지만 해요'; return }
  [void]$script:wq.Add(@{ folder = $f; w = $w; file = $file; why = $why })
}
function WatchSee([string]$f, $w, $r){   # 살펴본 것 하나 → 시작할 것이 있나
  $run = $null; if($script:wrun -and $script:wrun.folder -eq $f -and $script:wrun.began){ $run = $script:wrun }
  $own = [bool]$run -or (Get-Date) -lt $w.cool   # 제 매크로가 도는 동안(끝난 직후까지) 생긴 것은 매크로가 만든 것으로 봄 → 저를 되풀이해 부르지 않게
  if($w.kind -eq 'win'){
    $r = [string]$r
    if($r -ne '' -and $null -ne $w.on -and -not $w.on -and -not $own){ $t = ($r -replace '\s+', ' ').Trim(); WatchHit $f $w '' ('창이 뜸: ' + $t.Substring(0, [Math]::Min(80, $t.Length))) }
    if($r -ne '' -or $null -eq $w.on){ $w.on = ($r -ne ''); $w.off = 0 } elseif($w.on){ $w.off++; $w.on = ($w.off -lt 2) }   # 두 번 이어서 안 보여야 닫힌 것 (제목이 잠깐 바뀌기도 함)
    return
  }
  $w.err = $(if($null -eq $r){ '그 폴더를 열 수 없어요: ' + $w.dir } else { '' }); if($null -eq $r){ return }
  if($null -eq $w.seen){ $w.seen = @{}; foreach($n in $r.Keys){ $w.seen[$n] = $r[$n][0] }; return }   # 켤 때 이미 있던 것은 안 함
  foreach($n in @($w.seen.Keys)){ if($r.ContainsKey($n)){ $w.miss.Remove($n) } else { $w.miss[$n] = 1 + [int]$w.miss[$n]; if($w.miss[$n] -ge 2){ $w.miss.Remove($n); $w.seen.Remove($n) } } }   # 없어진 것은 잊음 (저장할 때 잠깐 없어졌다 생기기도 해서 두 번 볼 것)
  foreach($n in @($w.fresh.Keys)){ if(-not $r.ContainsKey($n)){ $w.fresh.Remove($n) } }
  $made = @()
  foreach($n in @($r.Keys | Sort-Object { $r[$_][2] }, { $_ })){
    $now = $r[$n][0]; $had = $w.seen.ContainsKey($n)
    if($had -and ($w.seen[$n] -ceq $now -or -not $w.same)){ $w.seen[$n] = $now }
    elseif($own -and -not $w.fresh.ContainsKey($n)){ if(-not $had -and -not ($run -and $n -eq $run.file)){ $made += $n }; $w.seen[$n] = $now }
    elseif(-not $r[$n][1] -or -not $w.fresh.ContainsKey($n) -or $w.fresh[$n].s -cne $now){ $w.fresh[$n] = @{ s = $now; t = Get-Date } }   # 아직 쓰는 중: 크기·시각이 두 번 이어서 같아야 다 된 것
    elseif($r[$n][3] -and ((Get-Date) - $w.fresh[$n].t).TotalSeconds -lt $script:every * 5){ }   # 멈춘 듯해도 아직 쓰려고 열어 둔 파일(느린 저장·공유 폴더) → 15초 더 봄. 엑셀처럼 계속 열어 두는 것도 있어 끝없이는 안 기다림
    else { $w.fresh.Remove($n); $w.seen[$n] = $now; WatchHit $f $w $n ('새 파일이 생김: ' + $n) }
  }
  if($made.Count){ WatchNote $w ('매크로가 도는 동안 생긴 파일이라 안 했어요: ' + (@($made | Select-Object -First 3) -join ', ') + $(if($made.Count -gt 3){ ' 외 ' + ($made.Count - 3) + '개' } else { '' })) }
}
function WatchGo($out){
  $r = $script:wrun
  if($r){
    $gone = $r.proc.HasExited
    try { $r.text += (ReadNew $r); $now = LogPath $r.dir; if($now -ne $r.log -and (Test-Path -LiteralPath $now)){ $r.log = $now; $r.pos = 0; $r.text += (ReadNew $r) } } catch {}
    $a = $r.text.LastIndexOf("`t=== 시작", [StringComparison]::Ordinal); $r.began = $a -ge 0; $e = $null; if($a -ge 0){ $e = [regex]::Match($r.text.Substring($a), '\t=== (끝까지|멈춤:?\s*([^\r\n]*))'); if(-not $e.Success){ $e = $null } }
    if(-not $e -and -not $gone){ return }
    $w = $r.w; $script:wrun = $null; $w.cool = (Get-Date).AddSeconds($script:every * 2); $left = @($script:wq | Where-Object { $_.folder -eq $r.folder })
    if($e -and $e.Groups[1].Value -eq '끝까지'){ WatchNote $w ($r.why + ' → 끝까지 했어요') }
    else {   # 멈췄으면 기다리던 것까지 이어서 하지 않음 (같은 데서 또 멈추거나, 어질러진 화면에서 돌지 않게)
      foreach($q in $left){ $script:wq.Remove($q) }; $why = '시작하지 못했어요'; if($e){ $t = $e.Groups[2].Value.Trim(); $why = '멈췄어요: ' + $t.Substring(0, [Math]::Min(80, $t.Length)) }
      WatchNote $w ($r.why + ' → ' + $why + $(if($left.Count){ '. 기다리던 ' + $left.Count + '개도 안 했어요' } else { '' }))
    }
    if($r.shown -and -not $script:run -and -not $script:rec){ & $script:Back }
    [void]$out.Add((J @{ ev = 'watch.end'; folder = $r.folder })); return
  }
  if($script:run -or $script:rec -or -not $script:wq.Count){ return }
  $q = $script:wq[0]; $script:wq.RemoveAt(0); $w = $q.w; $dir = LoopDir $q.folder; $bat = Join-Path $dir 'RUN.bat'; $log = LogPath $dir
  if(-not (Test-Path -LiteralPath $bat)){ WatchNote $w '실행 파일이 없어요. 이 작업방을 한 번 실행하세요'; return }
  $r = @{ folder = $q.folder; w = $w; file = $q.file; why = $q.why; dir = $dir; log = $log; pos = (LogSize $log); text = ''; began = $false; shown = [bool](& $script:Shown); proc = $null }
  try {
    $give = RunEnv $w.m; $env:MACRO_WHY = $q.why; if($q.file -ne ''){ $env:MACRO_FILE = Join-Path $w.dir $q.file }
    $r.proc = StartAuto $bat; try { [void]$r.proc.Handle } catch {}
  } catch { WatchNote $w ('시작하지 못했어요: ' + $_.Exception.Message); return }
  finally { $env:MACRO_AI = $null; $env:MACRO_SECRET = $null; $env:MACRO_WHY = $null; $env:MACRO_FILE = $null }
  SecUsed $w.m $give; $script:wrun = $r; WatchNote $w ($q.why + ' → 시작했어요'); & $script:Hide
}
function WatchTick($out){
  $j = $script:wjob
  if($j -and $j.h.IsCompleted){
    $script:wjob = $null; $got = @{}; try { $x = $script:wps.EndInvoke($j.h); if($x.Count){ $got = $x[0] } } catch {}; $t = @(); if($j.wins.Count){ try { $t = @(Titles) } catch {} }
    foreach($p in $j.all){ if(-not ($script:watch.ContainsKey($p.f) -and [object]::ReferenceEquals($script:watch[$p.f], $p.w))){ continue }   # 그 사이에 끄거나 바꿨으면 버림
      if($p.w.kind -eq 'file'){ WatchSee $p.f $p.w $got[$p.f] } else { $hit = ''; foreach($x in $t){ if(([string]$x -replace '\s+', ' ').IndexOf($p.w.title, [StringComparison]::OrdinalIgnoreCase) -ge 0){ $hit = [string]$x; break } }; WatchSee $p.f $p.w $hit } }
  }
  if($script:watch.Count -and -not $script:wjob -and (Get-Date) -ge $script:wnext){   # 폴더는 따로 도는 곳에서 살펴봄 (느린 네트워크 폴더라도 창이 안 멈추게)
    $script:wnext = (Get-Date).AddSeconds($script:every); $all = @(); $jobs = @(); $wins = @()
    foreach($f in $script:watch.Keys){ $w = $script:watch[$f]; $all += @{ f = $f; w = $w }; if($w.kind -eq 'file'){ $c = @{}; foreach($n in $w.fresh.Keys){ $c[$n] = $w.fresh[$n].s }; $jobs += @{ folder = $f; dir = $w.dir; rx = $w.rx; seen = $(if($w.seen){ $w.seen.Clone() } else { @{} }); calm = $c } } else { $wins += $w } }
    if(-not $script:wps){ $script:wps = [powershell]::Create() }; $script:wps.Commands.Clear(); $script:wps.Streams.ClearStreams(); [void]$script:wps.AddScript($WatchLook).AddArgument($jobs)
    $script:wjob = @{ h = $script:wps.BeginInvoke(); all = $all; wins = $wins }
  }
  WatchGo $out
  $s = J @{ ev = 'watch'; list = (WatchSay) }; if($s -cne $script:wsaid -and ($script:wsaid -ne '' -or $script:watch.Count)){ $script:wsaid = $s; [void]$out.Add($s) }
}

# ---------- 🔌 AI 에이전트가 이 프로그램을 쓰기 (MCP): 연결 프로그램(mcp.ps1)과 program\agent 폴더의 쪽지로만 주고받음. 하는 일은 모두 화면(mcp.js)이 함 ----------
$Box = Join-Path $Prog 'agent'; $script:agent = $false; $script:look = $null
function DoAgent($m){
  $on = Join-Path $Box 'on.txt'
  switch -CaseSensitive ([string]$m.what){
    'look'  { }
    'set'   { if($m.on -is [bool] -and $m.on){ WriteSafe $on (Bytes 'AI 에이전트 연결이 켜져 있어요. 끄려면 프로그램의 [🔌 AI 에이전트 연결]에서.' $true) } elseif(Test-Path -LiteralPath $on){ [System.IO.File]::Delete($on) } }
    'ready' { $script:agent = $true }
    'front' { & $script:Back; return @{} }
    default { throw ('모르는 부탁이에요: ' + [string]$m.what) }
  }
  return @{ on = (Test-Path -LiteralPath $on -PathType Leaf); cmd = $psExe; args = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Prog 'mcp.ps1')) }
}
function DoAgentAns($m){
  $n = [string]$m.for; if($n -cnotmatch '\A[0-9a-f]{32}\z'){ throw '쪽지 이름이 이상해요' }
  WriteSafe (Join-Path $Box ($n + '.ans')) (Bytes (TextOf $m) $false); return @{}
}
function AgentTick($out){   # 새 쪽지 → 화면으로. 오래된 것은 치움
  if(-not $script:agent -or -not [System.IO.Directory]::Exists($Box)){ return }
  $on = [System.IO.File]::Exists((Join-Path $Box 'on.txt'))
  foreach($p in [System.IO.Directory]::GetFiles($Box)){
    if([System.IO.Path]::GetFileName($p) -cnotmatch '\A([0-9a-f]{32})\.(ask|ans|tmp|ans\.tmp)\z'){ continue }; $n = $Matches[1]; $k = $Matches[2]
    try {
      $i = New-Object System.IO.FileInfo $p; $old = ([DateTime]::UtcNow - $i.LastWriteTimeUtc).TotalSeconds
      if($k -cne 'ask'){ if($old -gt 600){ [System.IO.File]::Delete($p) }; continue }
      $t = $null; if($on -and $i.Length -le 2000000 -and $old -lt 120){ $t = ReadText $p }
      [System.IO.File]::Delete($p); if($t){ $q = $t | ConvertFrom-Json; $w = [string]$q.who; [void]$out.Add((J @{ ev = 'agent'; id2 = $n; who = $w.Substring(0, [Math]::Min(60, $w.Length)); raw = [string]$q.raw })) }
    } catch {}   # 잠깐 잠겨 있음 → 다음에
  }
}
function DoLook($m, $id){   # 👁 떠 있는 창들과 한 창의 단추·칸 이름 (tools\look.ps1). 답은 나중에
  $f = Join-Path (Join-Path $Root 'tools') 'look.ps1'; if($script:look){ throw '지금 창을 읽고 있어요. 끝난 뒤에 다시 하세요.' }
  if(-not (Test-Path -LiteralPath $f)){ throw "창을 읽는 도구가 없어요: $f" }
  $t = [string]$m.title; $live = Join-Path (Join-Path $Data 'live') ([guid]::NewGuid().ToString('N') + '.json'); WriteSafe $live (Bytes (J @{ title = $t.Substring(0, [Math]::Min(200, $t.Length)); text = ($m.text -is [bool] -and $m.text) }) $false)
  $p = StartPs $f (' -Live "' + $live + '"') 'Form'; try { [void]$p.Handle } catch {}
  $script:look = @{ proc = $p; live = $live; id = $id; t0 = (Get-Date) }
}
function LookTick($out){
  $w = $script:look; if(-not $w){ return }; $late = ((Get-Date) - $w.t0).TotalSeconds -gt 40; if(-not $w.proc.HasExited -and -not $late){ return }
  $script:look = $null; $o = @{ id = $w.id; ok = $true; text = '' }
  if($late){ try { $w.proc.Kill() } catch {}; $o = @{ id = $w.id; ok = $false; err = '윈도우가 40초 넘게 답이 없어요. 잠시 뒤 다시 해 보세요.' } } else { try { $o.text = [string](ReadText $w.live) } catch {} }
  try { [System.IO.File]::Delete($w.live) } catch {}; [void]$out.Add((J $o))
}

# ---------- 화면의 말 받기 ----------
function Handle([string]$raw){   # → 답(JSON). 나중에 답할 것(AI)은 ''
  $id = 0
  try {
    $m = $raw | ConvertFrom-Json; $id = [int]$m.id; $r = $null
    switch -CaseSensitive ([string]$m.do){
      'hello'    { $r = DoHello $m }
      'part'     { $k = [string]$m.key; if($k -notmatch '\A[a-z0-9]{1,20}\z'){ throw '나눠 보낸 글의 이름이 이상해요' }; if(-not $script:parts.ContainsKey($k)){ $script:parts[$k] = New-Object System.Text.StringBuilder }; [void]$script:parts[$k].Append([string]$m.text); if($script:parts[$k].Length -gt 60000000){ $script:parts.Remove($k); throw '내용이 너무 커요' }; $r = @{} }
      'ws.save'  { $r = DoWsSave $m }
      'web.done' { $r = DoWebDone }
      'put'      { $r = DoPut $m }
      'keep'     { $r = DoKeep $m }
      'agent'    { $r = DoAgent $m }
      'agent.ans' { $r = DoAgentAns $m }
      'look'     { DoLook $m $id; return '' }
      'run'      { $r = DoRun $m }
      'run.stop' { $r = DoRunStop }
      'log.read' { $r = DoLogRead $m }
      'rec'      { $r = DoRec $false $m }
      'pic'      { $r = DoPic $m }
      'pick'     { $r = DoRec $true }
      'tool'     { $r = DoTool $m }
      'open'     { $r = DoOpen $m }
      'link'     { LinkOut ([string]$m.url); $r = @{} }
      'icon'     { $r = DoIcon $m }
      'when'     { $r = DoWhen $m }
      'watch'    { $r = DoWatch $m }
      'runs'     { $r = DoRuns $m }
      'sec'      { $r = DoSec $m }
      'ai.set'   { $r = DoAiSet $m }
      'ai.clear' { $r = DoAiClear }
      'ai.call'  { DoAiCall $m $id; return '' }
      'ai.abort' { $r = DoAiAbort $m }
      'bye'      { $script:bye = $true; $r = @{} }
      default    { throw ('모르는 부탁이에요: ' + [string]$m.do) }
    }
    $r.id = $id; $r.ok = $true; return (J $r)
  } catch { return (J @{ id = $id; ok = $false; err = $_.Exception.Message }) }
}
function Poll(){   # 0.15초마다: 새로 생긴 일 → 화면에 보낼 말들
  $out = New-Object System.Collections.ArrayList
  if($script:run){
    $st = $script:run
    try {
      $t = ReadNew $st; if($t -ne ''){ [void]$out.Add((J @{ ev = 'log'; text = $t })) }
      $gone = $st.proc.HasExited; $now = LogPath $st.dir
      if($now -ne $st.log -and (Test-Path -LiteralPath $now)){ $st.log = $now; $st.pos = 0 }   # 자정을 넘김
      if($gone){
        while($true){ $t = ReadNew $st; if($t -eq ''){ break }; [void]$out.Add((J @{ ev = 'log'; text = $t })) }
        $code = 0; try { $code = [int]$st.proc.ExitCode } catch {}
        $script:run = $null; & $script:Back; [void]$out.Add((J @{ ev = 'run.end'; code = $code; mode = $st.mode; secs = [int]((Get-Date) - $st.t0).TotalSeconds }))
      }
    } catch { if($st.proc.HasExited){ $script:run = $null; & $script:Back; [void]$out.Add((J @{ ev = 'run.end'; code = -1; mode = $st.mode; secs = 0; err = $_.Exception.Message })) } }
  }
  if($script:rec){
    $st = $script:rec; $gone = $st.proc.HasExited; $t = $null; try { $t = ReadText $st.live } catch {}
    if($gone -and $null -eq $t -and $st.wait -lt 40 -and (Test-Path -LiteralPath $st.live)){ $st.wait++; $gone = $false }   # 막 끝난 녹화를 백신이 잡고 있어 못 읽음 → 6초까지 다시 (바로 지우면 녹화를 잃음)
    if(-not $gone -and $t -and $t -ne $st.seen){ if($st.seen -eq '' -and $st.ev -eq 'rec'){ & $script:Hide $true }; $st.seen = $t; [void]$out.Add((J @{ ev = $st.ev; text = $t })) }
    if($gone){
      $code = 0; try { $code = [int]$st.proc.ExitCode } catch {}
      try { if(Test-Path -LiteralPath $st.live){ [System.IO.File]::Delete($st.live) } } catch {}
      $script:rec = $null; & $script:Back; [void]$out.Add((J @{ ev = ($st.ev + '.end'); text = $t; code = $code; folder = $st.folder }))
    }
  }
  try { WatchTick $out } catch {}   # 🚦 때문에 실행 끝남 같은 말이 막히지 않게
  try { AgentTick $out; LookTick $out } catch {}
  if(SecTidy){ $o = SecSay; $o.ev = 'sec'; [void]$out.Add((J $o)) }   # 🔒 시간이 지나 잊음 → 화면의 '기억 중' 표시도 바꿈
  foreach($k in @($script:asks.Keys)){ if($script:asks[$k].task.IsCompleted){ $a = $script:asks[$k]; $script:asks.Remove($k); $o = $null; try { $o = AiReply $k $a } catch { $o = @{ id = $k; ok = $false; why = 'net'; err = $_.Exception.Message } }; [void]$out.Add((J $o)) } }
  return ,$out.ToArray()
}
if($Icon -ne ''){   # 파이썬 창(studio.py)이 부탁한 바탕화면 아이콘·예약 일 하나만 하고 끝냄 (파일로 주고받음)
  try { $q = [System.IO.File]::ReadAllText($Icon, $Enc) | ConvertFrom-Json; $o = $(if([string]$q.do -eq 'when'){ DoWhen $q } else { DoIcon $q }); $o.ok = $true } catch { $o = @{ ok = $false; err = $_.Exception.Message } }
  [System.IO.File]::WriteAllText($Icon + '.out', (J $o), $Enc); return
}
if($NoWindow){ return }   # 시험용: 위의 일만 불러 씀

# ---------- 창 ----------
try {
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public class DpiFix {
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr v);
  public static void Apply() {
    try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; } catch { }
    try { if (SetThreadDpiAwarenessContext(new IntPtr(-4)) != IntPtr.Zero) return; } catch { }
    try { SetProcessDPIAware(); } catch { }
  }
}
"@
try { [DpiFix]::Apply() } catch {}
Add-Type @"
using System; using System.Runtime.InteropServices;
public class StudioWin {
  [DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, IntPtr extra);
  public static bool Front(IntPtr h) {   // 매크로가 만지던 창이 앞이면 윈도우가 가끔 안 비켜 줌 → Alt 를 살짝 눌러(메뉴는 안 열리게 빈 키를 섞어) 권리를 얻고 앞으로 (studio.py front_right 와 같음)
    for (int i = 0; i < 3 && GetForegroundWindow() != h; i++) {
      keybd_event(0x12, 0, 0, IntPtr.Zero); keybd_event(0xE8, 0, 0, IntPtr.Zero); keybd_event(0xE8, 0, 2, IntPtr.Zero); keybd_event(0x12, 0, 2, IntPtr.Zero);
      if (i > 0) System.Threading.Thread.Sleep(60); SetForegroundWindow(h);
    }
    return GetForegroundWindow() == h;
  }
  delegate bool Each(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, System.Text.StringBuilder b, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, System.Text.StringBuilder b, int n);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  public static bool Ours() {   // 이미 열려 있는 우리 창을 앞으로 (studio.py window·back 과 같음). 알림 창(#32770)·녹화 창은 아님
    IntPtr got = IntPtr.Zero;
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      System.Text.StringBuilder t = new System.Text.StringBuilder(300), c = new System.Text.StringBuilder(80); if (!IsWindowVisible(h) || GetWindowText(h, t, 300) == 0) return true; GetClassName(h, c, 80);
      string s = t.ToString(), k = c.ToString(); if (k.StartsWith("WindowsForms10.", StringComparison.Ordinal) ? s != "매크로 설계소" : !k.StartsWith("Chrome_WidgetWin_", StringComparison.Ordinal) || !s.StartsWith("매크로 설계소", StringComparison.Ordinal) || System.Text.RegularExpressions.Regex.IsMatch(s, "(Edge|Chrome)[^A-Za-z]*$")) return true;
      got = h; return false;
    }, IntPtr.Zero);
    if (got == IntPtr.Zero) return false; if (IsIconic(got)) ShowWindow(got, 9); return Front(got);
  }
  public static string[] Titles() {   // 지금 보이는 창들의 제목 (우리 창·검은 창·숨은 앱은 빼고)
    System.Collections.Generic.List<string> o = new System.Collections.Generic.List<string>();
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      System.Text.StringBuilder t = new System.Text.StringBuilder(300), c = new System.Text.StringBuilder(80); int hid = 0;
      if (IsWindowVisible(h) && GetWindowText(h, t, 300) > 0) {
        GetClassName(h, c, 80); try { DwmGetWindowAttribute(h, 14, out hid, 4); } catch { }
        string k = c.ToString();
        if (hid == 0 && k != "ConsoleWindowClass" && k != "CASCADIA_HOSTING_WINDOW_CLASS" && k != "Progman" && !t.ToString().StartsWith("매크로 설계소", StringComparison.Ordinal)) o.Add(t.ToString());
      }
      return true;
    }, IntPtr.Zero);
    return o.ToArray();
  }
}
"@
function Titles(){ return @([StudioWin]::Titles()) }
$script:Shown = { [string]$form.WindowState -ne 'Minimized' }
[System.Windows.Forms.Application]::EnableVisualStyles()
function Say([string]$t){ [void][System.Windows.Forms.MessageBox]::Show($t, '매크로 설계소') }
function Ask([string]$t){ return ([string][System.Windows.Forms.MessageBox]::Show($t, '매크로 설계소', [System.Windows.Forms.MessageBoxButtons]::YesNo)) -eq 'Yes' }
function OldWay([string]$why){   # 창 부품을 못 쓰는 PC: 지금까지의 START 메뉴로
  $s = Join-Path $Root 'START.bat'
  if(Test-Path -LiteralPath $s){ if(Ask ($why + "`n`n대신 지금까지 쓰던 START 메뉴를 열까요?")){ Start-Process -FilePath $env:ComSpec -ArgumentList ('/c ""' + $s + '""') -WorkingDirectory $Root } }
  else { Say ($why + "`n`n프로그램을 받은 웹 페이지의 [안 열릴 때]를 보세요.") }
}
# 같은 폴더의 프로그램을 두 번 열면 서로 덮어쓰므로 하나만 (studio.py 와 같은 이름)
$name = $Root.ToLowerInvariant().Replace('\', '/'); $name = 'Local\MacroStudio-' + $name.Substring([Math]::Max(0, $name.Length - 200)); $mutex = New-Object System.Threading.Mutex $false, $name
$mine = $false; try { $mine = $mutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $mine = $true }
if(-not $mine){ $up = $false; try { $up = [StudioWin]::Ours() } catch {}; if($up){ exit 0 }; Say '매크로 설계소가 이미 열려 있어요. 작업 표시줄을 보세요. 녹화하는 중이면 F9 로 끝낼 때 창이 다시 나와요.'; exit 0 }
$lib = Join-Path $Prog 'lib'; $dlls = @('Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll')
foreach($d in $dlls){ if(-not (Test-Path -LiteralPath (Join-Path $lib $d))){ OldWay ("프로그램 파일이 빠져 있어요: program\lib\" + $d + "`nzip 의 압축을 통째로 다시 풀어 주세요."); exit 0 } }
if([IntPtr]::Size -ne 8 -or "$env:PROCESSOR_ARCHITECTURE" -ne 'AMD64'){ OldWay '이 PC(32비트 또는 ARM)에서는 프로그램 창을 쓸 수 없어요.'; exit 0 }
# 인터넷에서 받은 파일 표시(윈도우가 붙임)가 있으면 부품을 못 읽음 → 사람에게 묻고, 이 프로그램 폴더의 표시만 지움
$mark = @($dlls | Where-Object { Get-Item -LiteralPath (Join-Path $lib $_) -Stream 'Zone.Identifier' -ErrorAction SilentlyContinue })
if($mark.Count -gt 0){
  $no = $false; foreach($h in @('HKLM', 'HKCU')){ try { if([int](Get-ItemProperty -LiteralPath ($h + ':\Software\Microsoft\Windows\CurrentVersion\Policies\Attachments') -Name HideZoneInfoOnProperties -ErrorAction Stop).HideZoneInfoOnProperties -eq 1){ $no = $true } } catch {} }
  if($no){ OldWay "회사 설정이 '인터넷에서 받은 파일' 표시를 못 지우게 해 두었어요. 전산 담당자에게 이 프로그램을 써도 되는지 물어보세요."; exit 0 }
  if(-not (Ask "이 프로그램은 인터넷에서 받은 파일이라는 표시가 붙어 있어요.`n직접 받은 것이 맞으면 [예]를 누르세요 — 이 프로그램 폴더의 표시를 지우고 열어요.`n(모르는 파일이면 [아니요])")){ exit 0 }
  Get-ChildItem -LiteralPath $Prog -Recurse -File | Unblock-File
}
try { foreach($d in $dlls[0..1]){ Add-Type -Path (Join-Path $lib $d) } } catch { OldWay ("프로그램 창 부품을 불러오지 못했어요 (회사 보안 설정이 막았을 수 있어요):`n" + $_.Exception.Message); exit 0 }
[Microsoft.Web.WebView2.Core.CoreWebView2Environment]::SetLoaderDllFolderPath($lib)
$edge = ''; try { $edge = [string][Microsoft.Web.WebView2.Core.CoreWebView2Environment]::GetAvailableBrowserVersionString([NullString]::Value) } catch {}
if($edge -eq ''){ OldWay "이 PC 에 엣지 창 부품(WebView2 Runtime)이 없어요.`n마이크로소프트가 무료로 주는 부품이에요. 회사 PC 라면 전산 담당자에게 설치를 부탁하세요."; exit 0 }
[void][StudioWin]::ShowWindow([StudioWin]::GetConsoleWindow(), 6)   # 검은 창은 작업 표시줄로

$form = New-Object System.Windows.Forms.Form
$form.Text = '매크로 설계소'; $form.StartPosition = 'CenterScreen'
$k = 1.0; try { $g = [System.Drawing.Graphics]::FromHwnd([IntPtr]::Zero); $k = [Math]::Max(1.0, $g.DpiX / 96.0); $g.Dispose() } catch {}
$wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$form.Size = New-Object System.Drawing.Size ([int][Math]::Min($wa.Width, 1280 * $k)), ([int][Math]::Min($wa.Height, 860 * $k))
$form.MinimumSize = New-Object System.Drawing.Size ([int](420 * $k)), ([int](420 * $k))
$view = New-Object Microsoft.Web.WebView2.WinForms.WebView2; $view.Dock = 'Fill'; $form.Controls.Add($view)
$cp = New-Object Microsoft.Web.WebView2.WinForms.CoreWebView2CreationProperties; $cp.UserDataFolder = (Join-Path $Data 'webview'); $view.CreationProperties = $cp
$script:was = 'Normal'
$script:Hide = { param([bool]$gone) $script:was = [string]$form.WindowState; $form.WindowState = 'Minimized'; try { [void][StudioWin]::SetWindowPos($form.Handle, [IntPtr]1, 0, 0, 0, 0, 0x13) } catch {}; if($gone){ $form.Visible = $false } }   # 녹화 때($gone)는 숨기기까지: Alt+Tab 은 '마지막으로 쓴 차례'(내려 둔 창도 셈)라, 안 그러면 녹화 중 첫 Alt+Tab 이 이 창을 도로 올림 (studio.py sink 와 같음)
$script:Back = { if(-not $form.Visible){ $form.Visible = $true }; if([string]$form.WindowState -eq 'Minimized'){ $form.WindowState = $(if($script:was -eq 'Maximized'){ 'Maximized' } else { 'Normal' }) }; $form.Activate(); try { [void][StudioWin]::Front($form.Handle) } catch {} }
function Send([string]$j){ if($j -ne '' -and $view.CoreWebView2){ $view.CoreWebView2.PostWebMessageAsJson($j) } }
$timer = New-Object System.Windows.Forms.Timer; $timer.Interval = 150
$timer.Add_Tick({ try { foreach($x in (Poll)){ Send $x }; if($script:quit -and ($script:bye -or (Get-Date) -gt $script:quit)){ $script:done = $true; $form.Close() } } catch {} })
function Broken([string]$why){ $script:done = $true; OldWay ("프로그램 창을 열지 못했어요:`n" + $why); $form.Close() }   # 빈 창으로 남지 않게
$view.Add_CoreWebView2InitializationCompleted({ param($s, $e)
  if(-not $e.IsSuccess){ Broken $e.InitializationException.Message; return }
  try {
  $c = $view.CoreWebView2
  $c.Settings.AreDevToolsEnabled = $false; $c.Settings.IsStatusBarEnabled = $false; $c.Settings.IsGeneralAutofillEnabled = $false; $c.Settings.IsPasswordAutosaveEnabled = $false
  $c.SetVirtualHostNameToFolderMapping('macro-studio.example', (Join-Path $Prog 'app'), [Microsoft.Web.WebView2.Core.CoreWebView2HostResourceAccessKind]::DenyCors)
  $c.Add_WebMessageReceived({ param($s, $e) if(([string]$e.Source).StartsWith($AppUrl)){ $t = ''; try { $t = $e.TryGetWebMessageAsString() } catch {}; if($t -ne ''){ Send (Handle $t) } } })
  $c.Add_NavigationStarting({ param($s, $e) $u = [string]$e.Uri; if(-not $u.StartsWith($AppUrl) -and $u -ne 'about:blank'){ $e.Cancel = $true; if($e.IsUserInitiated){ LinkOut $u } } })
  $c.Add_NewWindowRequested({ param($s, $e) $e.Handled = $true; LinkOut ([string]$e.Uri) })
  $c.Add_PermissionRequested({ param($s, $e) $e.State = $(if(([string]$e.Uri).StartsWith($AppUrl) -and [string]$e.PermissionKind -eq 'ClipboardRead'){ 'Allow' } else { 'Deny' }) })
  $c.Add_ProcessFailed({ param($s, $e) if([string]$e.ProcessFailedKind -like 'RenderProcess*'){ try { $view.CoreWebView2.Reload() } catch {} } })
  $c.Navigate($AppUrl + 'index.html')
  } catch { Broken $_.Exception.Message }
})
# 밖에서 내렸다가(Win+M·프로그램 다시 켜기) 올리면 안쪽 화면이 내려가 있던 자리(-32000)에 남아 창이 텅 비기도 함 → 올라온 바로 뒤에 자리를 다시 재게 함
$script:min = $false
function Refit(){ $b = $form.ClientRectangle; if($b.Width -lt 2 -or $b.Height -lt 2){ return }; $view.Dock = 'None'; $view.SetBounds(0, 0, $b.Width, $b.Height - 1); $view.Dock = 'Fill' }
$form.Add_Resize({ if([string]$form.WindowState -eq 'Minimized'){ $script:min = $true } elseif($script:min){ $script:min = $false; try { [void]$form.BeginInvoke([Action]{ try { Refit } catch {} }) } catch {} } })
$form.Add_FormClosing({ param($s, $e)
  if($script:done){ return }
  if($script:run -and -not (Ask "매크로가 돌고 있어요. 프로그램 창만 닫을까요? (매크로는 계속 돌아요 — 멈추려면 F9)")){ $e.Cancel = $true; return }
  if($view.CoreWebView2 -and -not $script:quit){ $e.Cancel = $true; $script:quit = (Get-Date).AddSeconds(2); Send '{"ev":"bye"}' }   # 마지막으로 고친 것까지 저장하고 닫기
})
# Source 에 about:blank 를 주면 준비가 끝난 뒤 그 빈 주소가 우리 화면을 덮음(진짜 윈도우에서 확인) → 준비만 시키고 주소는 위에서
$form.Add_Shown({ $timer.Start(); try { [void]$view.EnsureCoreWebView2Async($null) } catch { Broken $_.Exception.Message } })
[System.Windows.Forms.Application]::Run($form)
$timer.Stop(); if($script:http){ $script:http.Dispose() }
} catch {
  try { [void][StudioWin]::ShowWindow([StudioWin]::GetConsoleWindow(), 5) } catch {}
  try { [void][System.Windows.Forms.MessageBox]::Show("매크로 설계소를 여는 중 오류가 났어요:`n" + $_.Exception.Message, '매크로 설계소') } catch {}
  Write-Host ('오류: ' + $_.Exception.Message)
  exit 1
}
