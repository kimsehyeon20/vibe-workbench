'use strict';
/* ===== 🔗 공유 링크: 지금 작업방을 링크 하나로 보내고 받기 =====
   같은 파트 사람에게 매크로를 넘길 때 파일 대신 링크 하나(메신저·메일). 링크의 # 뒤에 압축한 설계도가 들어가서
   이 사이트 서버로는 아무것도 안 가요(# 뒤는 브라우저 밖으로 안 나감). 받은 사람이 열면 "새 작업방으로 추가할까요?".
   기본으로 변수 값은 빼고, 선택하면 입력 글자·값·경로·주소(ai.js 의 가림 대상 칸)도 비워서 보냄.
   app.js·ai.js 다음에 읽힘. app.js 는 안 고침. */

const SHARE_PREFIX = '#share=';

function shareB64url(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function shareUnB64url(t) { const s = atob(String(t).replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
async function shareDeflate(str) { const cs = new CompressionStream('deflate-raw'); const w = cs.writable.getWriter(); w.write(new TextEncoder().encode(str)); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); }
const SHARE_MAX_LINK = 300000, SHARE_MAX_JSON = 3e6;   // 링크 글자 수·풀었을 때 크기 한도 (작게 압축된 거대한 글로 탭이 멈추지 않게)
async function shareInflate(u8) {
  const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter();
  w.write(u8).catch(() => {}); w.close().catch(() => {});
  const rd = ds.readable.getReader(), parts = []; let n = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    n += value.length;
    if (n > SHARE_MAX_JSON) { try { await rd.cancel(); } catch { /* */ } throw new Error('공유 링크 내용이 너무 커요'); }
    parts.push(value);
  }
  const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return new TextDecoder().decode(all);
}

/* 보낼 설계도 만들기 (가림 선택) */
function shareDesign(l, opt = {}) {
  const d = designOf(l);
  delete d.loop.id; delete d.loop.folder;   // 받는 쪽에서 새로 정함
  if (opt.dropVarValues !== false) d.loop.vars = (d.loop.vars || []).map(v => ({ name: v.name, value: '', ...(v.secret === true ? { secret: true } : {}) }));
  let cleared = 0;
  if (opt.dropValues) {
    const spec = aiStepSpec();
    walkSteps(d.loop.steps, s => {
      [s.src, s.dst].forEach(e => { if (e && e.rec && typeof e.rec === 'object') ['title', 'read', 'url'].forEach(k => delete e.rec[k]); });   // ✋ 끌기 (Y3)
      if (s.rec && typeof s.rec === 'object') { delete s.rec.title; delete s.rec.read; delete s.rec.url; } if (s.home && typeof s.home === 'object') delete s.home.title;
      if (s.at && typeof s.at === 'object') { delete s.at.title; if (s.at.to) delete s.at.to.title; }   // 녹화한 창의 제목(문서 이름·사람 이름이 들어 있을 수 있음) · 가리킨 글자의 다른 기준 글자(옆 칸의 값일 수 있음)
      Object.entries(spec[s.type] || {}).forEach(([k, f]) => {
        if (!f.sec) return;
        const cur = aiGet(s, k);
        if (cur != null && cur !== '' && cur !== 'https://') { aiSet(s, k, k === 'url' ? 'https://' : ''); cleared++; }
      });
    });
  }
  d.shared = { at: new Date().toISOString().slice(0, 10), cleared };
  return d;
}
async function shareLink(l, opt) {
  const base = typeof deskOn === 'function' && deskOn() ? desk.site : (typeof location !== 'undefined' && location.href) ? location.href.split('#')[0] : '';
  if (!base && typeof deskOn === 'function' && deskOn()) throw new Error('이 프로그램을 받은 웹 주소를 몰라요. 설치 페이지에서 프로그램을 다시 받아 덮으면 돼요 (작업방은 그대로)');
  return base + SHARE_PREFIX + shareB64url(await shareDeflate(JSON.stringify(shareDesign(l, opt))));
}
async function shareDecode(hash) {
  const t = String(hash || '');
  if (!t.startsWith(SHARE_PREFIX)) return null;
  if (t.length > SHARE_PREFIX.length + SHARE_MAX_LINK) throw new Error('공유 링크가 너무 길어요');
  const o = JSON.parse(await shareInflate(shareUnB64url(t.slice(SHARE_PREFIX.length))));
  if (!o || o.kind !== 'macro-studio-design' || !o.loop || !Array.isArray(o.loop.steps)) throw new Error('매크로 설계소 공유 링크가 아니에요');
  return o;
}
/* 남이 만든 매크로: AI 가 만든 동작과 같은 기준(aiRiskOf)으로 위험한 동작에 '실행 전 확인'을 켜 둠. 돌려줌: 켠 동작 설명 목록 */
function shareMarkRisky(o) {
  const out = [];
  if (typeof aiRiskOf !== 'function') return out;
  walkSteps(o.loop.steps, s => {
    let r = null; try { r = aiRiskOf(s); } catch { r = null; }
    if (!r) return;
    if (s.type !== 'aiask') s.confirm = true;
    out.push(r);
  });
  return out;
}

/* ---------- 화면 ---------- */
function shareInjectUI() {
  if (document.getElementById('share-sheet')) return;
  const exp = document.getElementById('more-files');
  if (exp) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'out wide-out'; b.id = 'share-open';
    b.innerHTML = '<b>🔗 공유 링크로 보내기</b><span>지금 작업방을 링크 하나로 (받은 사람이 열면 새 작업방으로)</span>';
    exp.appendChild(b);
    b.onclick = shareOpen;
  }
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'share-bg'; bg.hidden = true;
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'share-sheet'; sh.hidden = true;
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = `<div class="sheet-grip"></div><div class="sheet-head"><span>🔗 공유 링크</span><button class="mini ghost" id="share-close" type="button">닫기</button></div><div class="sheet-body" id="share-body"></div>`;
  document.body.append(bg, sh);
  bg.onclick = shareClose; document.getElementById('share-close').onclick = shareClose;
}
function shareClose() { hideSheet('#share-sheet', '#share-bg'); }
function shareOpen() {
  const l = activeLoop(), body = document.getElementById('share-body');
  body.innerHTML = `<p class="hint" style="margin-top:0"><b>"${escapeHtml(l.name || '작업방')}"</b> 의 동작 ${countSteps(l)}개를 링크로 만들어요. 링크 안에 설계도가 들어 있어 <b>이 사이트 서버로는 아무것도 안 가요</b>. 찍어 둔 이미지·PC의 variables.txt 는 안 들어가요.</p>
    <label class="ai-remember"><input type="checkbox" id="share-novar" checked> 변수 값 빼기 (이름만)</label>
    <label class="ai-remember"><input type="checkbox" id="share-noval"> 입력 글자·값·파일 경로·주소·녹화한 창 제목도 비우기 (받는 쪽에서 채움)</label>
    <p class="hint">⚠ 회사 업무 화면 이름·주소·값이 들어 있을 수 있어요. 회사 밖으로 보내지 말고, 필요하면 위 칸을 켜세요.</p>
    <button type="button" class="btn" id="share-make">링크 만들기</button>
    <div id="share-out"></div>`;
  document.getElementById('share-make').onclick = async () => {
    const outEl = document.getElementById('share-out');
    try {
      const url = await shareLink(l, { dropVarValues: document.getElementById('share-novar').checked, dropValues: document.getElementById('share-noval').checked });
      outEl.innerHTML = `<textarea class="ai-copybox" rows="4" readonly>${escapeHtml(url)}</textarea><p class="hint">링크 길이 ${url.length.toLocaleString()}자${url.length > 8000 ? ' — 길어서 메신저가 자를 수 있어요. 그럴 땐 [전체 백업 저장] 파일로 보내세요' : ''}.</p>
        <div class="ai-row"><button type="button" class="mini" id="share-copy">복사</button>${navigator.share ? '<button type="button" class="mini" id="share-send">보내기…</button>' : ''}</div>`;
      document.getElementById('share-copy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요'); } catch { const ta = outEl.querySelector('textarea'); ta.focus(); ta.select(); toast('길게 눌러 복사하세요'); } };
      const sn = document.getElementById('share-send'); if (sn) sn.onclick = () => navigator.share({ title: `매크로: ${l.name || '작업방'}`, url }).catch(() => {});
    } catch (e) { outEl.innerHTML = `<p class="ai-issue">링크를 못 만들었어요: ${escapeHtml(e.message || String(e))}</p>`; }
  };
  showSheet('#share-sheet', '#share-bg');
}
/* 받은 링크로 열었을 때 */
async function shareReceive() {
  if (typeof location === 'undefined' || !String(location.hash || '').startsWith(SHARE_PREFIX)) return;
  const hash = String(location.hash);
  try { history.replaceState(null, '', location.href.split('#')[0]); } catch { /* */ }   // 먼저 주소에서 지움 (읽다 멈춰도 새로 고침하면 빠져나옴)
  await shareTake(hash);
}
async function shareTake(hash) {   // 돌려줌: 새 작업방으로 넣었는지
  let o;
  try { o = await shareDecode(hash); } catch (e) { toast('공유 링크를 읽지 못했어요 (잘렸거나 너무 커요)'); return false; }
  let n = 0; walkSteps(o.loop.steps, () => n++);
  const risky = shareMarkRisky(o);
  if (confirm(`공유받은 매크로 "${String(o.loop.name || '작업방').slice(0, 60)}" (동작 ${n}개)를 새 작업방으로 추가할까요?${o.shared && o.shared.cleared ? `\n\n보낸 사람이 값 ${o.shared.cleared}개를 비워서 보냈어요 — 빨간 표시를 채우세요.` : ''}`
    + `\n\n⚠ 남이 만든 매크로예요. PC에서 돌리기 전에 동작을 하나씩 읽어 보고, 처음엔 [시험 실행]으로 돌려 보세요.`
    + (risky.length ? `\n주소 열기·실행 창(Win+R)·명령어 같은 동작 ${risky.length}개엔 "실행 전 확인"을 켜 뒀어요.` : '')
    + `\n\n지금 작업방들은 그대로예요.`)) return importDesignText(JSON.stringify(o)) !== false;
  return false;
}
/* 붙여넣어 불러오는 칸에 공유 링크를 넣어도 됨 (웹 첫 화면은 만들지 않으므로, 받은 링크를 프로그램에 붙여넣음) */
function sharePaste() {
  const b = document.getElementById('import-paste-btn'), box = document.getElementById('import-text'); if (!b || !box) return;
  const plain = b.onclick;
  b.onclick = async e => { const t = box.value.trim(), m = !/^\{|MACRO-STUDIO-DESIGN/.test(t) && /#share=[A-Za-z0-9_-]+/.exec(t); if (!m) return plain.call(b, e); if (await shareTake(m[0])) box.value = ''; };
}

shareInjectUI();
sharePaste();
shareReceive();
