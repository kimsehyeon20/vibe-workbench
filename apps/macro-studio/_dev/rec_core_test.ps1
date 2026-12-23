# 개발용(배포와 무관): 녹화기 핵심(RecCore·한글 조합) 단위 시험. 사용: pwsh -File rec_core_test.ps1 <rec_core.cs 경로> (check.mjs 가 만듦)
param([string]$cs = (Join-Path $PSScriptRoot 'rec_core.cs'))
Add-Type -TypeDefinition (Get-Content -Raw -Encoding UTF8 $cs)
$pass = 0; $fails = @()
function Check($n, $c, $info = ''){ if($c){ $script:pass++ } else { $script:fails += $n; "  FAIL $n $info" } }
# --- 한글 조합 ---
function HJ([string]$keys){ $h = New-Object Hangul; foreach($ch in $keys.ToCharArray()){ if($ch -eq '<'){ $h.Backspace() } elseif($ch -eq ' '){ $h.Other(' ') } else { $sh = [char]::IsUpper($ch); $h.Jamo([Hangul]::KeyJamo($ch, $sh)) } }; $h.End(); return $h.Text }
function HC([string]$keys){ $h = New-Object Hangul; foreach($ch in $keys.ToCharArray()){ if($ch -eq '<'){ $h.Backspace() } elseif($ch -eq ' '){ $h.Other(' ') } else { $sh = [char]::IsUpper($ch); $h.Jamo([Hangul]::KeyJamo($ch, $sh)) } }; return $h.Text }
Check 'annyeong' ((HJ 'dkssudgktpdy') -eq '안녕하세요') (HJ 'dkssudgktpdy')
Check 'ganada' ((HJ 'rkskek') -eq '가나다') (HJ 'rkskek')
Check 'dalk' ((HJ 'ekfr') -eq '닭') (HJ 'ekfr')
Check 'dalgi' ((HJ 'ekfrl') -eq '달기') (HJ 'ekfrl')
Check 'gwa' ((HJ 'rhk') -eq '과') (HJ 'rhk')
Check 'wi' ((HJ 'dnl') -eq '위') (HJ 'dnl')
Check 'kka' ((HJ 'Rk') -eq '까') (HJ 'Rk')
Check 'yae' ((HJ 'dO') -eq '얘') (HJ 'dO')
Check 'bs jamo' ((HC 'rkr<') -eq '가') (HC 'rkr<')
Check 'bs vowel' ((HC 'rk<') -eq 'ㄱ') (HC 'rk<')
Check 'bs all' ((HC 'rk<<') -eq '') (HC 'rk<<')
Check 'bs committed' ((HC 'rkskek<<') -eq '가나' -and (HC 'rkskek<<<') -eq '가') (HC 'rkskek<<<')
Check 'bs moved jong' ((HC 'ekfrl<') -eq '달ㄱ') (HC 'ekfrl<')
Check 'space' ((HJ 'dkssud gktpdy') -eq '안녕 하세요') (HJ 'dkssud gktpdy')
Check 'lone cho' ((HJ 'rr') -eq 'ㄱㄱ') (HJ 'rr')
Check 'lone vowel' ((HJ 'k') -eq 'ㅏ') (HJ 'k')
Check 'gaps' ((HJ 'rkqt') -eq '값') (HJ 'rkqt')
Check 'gapsi' ((HJ 'rkqtdl') -eq '값이') (HJ 'rkqtdl')
Check 'ssak' ((HJ 'Tkr') -eq '싹') (HJ 'Tkr')
Check 'euisa' ((HJ 'dmltk') -eq '의사') (HJ 'dmltk')
# --- 녹화 → 동작 ---
$c = New-Object RecCore
function K($t, $vk, $sh = $false, $ctrl = $false, $alt = $false, $win = $false, $han = $false, $pw = $false){ $c.KeyPress([long]$t, $vk, $sh, $ctrl, $alt, $win, $false, $han, $pw) }
function T($t0, [string]$keys, $han){ $t = $t0; foreach($ch in $keys.ToCharArray()){ $vk = [int][char]::ToUpperInvariant($ch); if($ch -eq ' '){ $vk = 0x20 }; K $t $vk ([char]::IsUpper($ch)) $false $false $false $han; $t += 80 }; return $t }
$tg = New-Object RecTarget; $tg.Name = '로그인'; $tg.CType = 'button'; $tg.Nth = 1; $tg.Count = 1; $tg.App = 'chrome'; $tg.DX = 30; $tg.DY = -5   # 누른 자리 − 가운데 (D1)
$c.MouseClick(1000, 1080, 500, 400, 'left', $tg)
Check 'webclick' ($c.Steps[0].Type -eq 'webclick' -and $c.Steps[0].Target.Name -eq '로그인')
$c.MouseClick(1250, 1300, 501, 401, 'left', $tg)
Check 'double merge' ($c.Steps.Count -eq 1 -and $c.Steps[0].Double)
$null = T 3000 'dkssud' $true
Check 'wait before text' ($c.Steps[1].Type -eq 'wait' -and $c.Steps[1].Sec -eq 1.0) ("" + $c.Steps[1].Type + " " + $c.Steps[1].Sec)
Check 'live text' ($c.Steps[2].Type -eq 'text' -and $c.Steps[2].Text -eq '안녕')
K 3600 0x0D
Check 'enter ends text' ($c.Steps[3].Preset -eq 'enter' -and $c.Steps[2].Text -eq '안녕')
K 3700 0x43 $false $true
Check 'ctrl+c preset' ($c.Steps[4].Preset -eq 'copy' -and $c.Steps[4].Chords[0][0] -eq 0x11)
K 3800 0x4E $true $true
Check 'ctrl+shift+n custom' ($c.Steps[5].Preset -eq 'custom' -and $c.Steps[5].Combo -eq 'Ctrl+Shift+N')
K 3900 0x28; K 4000 0x28; K 4100 0x28
Check 'down x3 merged' ($c.Steps.Count -eq 7 -and $c.Steps[6].Combo -eq 'Down, Down, Down' -and $c.Steps[6].Chords.Count -eq 3) $c.Steps[6].Combo
$t = T 4200 'Hello World' $false
Check 'english' ($c.Steps[7].Text -eq 'Hello World') $c.Steps[7].Text
K $t 0x08; K ($t + 80) 0x08
Check 'bs in english' ($c.Steps[7].Text -eq 'Hello Wor') $c.Steps[7].Text
K ($t + 200) 0x31 $true
Check 'shift digit' ($c.Steps[7].Text -eq 'Hello Wor!') $c.Steps[7].Text
# 스크롤: 처음엔 이동 + 스크롤, 이어서 합침
$c.MouseWheel(9000, 800, 600, -3); $c.MouseWheel(9200, 805, 600, -2)
$n = $c.Steps.Count
Check 'scroll merged' ($c.Steps[$n - 1].Type -eq 'scroll' -and $c.Steps[$n - 1].Amount -eq 5 -and $c.Steps[$n - 2].Type -eq 'move' -and $c.Steps[$n - 3].Type -eq 'wait') ("" + $c.Steps[$n - 3].Type)
# 웹 요소 앞의 긴 쉼(10.8초) → 짧은 대기 1.5초는 남기고 나머지 9.3초만 '다시 찾기'로 (D2: 옛 화면의 같은 이름 단추를 바로 누르지 않게)
$tg2 = New-Object RecTarget; $tg2.Name = '다음'; $tg2.CType = 'link'; $tg2.Nth = 2
$c.MouseClick(20000, 20100, 300, 300, 'left', $tg2)
$n = $c.Steps.Count
Check 'wait absorbed' ($c.Steps[$n - 1].Type -eq 'webclick' -and $c.Steps[$n - 2].Type -eq 'wait' -and $c.Steps[$n - 2].Sec -eq 1.5 -and $c.Steps[$n - 1].Retries -eq 18 -and $c.Steps[$n - 1].RecWait -eq 9.5) ("" + $c.Steps[$n - 2].Type + " " + $c.Steps[$n - 2].Sec + " retries " + $c.Steps[$n - 1].Retries + " recWait " + $c.Steps[$n - 1].RecWait)
# 이름 없는 곳 / 몇 번째 모름 → 좌표 클릭
$tg3 = New-Object RecTarget; $tg3.Name = '확인'; $tg3.Nth = 0
$c.MouseClick(20500, 20550, 10, 10, 'left', $tg3)
Check 'nth unknown -> click' ($c.Steps[$c.Steps.Count - 1].Type -eq 'click' -and $null -ne $c.Steps[$c.Steps.Count - 1].Target)
$c.MouseDrag(21000, 21400, 100, 100, 300, 200)
Check 'drag' ($c.Steps[$c.Steps.Count - 1].Type -eq 'drag' -and $c.Steps[$c.Steps.Count - 1].X2 -eq 300)
# 비밀번호 칸
$c.KeyPress(22000, 0x41, $false, $false, $false, $false, $false, $false, $true); $c.KeyPress(22100, 0x42, $false, $false, $false, $false, $false, $false, $true)
$last = $c.Steps[$c.Steps.Count - 1]
Check 'password' ($last.Type -eq 'text' -and $last.Text -eq '{비밀번호}' -and $last.SecretVar -eq '비밀번호' -and $c.NeedPasswordVar)
K 22200 0x09
# 두 번째 비밀번호 칸 → {비밀번호2}. 비밀번호 칸인지 모름(UI Automation 오류·시간 초과) → {입력값} (글자는 기록 안 함)
$c.KeyPress(22210, 0x43, $false, $false, $false, $false, $false, $false, $true)
Check 'password 2' ($c.Steps[$c.Steps.Count - 1].Text -eq '{비밀번호2}' -and $c.Steps[$c.Steps.Count - 1].SecretVar -eq '비밀번호2')
K 22220 0x09
$c.KeyPress(22230, 0x44, $false, $false, $false, $false, $false, $false, $false, $true); $c.KeyPress(22240, 0x45, $false, $false, $false, $false, $false, $false, $false, $true)
$c.KeyPress(22245, 0x08, $false, $false, $false, $false, $false, $false, $false, $true)
$u = $c.Steps[$c.Steps.Count - 1]
Check 'unknown -> not recorded' ($u.Type -eq 'text' -and $u.Text -eq '{입력값}' -and $u.SecretVar -eq '입력값' -and $u.Note -like '*확인하지 못해*') ($u.Text + ' / ' + $u.Note)
K 22250 0x09
$c.KeyPress(22260, 0x46, $false, $false, $false, $false, $false, $false, $false, $false)
Check 'known not password -> recorded' ($c.Steps[$c.Steps.Count - 1].Text -eq 'f' -and $c.Steps[$c.Steps.Count - 1].SecretVar -eq '')
K 22270 0x09
# Alt 만
$c.LoneModifier(22300, 0x12)
Check 'lone alt' ($c.Steps[$c.Steps.Count - 1].Combo -eq 'Alt')
# 중간에 끼워 녹화
$before = $c.Steps.Count
$c.ContinueAfter(0)
$c.KeyPress(30000, 0x74, $false, $false, $false, $false, $false, $false, $false)
Check 'insert after 0' ($c.Steps[1].Preset -eq 'refresh' -and $c.Steps.Count -eq $before + 1)
# JSON
$json = $c.ToJson('녹화 시험', 1920, 1080)
$o = $json | ConvertFrom-Json
Check 'json kind' ($o.kind -eq 'macro-studio-design' -and $o.recorded -eq $true -and $o.loop.steps.Count -eq $c.Steps.Count)
Check 'json webclick' (($o.loop.steps | Where-Object { $_.type -eq 'webclick' } | Select-Object -First 1).atX -eq 500)
$wc = @($o.loop.steps | Where-Object { $_.type -eq 'webclick' })
Check 'json rec count' ($wc[0].rec.count -eq 1 -and $wc[0].rec.nth -eq 1 -and @($wc | Where-Object { $null -eq $_.rec.count }).Count -eq 0)   # 같은 이름 개수: 재생의 "녹화한 자리" 대체는 1개일 때만
Check 'json dx dy' ($wc[0].dx -eq 30 -and $wc[0].dy -eq -5 -and $wc[0].rec.dx -eq 30 -and $wc[0].rec.dy -eq -5) ("" + $wc[0].dx + "," + $wc[0].dy + " rec " + $wc[0].rec.dx + "," + $wc[0].rec.dy)   # 동작·rec 둘 다 (앱은 같으면 요소 안으로 자름)
$ck = @($o.loop.steps | Where-Object { $_.type -eq 'click' -and $null -ne $_.rec })
Check 'json click rec dx' ($ck.Count -eq 0 -or @($ck | Where-Object { $null -eq $_.rec.dx -or $null -eq $_.rec.dy }).Count -eq 0)   # 좌표 클릭의 rec 에도 (웹 요소로 바꿀 때 가져감)
Check 'json vars' (@($o.loop.vars).Count -eq 0 -and @($o.loop.steps | Where-Object { $_.type -eq 'text' -and $_.text -eq '{비밀번호2}' }).Count -eq 1 -and @($o.loop.steps | Where-Object { $_.text -eq '{입력값}' }).Count -eq 1)
Check 'json no secret letters' ($json -notmatch '"text":"(ab|c|de|d)"') $json
Check 'json escape' (([RecCore]::J("a`"b\c`n")) -eq '"a\"b\\c\n"')
$c2 = New-Object RecCore; $tgp = New-Object RecTarget; $tgp.Name = '검색'; $tgp.Padded = $true; $tgp.Nth = 1; $c2.MouseClick(1, 2, 3, 4, 'right', $tgp)
$o2 = $c2.ToJson('x', 1, 1) | ConvertFrom-Json
Check 'padded -> has' ($o2.loop.steps[0].match -eq 'has' -and $o2.loop.steps[0].button -eq 'right')
# --- D2: 녹화한 대기 접기 ---
function WT($t){ $s = @($t.Steps); ($s | ForEach-Object { if($_.Type -eq 'wait'){ 'w' + $_.Sec } elseif($_.Type -eq 'webclick'){ 'c' + $_.Retries + '/' + $_.RecWait } else { $_.Type.Substring(0, 1) } }) -join ' ' }
function TG($name, $ct){ $x = New-Object RecTarget; $x.Name = $name; $x.CType = $ct; $x.Nth = 1; $x.Count = 1; return $x }
$c3 = New-Object RecCore
$c3.MouseClick(1000, 1050, 100, 100, 'left', (TG '저장' 'button'))
$c3.MouseClick(4050, 4100, 200, 200, 'left', (TG '확인' 'button'))   # (a) 3초 쉼 → 대기 1.5 + 나머지 1.5초는 다시 찾기(최소 8번)
Check 'fold 3s' ((WT $c3) -eq 'c8/0 w1.5 c8/1.5') (WT $c3)
$c3.MouseClick(7100, 7150, 200, 200, 'left', (TG '확인' 'button'))   # (b) 같은 이름·종류가 또 → 접지 않음(옛 화면에 그대로 있으니 기다린 만큼 그대로)
Check 'same name not folded' ((WT $c3) -eq 'c8/0 w1.5 c8/1.5 w2.5 c8/0') (WT $c3)
$c3.MouseClick(10200, 10250, 200, 200, 'left', (TG '확인' 'link'))   # 이름이 같아도 종류가 다르면 접음
$c3.MouseClick(13300, 13350, 200, 200, 'left', (TG 'OK' 'button')); $c3.MouseClick(16400, 16450, 200, 200, 'left', (TG 'ok' 'button'))   # 대소문자만 다름 = 같은 이름
Check 'same name: kind, case' ((WT $c3) -eq 'c8/0 w1.5 c8/1.5 w2.5 c8/0 w1.5 c8/1.5 w1.5 c8/1.5 w2.5 c8/0') (WT $c3)
$tz = TG '확인' 'button'; $tz.Nth = 0; $c3.MouseClick(19500, 19550, 50, 50, 'left', $tz)   # 몇 번째 모름 → 좌표 클릭(이름은 기억)
$c3.MouseClick(22600, 22650, 50, 50, 'left', (TG '확인' 'button'))   # 앞이 같은 이름 좌표 클릭이어도 접지 않음(더 안전한 쪽)
Check 'same name after coord click' ((WT $c3).EndsWith('w2.5 c w2.5 c8/0')) (WT $c3)
$c3.MouseClick(62650, 62700, 300, 300, 'left', (TG '저장' 'button'))   # (c) 40초 → 30초로 자름: 대기 1.5 + 다시 찾기 28.5초
$c3.MouseDrag(102700, 102800, 1, 1, 2, 2)   # 웹 요소가 아니면 대기 하나로(30초 − 0.5)
Check 'cap 30s' ((WT $c3).EndsWith('w1.5 c45/28.5 w29.5 d')) (WT $c3)
# (d) F8 로 멈춘 10초는 쉰 시간에서 뺌 (작업 스레드가 늦게 처리한 멈추기 전 일도 맞게)
$c4 = New-Object RecCore
$c4.MouseClick(1000, 1050, 100, 100, 'left', (TG '저장' 'button'))
$c4.PauseClock(2000); $c4.ResumeClock(12000)
$c4.MouseDrag(13050, 13100, 1, 1, 2, 2)
Check 'pause excluded' ((WT $c4) -eq 'c8/0 w1.5 d') (WT $c4)
$c4.PauseClock(20000); $c4.MouseDrag(16100, 16150, 1, 1, 2, 2); $c4.ResumeClock(30000)   # 멈추기 전 일을 멈춘 동안 처리
$c4.MouseDrag(31150, 31200, 1, 1, 2, 2)   # 16150 → 31150 = 15초 − 멈춤 10초 = 5초
Check 'pause: late event' ((WT $c4) -eq 'c8/0 w1.5 d w2.5 d w4.5 d') (WT $c4)
$c4.PauseClock(40000); $c4.PauseClock(41000); $c4.ResumeClock(45000); $c4.ResumeClock(47000)   # 두 번 눌러도 한 구간(40~45초)
$c4.MouseDrag(48200, 48250, 1, 1, 2, 2)   # 31200 → 48200 = 17초 − 5초 = 12초
Check 'pause: double press' ((WT $c4).EndsWith('w4.5 d w11.5 d')) (WT $c4)
$c4.PauseClock(50000)   # 멈춘 채 F9 로 끝냄 → 다시 녹화(ResetClock)하면 그 멈춤은 잊어야 함(안 그러면 쉰 시간이 늘 0)
$c4.ResetClock(); $c4.MouseDrag(60000, 60050, 1, 1, 2, 2); $c4.MouseDrag(62050, 62100, 1, 1, 2, 2)
Check 'reset clears' ((WT $c4).EndsWith('w11.5 d d w1.5 d')) (WT $c4)
$c5 = New-Object RecCore; $c5.RecordWaits = $false
$c5.MouseClick(1000, 1050, 100, 100, 'left', (TG '저장' 'button')); $c5.MouseClick(9000, 9050, 100, 300, 'left', (TG '확인' 'button'))
Check 'no waits option' ((WT $c5) -eq 'c8/0 c8/0') (WT $c5)
# (e) JSON: 접은 시간 recWait (접지 않은 것엔 없음)
$o3 = $c3.ToJson('x', 1, 1) | ConvertFrom-Json
$w3 = @($o3.loop.steps | Where-Object { $_.type -eq 'webclick' })
Check 'json recWait' ($null -eq $w3[0].recWait -and $w3[1].recWait -eq 1.5 -and $null -eq $w3[2].recWait -and $w3[-1].recWait -eq 28.5 -and $w3[-1].retries -eq 45) (($w3 | ForEach-Object { '' + $_.recWait }) -join ',')
Check 'json wait sec' (@($o3.loop.steps | Where-Object { $_.type -eq 'wait' })[0].sec -eq 1.5)
# --- 🎯 가리키기 (D12): 같은 요소면 녹화한 동작과 같은 칸. 못 쓰는 자리는 까닭 한 줄 ---
function PT1($n, $ct, $nth = 1, $cnt = 1){ $p = New-Object RecPoint; $p.X = 300; $p.Y = 200; $g = New-Object RecTarget; $g.Name = $n; $g.CType = $ct; $g.Nth = $nth; $g.Count = $cnt; $g.DX = 7; $g.DY = -3; $g.App = 'chrome'; $g.Title = '결재 "가" \ 나'; $p.Target = $g; return $p }
$p = PT1 '상신 "급"' 'button' 2 3
$o = $p.Json() | ConvertFrom-Json
$cp = New-Object RecCore; $cp.MouseClick(1000, 1050, 300, 200, 'left', $p.Target)
$w = ($cp.ToJson('x', 1, 1) | ConvertFrom-Json).loop.steps[0]
Check 'point head' ($o.kind -eq 'macro-studio-target' -and $o.v -eq 1 -and $null -eq $o.act -and $null -eq $o.id -and $null -eq $o.type)
$same = @('name', 'match', 'ctype', 'win', 'nth', 'dx', 'dy', 'atX', 'atY', 'rec' | Where-Object { (ConvertTo-Json $o.$_ -Compress) -cne (ConvertTo-Json $w.$_ -Compress) })
Check 'point = recorded' ($w.type -eq 'webclick' -and $same.Count -eq 0 -and $o.name -eq '상신 "급"' -and $o.nth -eq 2 -and $o.atX -eq 300 -and $o.atY -eq 200 -and $o.rec.count -eq 3 -and $o.rec.title -eq '결재 "가" \ 나') ($same -join ',')
Check 'point text' ($p.WhyNot() -eq '' -and -not $p.Again -and $p.Text() -eq "'상신 `"급`"' 단추 · 같은 이름 3개 중 2번째" -and (PT1 '확인' 'link').Text() -eq "'확인' 링크 · 같은 이름 1개") $p.Text()
$q = New-Object RecPoint; $q.X = 5; $q.Y = 6; $q.Mine = $true; $u = New-Object RecPoint
Check 'point again: mine, unread' ($q.Again -and $q.WhyNot() -match '녹화기 창' -and $u.Again -and $u.WhyNot() -match '읽지 못했어요')
$gray = PT1 '올리기' 'button' 0 0
Check 'point again: gray' ($gray.Again -and $gray.WhyNot() -match '회색')
$nn = PT1 '' 'any' 0 0; $ln = PT1 ('가' * 61) 'button' 0 0; $pd = PT1 '조회' 'button' 0 0; $pd.Target.Padded = $true
Check 'point xy only' (-not $nn.Again -and -not $ln.Again -and -not $pd.Again -and $nn.WhyNot() -match '이름이 없는' -and $ln.WhyNot() -match '60자' -and $pd.WhyNot() -match '빈칸' -and $nn.Text() -match 'X 300, Y 200')
Check 'point 60 ok' ((PT1 ('가' * 60) 'button').WhyNot() -eq '' -and ($pd.Json() | ConvertFrom-Json).match -eq 'has')
$c.Snapshot() | Select-Object -First 3 | ForEach-Object { "   " + $_ }
# (예시 JSON 은 $json 에)
"PASS $pass / $($pass + $fails.Count)  FAIL: $($fails -join ', ')"
