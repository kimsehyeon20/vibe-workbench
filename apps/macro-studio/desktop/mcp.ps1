# -*- 매크로 설계소 ↔ AI 에이전트 연결 (MCP) -*-  파이썬이 없는 PC 용 (있으면 mcp.py). Claude Code·Codex 같은 프로그램이 켜서 씀 — 사람이 직접 열 일은 없음.
# 여기서는 부탁을 전달만 함: 표준 입력으로 온 부탁 → program\agent 폴더의 쪽지(.ask) → 열려 있는 프로그램 창이 하고 → 답 쪽지(.ans) → 표준 출력.
# 인터넷에 나가지 않고 포트도 열지 않음. 프로그램의 [🔌 AI 에이전트 연결]에서 켜 두지 않으면(agent\on.txt 없음) 아무것도 안 함.
# mcp.py 를 옮겨 적은 것 → 규칙을 바꾸면 두 곳 다 (mcp_test 가 둘을 같은 시험으로 봄)
$ErrorActionPreference = 'Stop'
$Here = $PSScriptRoot; $Root = Split-Path -Parent $Here; $Box = Join-Path $Here 'agent'
$Enc = New-Object System.Text.UTF8Encoding $false
$Known = @('2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05')   # 아는 약속(프로토콜) 판
$Off = '매크로 설계소의 AI 에이전트 연결이 꺼져 있어요. 사용자에게 프로그램에서 [🔌 AI 에이전트 연결] → [연결 켜기]를 눌러 달라고 하세요.'
$Late = '매크로 설계소를 켜는 중이에요. 10초쯤 뒤에 같은 부탁을 다시 하세요. 계속 이러면 사용자에게 STUDIO.bat 을 열어 달라고 하세요.'
$Slow = '프로그램이 아직 답하지 않아요. 창에 묻는 상자가 떠 있는지 사용자에게 확인을 부탁한 뒤 다시 해 보세요.'
$PickSec = 2.5; $OpenSec = 40; $WaitSec = 55   # 쪽지를 가져가기를 기다리는 초 · 프로그램을 켠 뒤 기다리는 초 · 답을 기다리는 초
$script:who = ''; $script:wait = @{}; $script:clock = [System.Diagnostics.Stopwatch]::StartNew(); $script:startedAt = -1000.0
$script:out = [Console]::OpenStandardOutput()

function J($v){   # 값 → JSON (PS 5.1 의 변환 한도에 안 걸리게 직접). ConvertFrom-Json 이 준 것도
  if($null -eq $v){ return 'null' }
  if($v -is [bool]){ return $(if($v){ 'true' } else { 'false' }) }
  if($v -is [int] -or $v -is [long] -or $v -is [double] -or $v -is [decimal]){ return $v.ToString([System.Globalization.CultureInfo]::InvariantCulture) }
  if($v -is [System.Collections.IDictionary]){ $a = New-Object System.Collections.ArrayList; foreach($k in @($v.Keys)){ [void]$a.Add((J ([string]$k)) + ':' + (J $v[$k])) }; return '{' + ($a.ToArray() -join ',') + '}' }
  if($v -is [System.Array]){ $a = New-Object System.Collections.ArrayList; foreach($k in $v){ [void]$a.Add((J $k)) }; return '[' + ($a.ToArray() -join ',') + ']' }
  if($v -is [System.Management.Automation.PSCustomObject]){ $a = New-Object System.Collections.ArrayList; foreach($p in $v.PSObject.Properties){ [void]$a.Add((J ([string]$p.Name)) + ':' + (J $p.Value)) }; return '{' + ($a.ToArray() -join ',') + '}' }
  $t = ([string]$v).Replace('\', '\\').Replace('"', '\"').Replace("`r", '\r').Replace("`n", '\n').Replace("`t", '\t')
  return '"' + [regex]::Replace($t, '[^\x20-\x7e]', { param($m) '\u' + ([int][char]$m.Value[0]).ToString('x4') }) + '"'
}
function Send([string]$j){ $b = $Enc.GetBytes($j + "`n"); $script:out.Write($b, 0, $b.Length); $script:out.Flush() }
function Ok($id, [string]$raw){ Send ('{"jsonrpc":"2.0","id":' + (J $id) + ',"result":' + $raw + '}') }
function No($id, [int]$c, [string]$t){ Send ('{"jsonrpc":"2.0","id":' + (J $id) + ',"error":' + (J @{ code = $c; message = $t }) + '}') }
function Say([string]$t){ return (J @{ content = @(@{ type = 'text'; text = $t }); isError = $true }) }
function Spec(){ return ([System.IO.File]::ReadAllText((Join-Path $Here 'mcp-tools.json')) | ConvertFrom-Json) }
function Now(){ return $script:clock.Elapsed.TotalSeconds }
function Drop([string]$p){ for($i = 0; $i -lt 5; $i++){ try { [System.IO.File]::Delete($p); return } catch { Start-Sleep -Milliseconds 50 } } }
function StartProgram(){   # 탐색기에게 부탁함 → 이 연결이나 AI 프로그램을 꺼도 창은 그대로 남음
  $bat = Join-Path $Root 'STUDIO.bat'; if("$env:SystemRoot" -eq '' -or -not (Test-Path -LiteralPath $bat)){ return }
  try { Start-Process -FilePath (Join-Path $env:SystemRoot 'explorer.exe') -ArgumentList ('"' + $bat + '"') } catch {}
}

function Ask($id, [string]$line){   # 부탁 하나를 쪽지로 놓음 (답은 Tick 이 봄)
  if(-not (Test-Path -LiteralPath (Join-Path $Box 'on.txt') -PathType Leaf)){ Ok $id (Say $Off); return }
  $n = [guid]::NewGuid().ToString('N'); $f = Join-Path $Box $n
  try { [System.IO.File]::WriteAllText($f + '.tmp', (J @{ who = $script:who; raw = $line }), $Enc); [System.IO.File]::Move($f + '.tmp', $f + '.ask') }
  catch { Drop ($f + '.tmp'); Ok $id (Say ('프로그램 폴더에 쓸 수 없어요: ' + $_.Exception.Message)); return }
  $script:wait[$n] = @{ id = $id; f = $f; t0 = (Now); took = -1.0; tried = $false }
}
function Tick(){
  foreach($n in @($script:wait.Keys)){
    $w = $script:wait[$n]; $now = Now; $r = $null
    if([System.IO.File]::Exists($w.f + '.ans')){ try { $r = [System.IO.File]::ReadAllText($w.f + '.ans').Trim().Replace("`r", ' ').Replace("`n", ' ') } catch {} }
    elseif($w.took -lt 0 -and -not [System.IO.File]::Exists($w.f + '.ask')){ $w.took = $now }
    elseif($w.took -lt 0 -and ($now - $w.t0) -gt $PickSec -and -not $w.tried){   # 가져가지 않음 = 프로그램이 꺼져 있음
      $w.tried = $true; if(($now - $script:startedAt) -gt 30){ $script:startedAt = $now; StartProgram }
    }
    elseif($w.took -lt 0 -and ($now - $w.t0) -gt $OpenSec){ $r = Say $Late }
    if(-not $r -and $w.took -ge 0 -and ($now - $w.took) -gt $WaitSec){ $r = Say $Slow }
    if($r){ $script:wait.Remove($n); Drop ($w.f + '.ask'); Drop ($w.f + '.ans'); Ok $w.id $r }
  }
}
function Take($m, [string]$line){   # 부탁 하나. 알림(id 없음)은 답하지 않음
  $what = [string]$m.method; $p = $m.params; $has = $null -ne $m.PSObject.Properties['id'] -and $null -ne $m.id
  if($what -ceq 'notifications/cancelled'){ foreach($n in @($script:wait.Keys)){ $w = $script:wait[$n]; if((J $w.id) -ceq (J $p.requestId)){ $script:wait.Remove($n); Drop ($w.f + '.ask'); Drop ($w.f + '.ans') } } }
  if(-not $has -or $what -eq ''){ return }
  switch -CaseSensitive ($what){
    'ping' { Ok $m.id '{}' }
    'initialize' {
      $s = Spec; $c = $p.clientInfo; $nm = [string]$c.title; if($nm -eq ''){ $nm = [string]$c.name }; $nm = $nm -replace '[\x00-\x1f]', ' '; $script:who = $nm.Substring(0, [Math]::Min(60, $nm.Length))
      $v = [string]$p.protocolVersion; if($Known -cnotcontains $v){ $v = $Known[0] }
      $ver = [string]$s.version; if($ver -eq ''){ $ver = '1' }
      Ok $m.id ('{"protocolVersion":' + (J $v) + ',"capabilities":{"tools":{}},"serverInfo":' + (J @{ name = $s.name; title = $s.title; version = $ver }) + ',"instructions":' + (J $s.instructions) + '}')
    }
    'tools/list' { $s = Spec; Ok $m.id ('{"tools":' + (J $s.tools) + '}') }
    'tools/call' { $s = Spec; if(@($s.tools | ForEach-Object { $_.name }) -cnotcontains [string]$p.name){ No $m.id (-32602) ('모르는 도구예요: ' + [string]$p.name) } else { Ask $m.id $line } }
    default { No $m.id (-32601) ('모르는 부탁이에요: ' + $what) }
  }
}

$in = New-Object System.IO.StreamReader ([Console]::OpenStandardInput()), $Enc
$read = $in.ReadLineAsync()
while($true){
  if(-not $read.Wait(40)){ Tick; continue }
  $line = $read.Result; if($null -eq $line){ break }   # 부른 쪽이 닫음 → 기다리던 것까지 같이 끝
  $read = $in.ReadLineAsync(); $line = $line.Trim([char]0xFEFF, ' ', "`t", "`r"); if($line -eq ''){ continue }
  try { $m = ConvertFrom-Json -InputObject $line } catch { No $null (-32700) 'JSON 이 아니에요'; continue }
  $many = $line.StartsWith('[')
  foreach($x in @($m)){ try { Take $x $(if($many){ J $x } else { $line }) } catch { try { if($null -ne $x.id){ No $x.id (-32603) $_.Exception.Message } } catch {} } }   # 하나가 잘못돼도 연결은 살아 있게
}
foreach($n in @($script:wait.Keys)){ Drop ($script:wait[$n].f + '.ask'); Drop ($script:wait[$n].f + '.ans') }
