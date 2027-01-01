// 개발용(배포와 무관): 가짜 화면 요소 나무(fake_uia.cs·fake_uia.py)에서 생성된 웹 찾기(PowerShell·파이썬)와 녹화기 C# 를 실행하는 공용 도구.
// 나무 = [[부모, id, 종류, 이름, x, y, w, h, flags], ...] — 창은 부모 "" (먼저 넣은 창이 맨 위). flags: disabled offscreen lazy password noscroll pane badscroll dead raw aid=… fw=Chrome
// at_test(녹화한 자리)·offset_test(누른 자리 보정)가 같이 씀. 도구가 없으면 그 언어는 건너뜀(tools() 로 확인).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const here = path.dirname(new URL(import.meta.url).pathname);
export const PS_WEB_FNS = ['HomeName', 'HomeNo', 'HomeWin', 'HomeStill', 'HomeKey', 'HomeHit', 'WebTopWindow', 'InWin', 'InRow', 'RowWhy', 'RowOnly', 'WebRoot', 'WebPop', 'WebGeo', 'OffAt', 'TabName', 'WebTypes', 'WebKind', 'WebNum', 'WebSettle', 'WebSpot', 'WebScroll', 'WebWhy', 'WebAt', 'AlikeKey', 'AlikeScore', 'WebAlike', 'WebAtPoint', 'WebOrder', 'NearWhy', 'WebBlind', 'FindWeb', 'WebHas', 'ReadWeb', 'Half', 'NumStr', 'SetVar', 'ReadPut'];

const runs = (cmd, args) => { try { return spawnSync(cmd, args, { encoding: 'utf8' }).status === 0; } catch { return false; } };
export function tools() {
  return {
    py: ['python3', 'python'].find(p => runs(p, ['-c', '1'])) || null,
    pwsh: [process.env.PWSH, 'pwsh'].filter(Boolean).find(p => runs(p, ['-NoProfile', '-Command', '1'])) || null,
    cs: runs('mcs', ['--version']) && runs('mono', ['--version']),
  };
}

/* 생성된 PS 에서 함수 하나: 첫 줄이 "{" 로 끝나면(뒤 주석 빼고) 맨 앞 "}" 줄까지, 아니면 그 한 줄. 생성 PS 는 줄 끝이 CRLF */
export function psFn(ps, name) {
  const lines = ps.split(/\r?\n/), i = lines.findIndex(x => x.startsWith('function ' + name + '(') || x.startsWith('function ' + name + ' '));
  if (i < 0) return '';
  if (!/\{\s*$/.test(lines[i].replace(/\s+#.*$/, ''))) return lines[i];
  const j = lines.findIndex((x, k) => k > i && /^}/.test(x));
  return j < 0 ? '' : lines.slice(i, j + 1).join('\n');
}
/* 생성된 PS 안의 옆 글자 찾기 C#(McNear) 글자 그대로 (D14). 옆 글자로 찾는 동작이 없으면 '' */
export function psNearCs(ps) { const m = /\$nearCs = @'\r?\n([\s\S]*?)\r?\n'@/.exec(ps); return m ? m[1].replace(/\r/g, '') : ''; }
/* 생성된 PS 안의 '웹 페이지 안에서만 찾기' C#(McPage) 글자 그대로 (J0) */
export function psPageCs(ps) { const m = /\$pageCs = @'\r?\n([\s\S]*?)\r?\n'@/.exec(ps); return m ? m[1].replace(/\r/g, '') : ''; }
/* 생성된 파이썬에서 웹 찾기 함수 묶음(_web_top ~ find_web 끝, 글자 읽기(D13)가 있으면 read_put 끝까지 + 숫자 뽑기) */
export function pyWebBlock(py) {
  const a = py.indexOf("_web_zone = ['page']"), endMark = '_last_err[0] = "nowin" if no_win else "notfound"; return None';
  let b = py.indexOf('\n', py.indexOf(endMark, a)), num = '';
  const r = /\ndef read_put\([^\n]*\n(?: [^\n]*\n)+/.exec(py.slice(b)), n = /^def num_str\([^\n]*\r?\n(?: [^\n]*\n)+/m.exec(py);
  if (r) { b += r.index + r[0].length - 1; num = n ? ((/^def half\(.*\r?\n/m.exec(py) || [''])[0]) + n[0] : ''; }
  const cl = /\ndef _cell_look\([^\n]*\n(?: [^\n]*\n)+/.exec(py.slice(b)); if (cl) b += cl.index + cl[0].length - 1;   // 표 칸 누르기 (Z1)
  const h = /\ndef web_has\([^\n]*\n(?: [^\n]*\n)+/.exec(py.slice(b)); if (h) b += h.index + h[0].length - 1;   // 조건: 웹 요소가 있나 (D21)
  if (py.slice(0, a).includes('_web_el = [None]')) num = '_web_el = [None]\n' + num;   // 값 넣기(D19)가 있을 때
  if (py.slice(0, a).includes('_web_many = [False]')) num = '_web_many = [False]\n' + num;   // 다른 방법으로 찾기(D20)가 있을 때
  const hm = /^_home = \[None\];[\s\S]*?^def home_hit\([^\n]*\n(?: [^\n]*\n)+/m.exec(py); if (hm) num = 'import sys\n' + hm[0] + num;   // 🏠 녹화한 창에서만 (Y3)
  return a > 0 && b > a ? num + py.slice(a, b) + '\n' : '';
}

export const qPs = s => "'" + String(s).replace(/'/g, "''") + "'";
export const qCs = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
export const psTree = (nodes, focus) => ['[FakeUia]::Reset()', ...nodes.map(n => `[FakeUia]::Add(${n.map((v, i) => (i >= 4 && i <= 7 ? v : qPs(v))).join(', ')})`), `[FakeUia]::SetFocus(${qPs(focus)})`].join('; ');
export const csTree = (nodes, focus) => ['FakeUia.Reset();', ...nodes.map(n => `FakeUia.Add(${n.map((v, i) => (i >= 4 && i <= 7 ? v : qCs(v))).join(', ')});`), `FakeUia.SetFocus(${qCs(focus)});`].join(' ');

/* 파이썬: g = 웹 찾기 함수가 든 이름 공간, build(nodes, focus) = 나무 만들기. code 가 print 한 줄들을 돌려줌 */
export function runPy(out, py, PY, code, tag = 'py') {
  const fns = path.join(out, tag + '_fns.py'), run = path.join(out, tag + '_run.py');
  fs.writeFileSync(fns, pyWebBlock(PY));
  fs.writeFileSync(run, [
    'import json, re, sys, time',
    'sys.dont_write_bytecode = True   # _dev 에 __pycache__ 를 안 남김',
    'sys.path.insert(0, sys.argv[1])',
    'import fake_uia',
    'LOG = []',
    "g = {'_uia': fake_uia, '_last_err': [''], '_find_ex': [False], 're': re, 'V': {}, 'control': lambda: None, 'time': fake_uia.clock, '_Restart': type('_Restart', (Exception,), {}), 'run_log': lambda m: LOG.append(m)}",   // _find_ex: 생성 파일 맨 위에 있는 '마지막 찾기가 예외였나' (D8)
    "exec(open(sys.argv[2], encoding='utf-8').read(), g)",
    "def build(nodes, focus): fake_uia.build({'nodes': nodes, 'focus': focus})",
    code,
  ].join('\n'));
  const r = spawnSync(py, [run, here, fns], { encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 28 });
  return { out: r.stdout || '', err: r.stderr || '', status: r.status };
}

/* 가짜 UIA + 매크로 안의 C#(옆 글자 찾기·웹 페이지 가르기)을 한 묶음으로 (첫 줄 = using) */
export function psFakeCs(PS) {
  const parts = [psNearCs(PS), psPageCs(PS)].filter(Boolean), nl = parts.length ? parts[0].indexOf('\n') : 0;
  return '#define OWN_GEOM\n' + (parts.length ? parts[0].slice(0, nl).replace(/using System; using System\.Collections\.Generic; /, '') + '\n' : '') + fs.readFileSync(path.join(here, 'fake_uia.cs'), 'utf8') + parts.map(x => '\n' + x.slice(x.indexOf('\n') + 1)).join('');
}

/* PowerShell: 가짜 UIA(Add-Type) + 생성된 웹 찾기 함수 + lines */
export function runPs(out, pwsh, PS, lines, tag = 'ps') {
  const fake = path.join(out, tag + '_fake_uia_own.cs'), nearOnly = psNearCs(PS);
  fs.writeFileSync(fake, psFakeCs(PS));
  const script = [
    "$ErrorActionPreference = 'Stop'",
    `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${qPs(fake)}))`,
    '$script:uiaReady = $true; $script:lastErr = ""',
    'function Pump {}', 'function WaitMs($ms) { [FakeUia]::Pass([int]$ms) }', '$script:LOG = @()', 'function RunLog($m){ $script:LOG += $m }', 'function FailShot(){}', 'function RunEnd($w){}', 'function RunDie($e){}',
    'function WebNow { return [FakeUia]::Now() }',   // 시계는 가짜 (WaitMs 가 돌림)
    '$script:movedAt = -100000; $script:webOff = 0; $script:webGray = 0; $script:webShown = $false; $script:webNear = ""; $script:nearReady = $' + (nearOnly ? 'true' : 'false') + '; $webZone = "page"; $webRow = $null; $script:NOPAGE = "[쪽 없음]"; $script:ONLYWIN = "[창에만]"',   // 생성 파일의 웹 찾기 머리에서 정하는 값 (D16)
    '$script:homeAt = $null; $script:homeWhy = ""; $script:homeLax = @{}; $script:actAt = -100000; $script:webText = ""; $script:webCell = $false; $script:MacroVars = @{}',   // 글자 읽기 (D13)
    "function Fmt($r){ if($null -eq $r){ 'NONE' } else { (@($r) | ForEach-Object { '' + $_ }) -join ',' } }",
    ...PS_WEB_FNS.map(n => psFn(PS, n)),
    ...lines,
  ].join('\n');
  const sp = path.join(out, tag + '.ps1');
  fs.writeFileSync(sp, '\ufeff' + script);
  const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 28 });
  return { out: r.stdout || '', err: (r.stderr || '') + (r.status ? ' (끝 코드 ' + r.status + ')' : ''), status: r.status };
}

/* 녹화기 C#: REC_CS + 가짜 UIA + 시험 클래스(body) 를 C# 5 로 컴파일해 mono 로 실행. cases = [[키, C# 식(문자열을 돌려줌)], ...] */
export function runCs(out, REC_CS, body, cases, tag = 'cs') {
  const recCs = path.join(out, tag + '_rec.cs'), drv = path.join(out, tag + '_driver.cs'), exe = path.join(out, tag + '_driver.exe');
  fs.writeFileSync(recCs, REC_CS);
  fs.writeFileSync(drv, [
    'using System;', 'using System.Collections.Generic;',
    'public static class Drv {',
    body,
    ...cases.map(([k, code]) => `  static string C_${k}() { ${code} }`),
    '  public static void Main() {',
    '    Console.OutputEncoding = new System.Text.UTF8Encoding(false);',
    ...cases.map(([k]) => `    try { Console.WriteLine("${k} " + C_${k}()); } catch (Exception e) { Console.WriteLine("${k} ERR " + e.GetType().Name + ": " + e.Message); }`),
    '  }',
    '}',
  ].join('\n'));
  const c = spawnSync('mcs', ['-langversion:5', '-nowarn:0168,0169,0414,0219,0649', '-out:' + exe, '-r:WindowsBase.dll', '-r:System.Windows.Forms.dll', '-r:System.Drawing.dll',
    recCs, path.join(here, 'fake_uia.cs'), drv], { encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 28 });
  if (c.status !== 0) return { compiled: false, err: (c.stdout + c.stderr).split('\n').filter(x => /error/.test(x)).slice(0, 5).join(' | '), got: {} };
  const r = spawnSync('mono', [exe], { encoding: 'utf8', timeout: 240000, maxBuffer: 1 << 28 });
  const got = {};
  (r.stdout || '').split(/\r?\n/).forEach(x => { const m = x.replace(/^\ufeff/, '').match(/^(\w+) (.*)$/); if (m) got[m[1]] = m[2]; });
  return { compiled: true, err: r.stderr || '', got };
}
/* 녹화기 C# 에서 화면 요소(UI Automation)를 안 쓰는 부분만 (RecCore·한글·가리킨 대상의 말과 JSON) — 단위 시험용. NearLabel·ReadWay 는 값만 든 작은 클래스라 같이 */
const FAKE_VIEW = `public static class McWin { public static List<McTop> Fake = new List<McTop>(); public static List<McTop> All() { return Fake; } public static string Print(McTop t) { return "00000000"; } public static void Begin() { } public static void Bind(string a, string i, IntPtr h) { } public static string Flat(string t) { return (t ?? "").Trim().ToLowerInvariant(); } public static string Bare(string t) { return Flat(t); } }
public static class McView { public static string Say(string u) { return u; } public static bool Ours(string t) { return false; } public static bool IsWeb(string a) { return a == "msedge"; } public static string Clean(string u) { return u; } public static void Read(List<McTop> l, int ms) { } public static McTop One(McTop w, int ms) { return w; } public static McTop Front() { foreach (McTop w in McWin.Fake) if (!w.Min) return w; return null; } }`;
export function recCoreCs(CS) {
  const cut = CS.indexOf('// 화면 요소(UI Automation) 읽기');
  return (cut > 0 ? CS.slice(0, cut) + (CS.match(/^public class (NearLabel|ReadWay|McTop|McBase) .*$/gm) || []).join('\n') + '\n' + FAKE_VIEW : CS).replace(/^using System\.Windows\.Automation;\n/m, '');
}
/* 출력 줄 "키 값" → {키: 값} */
export function keyed(text) {
  const got = {};
  text.split(/\r?\n/).forEach(x => { const m = x.replace(/^\ufeff/, '').match(/^([\w-]+) (.*)$/); if (m) got[m[1]] = m[2]; });
  return got;
}
/* 창 목록(McWin)을 시험이 정하는 것으로 바꿈: 찾는 규칙(Flat·Find)은 진짜 그대로 */
const FAKE_WIN = `public static class McWin {
  public static List<McTop> Wins = new List<McTop>(); public static List<string> Log = new List<string>();
  public static void Set(int h, string t, string a, bool min, bool up) { McTop w = new McTop(); w.H = new IntPtr(h); w.Title = t; w.App = a; w.Min = min; w.Up = up; w.W = 800; w.Ht = 600; Wins.Add(w); }
/*FIND*/
  static McTop At(IntPtr h) { return Wins.Find(delegate (McTop w) { return w.H == h; }); }
  public static List<McTop> All() { List<McTop> o = new List<McTop>(); foreach (McTop w in Wins) { McTop v = new McTop(); v.H = w.H; v.Title = w.Title; v.App = w.App; v.Min = w.Min; v.Up = w.Up; v.X = w.X; v.Y = w.Y; v.W = w.W; v.Ht = w.Ht; v.Max = w.Max; v.Cls = w.Cls; v.Url = w.Url; o.Add(v); } return o; }
  public static bool Up(IntPtr h) { McTop w = At(h); w.Min = false; Wins.Remove(w); Wins.Insert(0, w); Log.Add("up " + NAMES[h.ToInt32()]); return true; }
  public static int Place(IntPtr h, bool max, int x, int y, int w, int ht) { Log.Add("place " + (max ? 1 : 0) + " " + x + " " + y + " " + w + " " + ht); return 1; }
  public static string Title(IntPtr h) { McTop w = At(h); return w == null ? "" : w.Title; }
  // 🏠 녹화한 창에서만 (Y3): 앞 창 = 내려가 있지 않은 첫 창(NoFront 면 바탕화면). 덮은 창은 시험이 정함. 규칙(Same·Home·Hard)은 진짜 그대로
  public static bool NoFront; public static int Over = 0, Con9 = -1;
  public static McTop Now() { return NoFront ? null : Wins.Find(delegate (McTop w) { return !w.Min; }); }
  public static McTop Now(IntPtr h) { return At(h); }
  // 🪟🪟 이름이 같은 창 둘 (Z2-D): 막고 있는 창의 제목·띄운 창은 시험이 정함
  public static Dictionary<int, string> POP = new Dictionary<int, string>(); public static Dictionary<int, int> KID = new Dictionary<int, int>();
  static string Pop(IntPtr h) { string s; return POP.TryGetValue(h.ToInt32(), out s) ? s : ""; }
  static bool Kin3(IntPtr f, IntPtr h) { int o; return KID.TryGetValue(f.ToInt32(), out o) && o == h.ToInt32(); }
  public static void Down(IntPtr h) { At(h).Min = true; Log.Add("down " + NAMES[h.ToInt32()]); }
  public static string StuckBy = ""; public static string Stuck(int x, int y) { return StuckBy; }
  public static IntPtr Cover(int x, int y) { return new IntPtr(Over); }
  public static bool Drop(IntPtr c) { if (c.ToInt32() != Con9) return false; Over = 0; Log.Add("drop"); return true; }
  public static void Clear() { foreach (McTop w in Wins) w.Min = true; Log.Add("clear"); }
  public static Dictionary<int, string> NAMES = new Dictionary<int, string>();
  // 🪟 창을 따라가는 자리 (P2): 안쪽 네모·배율·큰 칸·가려졌나를 시험이 정함. 계산(Near·Spot·Fit)은 진짜 그대로
  public static Dictionary<int, int[]> BOX = new Dictionary<int, int[]>(), PART = new Dictionary<int, int[]>(); public static Dictionary<int, string> CLS = new Dictionary<int, string>(); public static Dictionary<int, int> DPIS = new Dictionary<int, int>(); public static List<int> Under = new List<int>();
  public static int[] Box(IntPtr h) { int[] r; if (BOX.TryGetValue(h.ToInt32(), out r)) return r; McTop w = At(h); return new int[] { w.X, w.Y, w.W, w.Ht }; }
  public static int Dpi(IntPtr h) { int d; return DPIS.TryGetValue(h.ToInt32(), out d) ? d : 96; }
  public static int[] Part(IntPtr h, string cls) { string c; return CLS.TryGetValue(h.ToInt32(), out c) && c == cls ? PART[h.ToInt32()] : null; }
  public static bool Here(IntPtr h, int x, int y) { return !Under.Contains(h.ToInt32()) || Wins[0].H == h; }
  public static McBase Base(IntPtr root, int x, int y) { McTop w = At(root); if (w == null) return null; McBase b = new McBase(); b.App = w.App; b.Title = w.Title; int[] r = Box(root); b.R = new int[] { Dpi(root), r[0], r[1], r[2], r[3] }; int k = root.ToInt32(); if (CLS.ContainsKey(k)) { b.In = CLS[k]; b.P = PART[k]; } return b; }
}`;
export const swapWin = cs => cs.replace(/\/\/ WIN-BEGIN[\s\S]*?\/\/ WIN-END/, m => FAKE_WIN.replace('/*FIND*/', () => m.slice(m.indexOf('  public static string Flat('), m.indexOf('  static bool Front('))));
