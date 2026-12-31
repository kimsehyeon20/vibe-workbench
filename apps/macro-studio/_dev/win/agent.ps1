# 개발용(X1): 진짜 윈도우에서 🔌 AI 에이전트 연결(MCP). run.ps1 이 human.ps1 다음에 불러 씀. 에이전트 노릇은 agent.mjs, 여기서는 사람이 할 일(켜기·허락)
function Foc(){   # 앞 창 · 글쇠가 가 있는 것부터 맨 바깥 창까지
  $s = @(); try { $c = $AE::FocusedElement; $wk = [System.Windows.Automation.TreeWalker]::ControlViewWalker; while($c -and $s.Count -lt 40 -and -not [System.Windows.Automation.Automation]::Compare($c, $AE::RootElement)){ $s += ($c.Current.ControlType.ProgrammaticName.Replace('ControlType.', '') + " '" + $c.Current.Name + "' " + $c.Current.ClassName + ' pid ' + $c.Current.ProcessId); $c = $wk.GetParent($c) } } catch { $s += '(' + $_.Exception.Message + ')' }
  $k = @($s | Select-Object -First 1) + @($s | Select-Object -Last 1); return ("앞 창 '" + (Front) + "' · 글쇠 " + ($k -join ' … ') + ' (' + $s.Count + '층)') }
function Has([string]$name){ foreach($w in $AE::RootElement.FindAll($TS::Children, $all)){ if($w.Current.ClassName -like 'Chrome_WidgetWin_*'){ $h = @($w.FindAll($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $name))) | ForEach-Object { $_.Current.ControlType.ProgrammaticName + $(if($_.Current.IsOffscreen){ '(화면 밖)' }) + ' ' + $_.Current.BoundingRectangle }); Write-Host ("  ['$name'] '" + $w.Current.Name + "' " + $w.Current.BoundingRectangle + ' · 모두 ' + $w.FindAll($TS::Descendants, $all).Count + '개 → ' + $(if($h.Count){ $h -join ' / ' } else { '없음' })) } } }
function AgentRun([string]$n, [scriptblock]$while){
  foreach($f in 'agent-real.txt', 'agent-wait.txt', 'agent-done.txt'){ $f = Join-Path $Out $f; if(Test-Path -LiteralPath $f){ Remove-Item -LiteralPath $f } }
  $log = Join-Path $Out "agent-$n.log"; $a = Start-Process -FilePath (Get-Command node).Source -ArgumentList ('"' + (Join-Path $PSScriptRoot 'agent.mjs') + '"'), ('"' + $agCmd + '"'), ('"' + $Out + '"'), $n -PassThru -WindowStyle Minimized -RedirectStandardOutput $log -RedirectStandardError ($log + '.err')
  if($while){ & $while }; [void](Until { Test-Path -LiteralPath (Join-Path $Out 'agent-done.txt') } 240); Start-Sleep 1; if(-not $a.HasExited){ & taskkill /PID $a.Id /T /F 2>$null | Out-Null }
  $t = [System.IO.File]::ReadAllText($log, $utf8); Write-Host $t; $e = [System.IO.File]::ReadAllText($log + '.err', $utf8); if($e){ Write-Host "  [에이전트 오류] $e" }
  $good = [regex]::Matches($t, '(?m)^  ✔').Count; $no = [regex]::Matches($t, '(?m)^✗').Count; $script:pass += $good; $script:fail += $no; Ok ($good -gt 3 -and (Test-Path -LiteralPath (Join-Path $Out 'agent-done.txt'))) "에이전트가 할 일을 마침 ($good 됨 · $no 안 됨)"
}
try {
  Write-Host '④-14 🔌 AI 에이전트 연결(MCP): 창을 보고 → 작업방을 만들고 → 틀린 곳을 고쳐 → 사람이 허락하면 진짜로'
  $ed = NewEdge (([Uri](Join-Path $PSScriptRoot 'edit.html')).AbsoluteUri) '고치기 시험*'; Ok $ed '일할 화면을 새 창으로'; [void](Until { Seen (Id $ed 'add') } 30); Mid (Id $ed 'rf'); [System.Windows.Forms.Clipboard]::SetText('비밀값'); [Hand]::Hold(0x11, 0x56); Start-Sleep 1
  $w = Win '매크로 설계소'; $g = $w.Current.BoundingRectangle; try { $w.SetFocus() } catch {}; Ok (Push '🔌*') '[🔌 AI 에이전트 연결]'
  $x = Until { Part (Win '매크로 설계소') '*Codex 에서 부탁하기*' 'TabItem' } 10; Ok $x '둘째 칸 [Claude Code · Codex 에서 부탁하기]'; $o = $null; if($x.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$o)){ $o.Invoke() } elseif($x.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern, [ref]$o)){ $o.Select() } else { Mid $x }
  Ok (Push '연결 켜기') '[연결 켜기]'; $e = Until { $y = Id (Win '매크로 설계소') 'agt-cmd'; if($y -and (Val $y)){ $y } } 15; Ok $e '붙여넣을 글이 나옴'; $cmd = Val $e; Write-Host "  $cmd"; Shot 'agent-on'
  Ok (Test-Path -LiteralPath (Join-Path $App 'program\agent\on.txt')) '켜졌다는 표시'; $agCmd = Join-Path $Out 'agent-cmd.txt'; [System.IO.File]::WriteAllText($agCmd, $cmd, $utf8); $x = Id (Win '매크로 설계소') 'agent-close'; if($x){ Inv $x }
  AgentRun '1' {
    $t9 = [DateTime]::Now.AddSeconds(200); $was = ''; while([DateTime]::Now -lt $t9 -and -not (Test-Path -LiteralPath (Join-Path $Out 'agent-real.txt')) -and -not (Test-Path -LiteralPath (Join-Path $Out 'agent-done.txt'))){ $x = Foc; if($x -ne $was){ $was = $x; Write-Host ('  ' + [DateTime]::Now.ToString('HH:mm:ss.f') + ' ' + $x) }; Start-Sleep -Milliseconds 500 }
    if(Test-Path -LiteralPath (Join-Path $Out 'agent-done.txt')){ Tail ([string](Ws).loops[-1].folder) 40; Has '성명' }
    if(Test-Path -LiteralPath (Join-Path $Out 'agent-real.txt')){
      $b = Until { $q = Win '매크로 설계소'; if($q){ Part $q '*허락하고 실행' 'Button' } } 30; Ok $b '진짜 실행 전에 허락을 묻는 창이 뜸'; Ok (Until { [string](Front) -eq '매크로 설계소' } 5) ("묻는 창이 맨 앞으로 (맨 앞: '" + (Front) + "')"); Shot 'agent-ask'
      if($b){ $t = (Names (Win '매크로 설계소') 'Claude Code|에이전트$|2 인사팀') -join ' / '; Ok ($t -match 'Claude Code' -and $t -match '2 인사팀') "누가 무엇을 넣는지 보여 줌: $t"; Inv $b } } }
  function Log1(){ return ((@((Id $ed 'log').Current.Name) + @((Id $ed 'log').FindAll($TS::Descendants, $all) | ForEach-Object { $_.Current.Name })) -join '') }
  Write-Host "  [가려진 채로 읽으면] $(Log1)"; if(Get-Command Raise -ErrorAction SilentlyContinue){ Raise $ed } else { try { $ed.SetFocus() } catch {} }; Start-Sleep 1; Write-Host "  [앞으로 꺼내 읽으면] $(Log1)"
  $x = Until { $y = (@((Id $ed 'log').Current.Name) + @((Id $ed 'log').FindAll($TS::Descendants, $all) | ForEach-Object { $_.Current.Name })) -join ''; if($y -match '1건'){ $y } } 10; Ok ($x -like '*담은 것 에이전트/2 인사팀/1200/비밀값/1/둘째 줄 |*') "화면에 담긴 것: $x"; Shot 'agent-did'
  $rm = (Ws).loops[-1]; Ok ($rm.name -eq '에이전트가 만든 것' -and @($rm.steps).Count -eq 7) ('작업방에 저장됨: ' + $rm.name + ' · ' + @($rm.steps).Count); Ok (@(Get-ChildItem -LiteralPath (Join-Path $App 'program\agent')).Count -eq 1) '쪽지가 안 남음'
  if(-not $agOne){
  Write-Host '④-15 프로그램이 꺼져 있을 때 에이전트가 부르면'
  (Win '매크로 설계소').GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).Close(); Ok (Until { -not (Win '매크로 설계소') } 20) '프로그램을 닫음'; Start-Sleep 3
  AgentRun '2' $null; Ok (Until { Win '매크로 설계소' } 10) '창이 다시 떠 있음'; Shot 'agent-back'
  }
} catch { Ok $false ('시험이 멈춤: ' + $_.Exception.Message + ' @' + $_.InvocationInfo.ScriptLineNumber); Shot 'stop' }
