// 매크로 설계소를 배포할 모양으로 조립 (package.json 의 build → 저장소의 scripts/build-site.mjs 가 부름).
//   node pyrt/build.mjs              앱 파일을 dist/ 로 옮기고, 묶음 둘(pyrt/python.zip · pyrt/ai.zip)을 더함
//   node pyrt/build.mjs --pack f [ai]  묶음 하나만 f 로 (시험용)
//   node pyrt/build.mjs --pin      lock.json 의 이름·판으로 주소와 지문을 다시 적음 (판을 올릴 때. lock.json 의 id 와 site.js 의 PY 도 같이 올릴 것)
// 파이썬 묶음(python) = 파이썬이 없는 PC 도 한 번에 쓰게: 파이썬(파이썬 재단이 NuGet 에 올린 정식판) + 파이썬 매크로가 쓰는 부품(PyPI).
// AI 연결 부품(ai) = 공식 anthropic 부품과 그것이 쓰는 것. 따로 받아 덮으면 program/python/ai 에 들어가고, 그 폴더만 지우면 빠짐.
//   작은 파일이 3,800개라 압축 풀기가 오래 걸려서, 순수 파이썬 부품은 parts.zip 하나로(파이썬은 zip 안의 부품도 바로 읽음), .pyd 가 든 부품만 폴더로.
// - 큰 파일은 저장소에 안 넣고 조립할 때 공식 배포처에서 받음. 모두 lock.json 의 지문(sha256)과 같아야 씀 — 다르면 멈춤.
// - 압축된 덩어리를 풀지 않고 그대로 옮겨 담음 → 어디서 조립해도 한 글자까지 같은 zip (out.sha256). 그래서 지난번에 배포해 둔 것도 지문만 같으면 다시 씀.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), app = path.join(here, '..'), LOCK = path.join(here, 'lock.json'), lock = JSON.parse(fs.readFileSync(LOCK, 'utf8'));
const CACHE = path.join(os.homedir(), '.cache', 'macro-studio-pyrt'), sha = b => createHash('sha256').update(b).digest('hex');
export const TOP = 'macro-studio/program/python/', ID = lock.id, SITE = 'Lib/site-packages/';

/* ---------- 받기 ---------- */
function curl(url, to) { execFileSync('curl', ['-fsSL', '--proto', '=https', '--retry', '4', '--retry-all-errors', '--connect-timeout', '20', '--max-time', '300', '-o', to, url], { stdio: ['ignore', 'ignore', 'inherit'] }); }
function fetchAs(url, want, name = path.basename(url)) {   // 지문이 같을 때만. 받아 둔 것이 있으면 그것
  const f = path.join(CACHE, want || 'new-' + name); fs.mkdirSync(CACHE, { recursive: true });
  if (want && fs.existsSync(f)) { const b = fs.readFileSync(f); if (sha(b) === want) return b; fs.rmSync(f); }
  const t = f + '.' + process.pid; try { curl(url, t); const b = fs.readFileSync(t); if (want && sha(b) !== want) throw new Error(`지문이 달라요: ${name}\n  적어 둔 것 ${want}\n  받은 것   ${sha(b)}`); if (want) fs.renameSync(t, f); return b; } finally { fs.rmSync(t, { force: true }); }
}

/* ---------- 읽기: zip(목록에서, 압축된 그대로) · tar.gz ---------- */
export function zipList(b) {
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new Error('zip 이 아니에요');
  const out = []; let p = b.readUInt32LE(e + 16);
  for (let n = b.readUInt16LE(e + 10); n > 0; n--) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('zip 목록이 깨졌어요');
    const [flag, method, time, date, crc, csize, size, nl, xl, cl, at] = [b.readUInt16LE(p + 8), b.readUInt16LE(p + 10), b.readUInt16LE(p + 12), b.readUInt16LE(p + 14), b.readUInt32LE(p + 16), b.readUInt32LE(p + 20), b.readUInt32LE(p + 24), b.readUInt16LE(p + 28), b.readUInt16LE(p + 30), b.readUInt16LE(p + 32), b.readUInt32LE(p + 42)];
    const name = b.toString('utf8', p + 46, p + 46 + nl), s = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
    if (flag & 1 || ![0, 8].includes(method)) throw new Error('못 다루는 압축: ' + name);
    if (!name.endsWith('/')) out.push({ name: name.replace(/\\/g, '/'), method, time, date, crc, size, raw: b.subarray(s, s + csize) }); p += 46 + nl + xl + cl;
  }
  return out;
}
export const plain = f => (f.method ? zlib.inflateRawSync(f.raw) : f.raw);
function tarList(gz) {
  const b = zlib.gunzipSync(gz), out = []; let p = 0, long = '';
  while (p + 512 <= b.length && b[p]) {
    const s = (a, n) => b.toString('utf8', p + a, p + a + n).replace(/\0[\s\S]*$/, ''), size = parseInt(s(124, 12).trim() || '0', 8), type = s(156, 1), data = b.subarray(p + 512, p + 512 + size);
    if (type === 'L') long = data.toString('utf8').replace(/\0+$/, ''); else { if (type === '0' || type === '') out.push(made(long || (s(345, 155) ? s(345, 155) + '/' : '') + s(0, 100), data)); long = ''; }
    p += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}
const made = (name, data, date = 0x5c21) => ({ name, method: 0, time: 0, date, crc: zlib.crc32(data), size: data.length, raw: data });

/* ---------- 담을 것만 ---------- */
const NO_PY = /^(include|libs|Lib\/(site-packages|ensurepip|idlelib|turtledemo|tkinter|test|venv|pydoc_data|unittest\/test)|Lib\/turtle\.py$|DLLs\/(_test|_ctypes_test|xx))/;
const NO_PART = /(^|\/)(tests?|testing\/tests|demos?|Demos|__pycache__)\/|\.(pyi|lib|a|h|chm|pdb|pyx|pxd|c|f90)$|\.dist-info\/(RECORD|INSTALLER|WHEEL|REQUESTED|direct_url\.json)$|\.dist-info\/sboms\//;
const ONLY = {   // 부품마다 더 뺄 것: 매크로가 안 쓰는 큰 덩어리
  'opencv-python-headless': n => !/opencv_videoio_ffmpeg|^cv2\/LICENSE/.test(n),   // 동영상 부품. 사용권 글은 dist-info 에 있음
  numpy: n => !/^numpy\/(f2py|_core\/(include|lib)|random\/(lib|_examples))\//.test(n),
  pillow: n => !/_avif\./.test(n),
  pywin32: n => /^(win32|win32com|pywin32_system32|pywin32-[^/]*\.dist-info)\/|^(pywin32\.pth|pythoncom\.py)$/.test(n) && !/^win32com\/HTML\/|^win32\/(Demos|test|scripts)\//i.test(n),
};
function partFiles(p, b) {
  if (p.url.endsWith('.whl')) return zipList(b).filter(f => !NO_PART.test(f.name) && (!ONLY[p.name] || ONLY[p.name](f.name))).map(f => {
    const m = /^[^/]+\.data\/(purelib|platlib)\/(.+)$/.exec(f.name); if (/^[^/]+\.data\//.test(f.name) && !m) return null; return { ...f, name: SITE + (m ? m[2] : f.name) }; }).filter(Boolean);
  // 바퀴(wheel)가 없는 순수 파이썬 부품: 원본 묶음에서 모듈 폴더와 사용권만
  const mod = p.name.toLowerCase(), info = `${SITE}${p.name}-${p.version}.dist-info/`, out = [];
  for (const f of tarList(b)) { const n = f.name.replace(/^[^/]+\//, '').replace(/^src\//, ''); if (n.startsWith(mod + '/') && n.endsWith('.py')) out.push({ ...f, name: SITE + n }); else if (n === 'PKG-INFO') out.push({ ...f, name: info + 'METADATA' }); else if (/^(LICENSE|COPYING|AUTHORS)[^/]*$/i.test(n)) out.push({ ...f, name: info + n }); }
  if (!out.some(f => f.name === `${SITE}${mod}/__init__.py`)) throw new Error('모듈을 못 찾음: ' + p.name); return out;
}
const PTH = 'Lib\r\nDLLs\r\nLib\\site-packages\r\nai\r\nai\\parts.zip\r\nimport site\r\n';   // 이 폴더 안의 것만 씀: PC 에 깔린 다른 파이썬의 부품·환경 변수와 안 섞임. ai 는 없으면 지나감
const from = L => ['', '모두 공식 배포처에서 받은 그대로이고, 안 쓰는 것(시험·개발용 파일, 동영상 부품)만 뺐어요. 받은 곳과 지문(SHA-256):', '', ...L.flatMap(p => [`${p.name} ${p.version} — ${p.license}`, `  ${p.url}`, `  ${p.sha256}`]), ''];
const text = (name, L) => made(name, Buffer.from('\ufeff' + L.join('\r\n') + '\r\n'));

/* ---------- 묶기 ---------- */
export function zipWrite(files) {
  const L = [], C = []; let at = 0;
  for (const f of files) {
    const n = Buffer.from(f.name), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4);
    for (const [h, o] of [[l, 4], [c, 6]]) { h.writeUInt16LE(20, o); h.writeUInt16LE(0x0800, o + 2); h.writeUInt16LE(f.method, o + 4); h.writeUInt16LE(f.time, o + 6); h.writeUInt16LE(f.date, o + 8); h.writeUInt32LE(f.crc >>> 0, o + 10); h.writeUInt32LE(f.raw.length, o + 14); h.writeUInt32LE(f.size, o + 18); h.writeUInt16LE(n.length, o + 22); }
    c.writeUInt32LE(at, 42); L.push(l, n, f.raw); C.push(c, n); at += 30 + n.length + f.raw.length;
  }
  const cd = Buffer.concat(C), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...L, cd, e]);
}
function tidy(files, top) {   // 이름 순으로, 겹치는 것 없이
  const seen = new Map(); for (const f of files) { const k = f.name.toLowerCase(); if (seen.has(k)) { if (seen.get(k).crc === f.crc) continue; throw new Error('같은 파일이 둘: ' + f.name); } if (/[^\x20-\x7e]|\.\.|^\/|:/.test(f.name)) throw new Error('이상한 이름: ' + f.name); seen.set(k, f); }
  return zipWrite([...seen.values()].sort((a, b) => (a.name < b.name ? -1 : 1)).map(f => ({ ...f, name: top + f.name })));
}
const MAKE = {
  python() {
    const py = zipList(fetchAs(lock.python.url, lock.python.sha256)).filter(f => f.name.startsWith('tools/')).map(f => ({ ...f, name: f.name.slice(6) })).filter(f => !NO_PY.test(f.name));
    const dll = py.map(f => /^python(3\d+)\.dll$/.exec(f.name)).find(Boolean), note = ['매크로 설계소에 같이 든 파이썬이에요. PC 에 설치된 것이 아니라 이 폴더에만 있고, 지우려면 이 python 폴더만 지우면 돼요.', '(지워도 프로그램은 STUDIO.bat 으로 열려요. 파이썬 매크로만 PC 에 깔린 파이썬을 찾아요.)', ...from([lock.python, ...lock.parts]), '사용권 글: 파이썬 = LICENSE.txt, 부품 = Lib\\site-packages\\<부품>.dist-info'];
    return tidy([...py, made(`python${dll[1]}._pth`, Buffer.from(PTH)), text('README.txt', note), made('pack.txt', Buffer.from(lock.id)), ...lock.parts.flatMap(p => partFiles(p, fetchAs(p.url, p.sha256)))], TOP);
  },
  ai() {
    const zip = [], out = [];
    for (const p of lock.ai) { const F = partFiles(p, fetchAs(p.url, p.sha256)).map(f => ({ ...f, name: f.name.slice(SITE.length) })), bin = F.some(f => f.name.endsWith('.pyd')); for (const f of F) (bin && !/\.dist-info\//.test(f.name) ? out : zip).push(f); }
    const note = ['파이썬 매크로의 [🤖 AI에게 묻기]가 쓰는 공식 anthropic 부품이에요. 이 ai 폴더만 지우면 빠져요.', '(없어도 AI 기능은 돼요. 그때는 파이썬 기본 기능으로 같은 요청을 보내요.)', ...from(lock.ai), '사용권 글: parts.zip 안의 <부품>.dist-info'];
    return tidy([...out, made('parts.zip', tidy(zip, '')), text('README.txt', note)], TOP + 'ai/');
  },
};
export function pack(kind = 'python') {
  const { sha256 } = lock.out[kind], f = path.join(CACHE, sha256); if (fs.existsSync(f)) { const b = fs.readFileSync(f); if (sha(b) === sha256) return b; }
  const [o, r] = (process.env.GITHUB_REPOSITORY || '').split('/');   // 배포할 때: 지난번에 올려 둔 것이 같은 것이면 그것 (공식 배포처가 잠깐 안 돼도 배포가 안 멈추게)
  if (o && r) try { const b = fetchAs(`https://${o}.github.io/${r}/apps/macro-studio/pyrt/${kind}.zip`, sha256); console.log(`  ${kind}.zip: 지난번 배포와 같은 것`); return b; } catch { console.log(`  ${kind}.zip: 새로 조립`); }
  const b = MAKE[kind](); if (sha(b) !== sha256) throw new Error(`조립한 ${kind}.zip 의 지문이 달라요\n  적어 둔 것 ${sha256}\n  지금     ${sha(b)}`);
  fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(f, b); return b;
}

/* ---------- 판 올리기: 이름·판만 고치고 --pin ---------- */
function pin() {
  const get = u => JSON.parse(execFileSync('curl', ['-fsSL', '--retry', '3', u], { encoding: 'utf8', maxBuffer: 1e8 }));
  const py = lock.python; py.url = `https://api.nuget.org/v3-flatcontainer/python/${py.version}/python.${py.version}.nupkg`; py.sha256 = sha(fetchAs(py.url, ''));
  const tag = 'cp' + py.version.split('.').slice(0, 2).join('');
  for (const p of [...lock.parts, ...lock.ai]) {
    const U = get(`https://pypi.org/pypi/${p.name}/${p.version}/json`).urls, w = [x => x.includes(`-${tag}-${tag}-win_amd64.whl`), x => /-abi3-win_amd64\.whl$/.test(x), x => x.endsWith('-none-any.whl'), x => x.endsWith('.tar.gz')].map(t => U.find(x => t(x.filename))).find(Boolean);
    if (!w) throw new Error('받을 것이 없음: ' + p.name); p.url = w.url; p.sha256 = w.digests.sha256;
  }
for (const k of Object.keys(MAKE)) { const b = MAKE[k](); lock.out[k] = { sha256: sha(b), size: b.length, files: zipList(b).length }; console.log(`${k}.zip ${(b.length / 1e6).toFixed(1)}MB · 파일 ${lock.out[k].files}개 · ${lock.out[k].sha256}`); }
  fs.writeFileSync(LOCK, JSON.stringify(lock, null, 1) + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [k, to, kind] = process.argv.slice(2);
  if (k === '--pin') pin(); else if (k === '--pack') { fs.mkdirSync(path.dirname(path.resolve(to)), { recursive: true }); fs.writeFileSync(to, pack(kind)); }
  else {
    const dist = path.join(app, 'dist'), Z = Object.keys(MAKE).map(n => [n, pack(n)]); fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist);
    for (const n of fs.readdirSync(app)) if (!['dist', 'node_modules', 'package.json', 'package-lock.json'].includes(n)) fs.cpSync(path.join(app, n), path.join(dist, n), { recursive: true });
    for (const [n, b] of Z) { fs.writeFileSync(path.join(dist, 'pyrt', n + '.zip'), b); console.log(`  pyrt/${n}.zip ${(b.length / 1e6).toFixed(1)}MB`); }
  }
}
