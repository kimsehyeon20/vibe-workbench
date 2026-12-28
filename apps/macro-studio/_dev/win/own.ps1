# 개발용(V): 파이썬이 없는 PC 를 흉내 내고, 사용자가 받는 zip 을 탐색기가 푸는 방식으로 풀어 묶음을 확인함.  powershell -STA -File _dev\win\own.ps1 -Dir <pack.mjs own 의 출력 폴더>
# - 깔린 파이썬을 숨기므로(폴더 이름을 바꿈) 쓰고 있는 PC 에서는 돌리지 말 것 (GitHub 의 빌린 윈도우용)
param([string]$Dir)
$ErrorActionPreference = 'Stop'; $script:pass = 0; $script:fail = 0; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
function Ok($c, [string]$m){ if($c){ $script:pass++; Write-Host ('  ✔ ' + $m) } else { $script:fail++; Write-Host ('✗ ' + $m) } }
Write-Host '① 깔린 파이썬 숨기기'
foreach($n in 1..12){
  $c = @(Get-Command py, python, python3, pythonw -CommandType Application -ErrorAction SilentlyContinue | Where-Object { $_.Source -notmatch 'WindowsApps' }) | Select-Object -First 1; if(-not $c){ break }
  Write-Host ('  숨김: ' + $c.Source); Rename-Item -LiteralPath $c.Source -NewName ((Split-Path -Leaf $c.Source) + '.hidden')
}
Ok (-not $c) '이 PC 에서 파이썬을 못 찾음'
Write-Host '② 인터넷에서 받은 표시를 붙이고 탐색기로 풀기'
$sh = New-Object -ComObject Shell.Application
function Unpack([string]$zip, [string]$to){   # 탐색기의 [압축 풀기]와 같은 길 (표시도 파일마다 따라옴). 같은 이름은 덮음
  Set-Content -LiteralPath $zip -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3"; Add-Type -AssemblyName System.IO.Compression.FileSystem
  $z = [System.IO.Compression.ZipFile]::OpenRead($zip); $names = @($z.Entries | Where-Object { $_.Name -ne '' } | ForEach-Object { $_.FullName }); $z.Dispose(); $t = [Diagnostics.Stopwatch]::StartNew()
  $sh.NameSpace($to).CopyHere($sh.NameSpace($zip).Items(), 0x614)
  $miss = $names; while($miss.Count -and $t.Elapsed.TotalSeconds -lt 420){ Start-Sleep 2; $miss = @($miss | Where-Object { -not [System.IO.File]::Exists((Join-Path $to $_.Replace('/', '\'))) }) }; Start-Sleep 2
  Ok ($miss.Count -eq 0) ("풀림: " + (Split-Path -Leaf $zip) + " · 파일 $($names.Count)개 · $([int]$t.Elapsed.TotalSeconds)초" + $(if($miss.Count){ ' · 빠진 것 ' + $miss[0] } else { '' }))
}
$app = Join-Path $Dir 'macro-studio'; $own = Join-Path $app 'program\python\python.exe'; Unpack (Join-Path $Dir 'macro-studio-app.zip') $Dir
Write-Host ('  표시: ' + [bool](Get-Item -LiteralPath $own -Stream Zone.Identifier -ErrorAction SilentlyContinue)); $s = Get-AuthenticodeSignature -LiteralPath $own; Ok ($s.Status -eq 'Valid' -and $s.SignerCertificate.Subject -match 'Python Software Foundation') ('파이썬의 서명: ' + $s.Status + ' · ' + $s.SignerCertificate.Subject)
Write-Host '③ 부품이 다 불러와지고 움직이나'
$ErrorActionPreference = 'Continue'; $f = Join-Path $Dir 'parts.py'
[System.IO.File]::WriteAllText($f, @'
import sys, time, os
sys.stdout.reconfigure(encoding='utf-8')
bad = 0
def ok(c, m):
    global bad
    bad += 0 if c else 1; print(('  ✔ ' if c else '✗ ') + m, flush=True)
for m in 'pyautogui keyboard pyperclip pygetwindow uiautomation PIL.ImageGrab numpy cv2 win32com.client pythoncom win32clipboard win32gui winocr winrt.windows.media.ocr comtypes.client'.split():
    t = time.time()
    try: __import__(m); ok(time.time() - t < 40, '%s (%.1f초)' % (m, time.time() - t))
    except BaseException as e: ok(False, m + ' ' + repr(e)[:200])
import cv2, numpy as np, pyautogui
a = np.random.default_rng(7).integers(0, 255, (300, 400, 3), dtype=np.uint8); r = cv2.matchTemplate(a, a[120:160, 200:260], cv2.TM_SQDIFF); ok(cv2.minMaxLoc(r)[2] == (200, 120), '그림 찾기 ' + str(cv2.minMaxLoc(r)[2]))
p = os.path.join(sys.argv[1], '한글 이름.png'); n, b = cv2.imencode('.png', a); b.tofile(p); ok(np.array_equal(cv2.imdecode(np.fromfile(p, np.uint8), 1), a), 'PNG 쓰고 읽기')
s = pyautogui.screenshot(); ok(s.size[0] > 600, '화면 찍기 ' + str(s.size))
from winrt.windows.media.ocr import OcrEngine; print('  글자 읽기에 쓸 수 있는 말: ' + ', '.join(x.language_tag for x in OcrEngine.available_recognizer_languages))
import ssl; ok(len(ssl.create_default_context().get_ca_certs()) > 5, '윈도우의 인증서를 씀 ' + str(len(ssl.create_default_context().get_ca_certs())))
home = os.path.dirname(sys.executable).lower(); ok(all(x.lower().startswith(home) for x in sys.path), '이 폴더 안의 것만 씀'); ok('anthropic' not in sys.modules and __import__('importlib.util').util.find_spec('anthropic') is None, 'AI 부품은 아직 없음')
sys.exit(1 if bad else 0)
'@, (New-Object System.Text.UTF8Encoding $false))
& $own $f $Dir; Ok ($LASTEXITCODE -eq 0) '부품 확인'
& $own (Join-Path (Split-Path -Parent $PSScriptRoot) 'win_py_test.py') $app; Ok ($LASTEXITCODE -eq 0) '프로그램의 윈도우 부분 시험 (같이 든 파이썬으로)'
foreach($x in 'workspace.json', 'backup'){ $x = Join-Path $app ('program\' + $x); if(Test-Path -LiteralPath $x){ Remove-Item -LiteralPath $x -Recurse } }
Write-Host '④ AI 연결 부품을 덮어 더하기'
Unpack (Join-Path $Dir 'macro-studio-ai.zip') $Dir
$a = & $own -X utf8 -c "import time; t = time.time(); import anthropic; c = anthropic.Anthropic(api_key='x', base_url='http://127.0.0.1:9', max_retries=0); c.messages; print('anthropic', anthropic.__version__, round(time.time() - t, 1), '초'); import re; exec('try: c.messages.create(model=\'m\', max_tokens=1, messages=[dict(role=\'user\', content=\'x\')])\nexcept anthropic.APIConnectionError as e: print(\'connects\')')"; Ok ("$a" -match 'anthropic \d' -and "$a" -match 'connects') ('AI 부품: ' + $a)
Write-Host "같이 든 파이썬 시험: $($script:pass) 통과 / $($script:fail) 실패"; exit $(if($script:fail){ 1 } else { 0 })
