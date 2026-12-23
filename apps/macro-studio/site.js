/* 매크로 설계소 — 웹 첫 화면: 프로그램 받기 + 도움말. 만드는 일은 모두 프로그램 안에서 (H).
   zip 을 만드는 코드는 만들기 화면(studio.html)에만 있음 → 받기를 누를 때 숨은 틀로 열어 deskZip() 을 부름. 밖으로 보내는 것 없음 */
const VER = '2026.12.24-2';   // app.js 의 APP_VERSION 과 같게 (site_test 가 봄)
const $ = id => document.getElementById(id), WIN = /Windows/.test(navigator.userAgent);
const HERE = location.origin + location.pathname.replace(/index\.html$/, '');

let toastT = 0;
function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 5000); }
function save(name, data, type) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([data], { type })); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
async function copy(t, done) { try { await navigator.clipboard.writeText(t); toast(done); } catch { prompt('길게 눌러 복사하세요', t); } }

/* ---------- 이 브라우저에 만들어 둔 작업방 (예전 웹 화면의 것) ---------- */
const kept = () => { try { return localStorage.getItem('macro-studio') || ''; } catch { return ''; } };
function rooms() { try { return JSON.parse(kept()).loops.filter(l => Array.isArray(l.steps) && l.steps.length).length; } catch { return 0; } }

/* ---------- 프로그램 받기 ---------- */
const frame = () => new Promise((done, no) => {
  const f = document.createElement('iframe'); f.hidden = true; f.title = '프로그램 파일 모으기'; f.onload = () => done(f); f.onerror = () => no(new Error('화면을 못 열었어요')); f.src = 'studio.html?v=' + VER; document.body.append(f);
});
let busy = false;
async function get() {
  if (busy) return; busy = true; const b = $('get'), was = b.textContent; b.disabled = true; b.textContent = '파일 모으는 중…'; let f = null;
  try {
    f = await frame(); if (typeof f.contentWindow.deskZip !== 'function') throw new Error('새로 고침한 뒤 다시 눌러 주세요');
    save('macro-studio-app.zip', await f.contentWindow.deskZip(), 'application/zip');
    toast('macro-studio-app.zip을 받았어요. 압축을 풀고 MacroStudio.pyw를 두 번 누르세요');
  } catch (e) { toast('프로그램 파일을 모으지 못했어요: ' + e.message); } finally { if (f) f.remove(); busy = false; b.disabled = false; b.textContent = was; }
}

/* ---------- 폰·맥: PC로 주소 보내기 ---------- */
async function send() { if (navigator.share) { try { await navigator.share({ title: '매크로 설계소', url: HERE }); return; } catch (e) { if (e.name === 'AbortError') return; } } copy(HERE, '주소를 복사했어요. 메신저의 나에게 보내기 등으로 PC에서 여세요'); }

/* ---------- 위쪽 알림: 프로그램의 [새 판 확인] · 예전 공유 링크 ---------- */
function note(html, on) { const n = $('note'); n.innerHTML = html; n.hidden = false; const b = n.querySelector('button'); if (b && on) b.onclick = on; }
function notes() {
  const m = /[?&]have=([0-9.\-]{1,20})(?:&|$)/.exec(location.search);
  if (m) note(m[1] === VER ? `<p>✔ <b>지금 쓰는 프로그램이 최신이에요</b> (${VER}). 이 창은 닫아도 돼요.</p>`
    : `<p><b>새 판이 있어요</b> · 지금 ${m[1]} → 새 판 ${VER}</p><ol><li>프로그램을 닫아요</li><li>새 판을 받아 압축을 풀고, <b>macro-studio</b> 폴더를 지금 쓰는 폴더 위에 끌어다 놓아요 → "파일 바꾸기"</li><li>다시 열어요. 작업방·이미지·설정은 그대로예요</li></ol><button type="button" class="main">새 판 받기</button>`, get);
  if (location.hash.startsWith('#share=')) { const link = location.href; note('<p><b>공유받은 매크로 링크예요</b></p><p>PC 프로그램에서 열어요. [더 보기] → [📁 불러오기 · 백업 · 공유] → <b>붙여넣어 불러오기</b>에 이 링크를 넣으세요. 프로그램이 없으면 먼저 받으세요.</p><button type="button" class="main">링크 복사</button>', () => copy(link, '링크를 복사했어요. 프로그램에 붙여넣으세요')); }
}

/* ---------- 시작 ---------- */
$('ver').textContent = VER; $('get').onclick = get; $('send').onclick = send;
$('it-url').textContent = 'https://github.com/' + (location.hostname.split('.')[0] || '') + '/' + (location.pathname.split('/')[1] || '');
$('it-copy').onclick = () => copy($('it').innerText.trim(), '글을 복사했어요');
if (!WIN) { $('send').hidden = false; $('send').className = 'main'; $('get').className = 'sub'; $('get').textContent = '이 기기에 받아 두기'; $('get-note').textContent = '윈도우 PC에서 쓰는 프로그램이에요. PC에서 이 주소를 열어 받으세요.'; document.querySelector('.get').prepend($('send')); }
{ const n = rooms(), p = $('mine');
  if (n) {
    p.innerHTML = WIN ? `이 브라우저에 만들어 둔 작업방 ${n}개도 프로그램에 같이 담겨요. <button type="button">파일로만 받기</button>` : `이 기기에서 만들어 둔 작업방이 ${n}개 있어요. <button type="button">파일로 받기</button> → PC 프로그램의 [불러오기]에서 여세요.`;
    p.hidden = false; p.querySelector('button').onclick = () => { save('macro-studio-backup.json', kept(), 'application/json'); toast('작업방을 파일로 받았어요. 프로그램의 [더 보기] → [불러오기]에서 여세요'); };
  } }
notes(); addEventListener('hashchange', notes);
