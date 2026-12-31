/* 매크로 설계소 — 웹 첫 화면: 프로그램 받기 + 도움말. 만드는 일은 모두 프로그램 안에서 (H).
   zip 을 만드는 코드는 만들기 화면(studio.html)에만 있음 → 받기를 누를 때 숨은 틀로 열어 deskZip() 을 부름. 밖으로 보내는 것 없음 */
const VER = '2026.12.31-2';   // app.js 의 APP_VERSION 과 같게 (site_test 가 봄)
const PY = '3.14.11-1';   // 같이 드는 파이썬 묶음의 번호 = pyrt/lock.json 의 id (pyrt_test 가 봄)
const $ = id => document.getElementById(id), WIN = /Windows/.test(navigator.userAgent);
const HERE = location.origin + location.pathname.replace(/index\.html$/, '');

let toastT = 0;
function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 5000); }
function save(name, data, type) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob(Array.isArray(data) ? data : [data], { type })); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
async function copy(t, done) { try { await navigator.clipboard.writeText(t); toast(done); } catch { prompt('길게 눌러 복사하세요', t); } }

/* ---------- 이 브라우저에 만들어 둔 작업방 (예전 웹 화면의 것) ---------- */
const kept = () => { try { return localStorage.getItem('macro-studio') || ''; } catch { return ''; } };
function rooms() { try { return JSON.parse(kept()).loops.filter(l => Array.isArray(l.steps) && l.steps.length).length; } catch { return 0; } }

/* ---------- 프로그램 받기 ---------- */
const frame = () => new Promise((done, no) => {
  const f = document.createElement('iframe'); f.hidden = true; f.title = '프로그램 파일 모으기'; f.onload = () => done(f); f.onerror = () => no(new Error('화면을 못 열었어요')); f.src = 'studio.html?v=' + VER; document.body.append(f);
});
async function part(name, size, say) {   // 배포할 때 pyrt/build.mjs 가 조립해 둔 묶음(python · ai)을 받으며 얼마나 왔는지 알림
  const r = await fetch(`pyrt/${name}.zip?v=${PY}`); if (!r.ok || !r.body) throw new Error(`파일이 안 와요 (${r.status})`);
  const all = Number(r.headers.get('content-length')) || size, parts = [], from = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await from.read(); if (done) break; parts.push(value); n += value.length; say(`받는 중… ${Math.min(99, Math.floor(n / all * 100))}%`); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
let busy = false;
async function job(b, work) {   // 받기 단추 하나를 누른 동안: 다른 받기 단추도 잠그고, 끝나면 되돌림
  if (busy) return; busy = true; const B = document.querySelectorAll('#get, #get2, #get-ai, #get-light, #note button'), was = b.textContent;
  B.forEach(x => { x.disabled = true; }); b.textContent = '파일 모으는 중…';
  try { await work(t => { b.textContent = t; }); } catch (e) { toast('파일을 모으지 못했어요: ' + e.message); } finally { busy = false; B.forEach(x => { x.disabled = false; }); b.textContent = was; }
}
const get = (light, b = $(light ? 'get-light' : 'get')) => job(b, async say => {   // ① 프로그램 (light = 파이썬 없이 프로그램만)
  const f = await frame();
  try {
    if (typeof f.contentWindow.deskZip !== 'function') throw new Error('새로 고침한 뒤 다시 눌러 주세요');
    const name = light ? 'macro-studio-app-light.zip' : 'macro-studio-app.zip';
    save(name, await f.contentWindow.deskZip(light ? null : await part('python', 58e6, say)), 'application/zip');
    toast(`${name}을 받았어요. 압축을 풀고 STUDIO.bat을 두 번 누르세요`); if (WIN) next();
  } finally { f.remove(); }
});
function next() { const u = $('unzip'); document.querySelectorAll('#install .steps')[0].classList.add('got'); u.scrollIntoView({ block: 'center' }); }   // 받은 다음 할 일(2번)을 바로 보여 줌
const getAi = () => job($('get-ai'), async say => {   // ② AI 연결 부품만
  save('macro-studio-ai.zip', await part('ai', 7e6, say), 'application/zip');
  toast('macro-studio-ai.zip을 받았어요. 압축을 풀어 나온 macro-studio 폴더를 쓰던 폴더 위에 끌어다 놓으세요');
});

/* ---------- 폰·맥: PC로 주소 보내기 ---------- */
async function send() { if (navigator.share) { try { await navigator.share({ title: '매크로 설계소', url: HERE }); return; } catch (e) { if (e.name === 'AbortError') return; } } copy(HERE, '주소를 복사했어요. 메신저의 나에게 보내기 등으로 PC에서 여세요'); }

/* ---------- 위쪽 알림: 프로그램의 [새 판 확인] · 예전 공유 링크 ---------- */
function note(html, on) { const n = $('note'); n.innerHTML = html; n.hidden = false; const b = n.querySelector('button'); if (b && on) b.onclick = on; }
/* 접힌 칸으로 가는 줄: 그 칸을 펴고 감 */
function unfold() { const d = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (d && d.tagName === 'DETAILS') { d.open = true; d.scrollIntoView(); } }
function notes() {
  const m = /[?&]have=([0-9.\-]{1,20})(?:&|$)/.exec(location.search), py = /[?&]py=([0-9.\-]{1,20})(?:&|$)/.exec(location.search);   // py = 그 프로그램에 같이 든 파이썬 묶음의 번호
  const light = !py || py[1] === PY;   // 파이썬은 그대로 둬도 되면 가벼운 쪽으로
  if (m) note(m[1] === VER ? `<p>✔ <b>지금 쓰는 프로그램이 최신이에요</b> (${VER}). 이 창은 닫아도 돼요.</p>`
    : `<p><b>새 판이 있어요</b> · 지금 ${m[1]} → 새 판 ${VER}</p><ol><li>프로그램을 닫아요</li><li>새 판을 받아 압축을 풀고, <b>macro-studio</b> 폴더를 지금 쓰는 폴더 위에 끌어다 놓아요 → "파일 바꾸기"</li><li>다시 열어요. 작업방·이미지·설정은 그대로예요</li></ol><button type="button" class="main">새 판 받기</button><p class="small">${light && py ? '같이 든 파이썬은 바뀐 것이 없어 가벼운 파일(약 4MB)만 받아요.' : light ? '가벼운 파일(약 4MB)이에요. 파이썬까지 넣으려면 아래 [프로그램 받기]로 받아 똑같이 덮으면 돼요.' : '같이 든 파이썬도 새 판이라 함께 받아요 (약 60MB).'}</p>`, e => get(light, e.currentTarget));
  if (location.hash.startsWith('#share=')) { const link = location.href; note('<p><b>공유받은 매크로 링크예요</b></p><p>PC 프로그램에서 열어요. [더 보기] → [📁 불러오기 · 백업 · 공유] → <b>붙여넣어 불러오기</b>에 이 링크를 넣으세요. 프로그램이 없으면 먼저 받으세요.</p><button type="button" class="main">링크 복사</button>', () => copy(link, '링크를 복사했어요. 프로그램에 붙여넣으세요')); }
}

/* ---------- 시작 ---------- */
$('ver').textContent = VER; $('get').onclick = () => get(false); $('get2').onclick = e => get(false, e.currentTarget); $('get-light').onclick = () => get(true); $('get-ai').onclick = getAi; $('send').onclick = send;
const SRC = 'https://github.com/' + (location.hostname.split('.')[0] || '') + '/' + (location.pathname.split('/')[1] || ''); $('it-url').textContent = SRC; document.querySelector('.src').href = SRC;
$('it-copy').onclick = () => copy($('it').innerText.trim(), '글을 복사했어요');
if (!WIN) { $('send').hidden = false; $('send').className = 'main'; $('get').className = 'sub'; $('get').textContent = '이 기기에 받아 두기'; $('get-note').textContent = '윈도우 PC에서 쓰는 프로그램이에요. PC에서 이 주소를 열어 받으세요.'; document.querySelector('.get').prepend($('send')); }
{ const n = rooms(), p = $('mine');
  if (n) {
    p.innerHTML = WIN ? `이 브라우저에 만들어 둔 작업방 ${n}개도 프로그램에 같이 담겨요. <button type="button">파일로만 받기</button>` : `이 기기에서 만들어 둔 작업방이 ${n}개 있어요. <button type="button">파일로 받기</button> → PC 프로그램의 [불러오기]에서 여세요.`;
    p.hidden = false; p.querySelector('button').onclick = () => { save('macro-studio-backup.json', kept(), 'application/json'); toast('작업방을 파일로 받았어요. 프로그램의 [더 보기] → [불러오기]에서 여세요'); };
  } }
notes(); unfold(); addEventListener('hashchange', () => { notes(); unfold(); });
