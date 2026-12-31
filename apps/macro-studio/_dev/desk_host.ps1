# 개발용: desktop/studio.ps1 의 "창 없는 부분"을 진짜로 불러, 표준 입력 한 줄 = 화면의 말, 표준 출력 한 줄 = 답/알림 (desk_test.mjs 가 씀)
param([string]$Studio, [string]$Root, [string]$Data, [string]$Fake)
. $Studio -NoWindow -Root $Root -Data $Data
. (Join-Path $PSScriptRoot 'desk_icon.ps1')
$pw = (Get-Process -Id $PID).Path
# 윈도우 창 대신: 무엇을 어떻게 켜려 했는지 남기고, 대역(가짜 매크로·녹화기)을 켬
function StartPs([string]$file, [string]$extra, [string]$style){
  [Console]::Out.WriteLine('@' + (J @{ start = $file; extra = $extra; style = $style; key = ("$env:ANTHROPIC_API_KEY" -ne ''); ai = "$env:MACRO_AI"; secret = $(if("$env:MACRO_SECRET" -ne ''){ OpenText $env:MACRO_SECRET } else { '' }) }))
  $i = New-Object System.Diagnostics.ProcessStartInfo $pw; $i.UseShellExecute = $false; $i.RedirectStandardOutput = $true
  foreach($a in @('-NoProfile', '-File', $Fake, $file, ('x' + $extra))){ $i.ArgumentList.Add($a) }
  return [System.Diagnostics.Process]::Start($i)
}
function StartAuto([string]$file){   # 🚦 (P4) 대역: 진짜 auto.ps1 처럼 실행기록에 적는 node 한 장
  [Console]::Out.WriteLine('@' + (J @{ auto = $file; why = "$env:MACRO_WHY"; file = "$env:MACRO_FILE"; secret = $(if("$env:MACRO_SECRET" -ne ''){ OpenText $env:MACRO_SECRET } else { '' }); ai = ("$env:MACRO_AI" -ne '') }))
  $i = New-Object System.Diagnostics.ProcessStartInfo 'node'; $i.UseShellExecute = $false; $i.RedirectStandardOutput = $true; $i.ArgumentList.Add($env:FAKE_AUTO); $i.ArgumentList.Add((Split-Path -Parent $file)); return [System.Diagnostics.Process]::Start($i)
}
$real = "(New-Object System.IO.FileStream `$e.FullName, 'Open', 'Read', 'Read, Delete').Dispose()"; if(-not $WatchLook.Contains($real)){ throw 'WatchLook' }
$WatchLook = $WatchLook.Replace($real, "if([System.IO.File]::Exists(`$e.FullName + '.held')){ throw 'held' }")   # 윈도우의 '다른 프로그램이 쓰려고 열어 둠' 대신 (리눅스에는 없음. 진짜는 _dev/win/edits.ps1)
function Titles(){ return @([System.IO.File]::ReadAllLines($env:FAKE_TITLES) | Where-Object { $_ -ne '' }) }
function OpenUrl([string]$u){ [Console]::Out.WriteLine('@' + (J @{ win = $u })) }
$script:Hide = { [Console]::Out.WriteLine('@{"win":"hide"}') }; $script:Back = { [Console]::Out.WriteLine('@{"win":"back"}') }
$in = New-Object System.IO.StreamReader ([Console]::OpenStandardInput()), (New-Object System.Text.UTF8Encoding $false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
[Console]::Out.WriteLine('@{"ready":true}'); $t = $in.ReadLineAsync()
while($true){
  if($t.IsCompleted){ $l = $t.Result; if($null -eq $l){ break }; if($l.StartsWith('!w')){ $script:every = [double]$l.Substring(2); $t = $in.ReadLineAsync(); continue }; if($l.StartsWith('!~')){ foreach($k in @($script:sec.Keys)){ $script:sec[$k].at = $script:sec[$k].at.AddSeconds(-[double]$l.Substring(2)) }; $t = $in.ReadLineAsync(); continue }; if($l[0] -eq '!'){ LinkOut $l.Substring(1); [Console]::Out.WriteLine('@{"win":"--"}'); $t = $in.ReadLineAsync(); continue }; $r = Handle $l; if($r -ne ''){ [Console]::Out.WriteLine($r) }; $t = $in.ReadLineAsync(); continue }
  foreach($x in (Poll)){ [Console]::Out.WriteLine($x) }
  Start-Sleep -Milliseconds 15
}
