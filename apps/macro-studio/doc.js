'use strict';
/* ===== 📄 작업방 설명서: 팀 공유·보고·인수인계용 한 장짜리 설명 (HTML, 인쇄 가능) =====
   RPA 팀이 봇마다 남기는 "프로세스 정의서(PDD)" 의 아주 짧은 판: 무엇을·어떤 순서로·무엇이 필요하고·어디서 사람이 확인하나.
   변수 값은 기본으로 빼요(비밀번호·개인정보가 섞일 수 있어서). 이 브라우저에서 파일로 만들 뿐 어디에도 안 보냄.
   app.js 다음에 읽혀 같은 전역(activeLoop·walkSteps·stepDesc·cleanNote·TYPES·needs*·imgNames·download…)을 씀. */

function docEsc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function docFlags(s) {
  const f = [];
  if (isOff(s)) { f.push(isContainer(s) ? '⏸ 꺼 둠 — 안의 동작까지 실행 안 함' : '⏸ 꺼 둠 — 실행 안 함'); return f; }   // D12: 꺼 둔 동작은 다른 표시 없이
  if (s.confirm) f.push('🙋 실행 전 확인');
  if (isGuard(s)) f.push('🧹 이 줄부터 끝까지, 보일 때만 저절로 누름');
  if (s.type === 'aiask') f.push(s.who === 'human' ? '🙋 사람에게 물음' : (s.see === 'none' ? '🤖 AI 판단(화면 안 보냄)' : '🤖 AI 판단 · 화면을 Anthropic 으로 보냄'));
  if ((s.type === 'imgclick' || s.type === 'textclick' || s.type === 'webclick') && s.act !== 'none') { const w = s.act === 'gone' ? '안 사라지면' : isReadStep(s) ? '못 읽으면' : isSetStep(s) ? '못 넣으면' : '못 찾으면'; f.push(s.notfound === 'continue' ? w + ' 넘어감' : s.notfound === 'stop' ? w + ' 끝' : s.notfound === 'next' ? w + ' 이번 바퀴 건너뜀' : w + ' 멈춤'); if (altWays(s).length) f.push('🔁 못 찾으면 녹화 때 본 다른 방법으로도 (다르면 물음)'); }
  if (s.type === 'setvar' && s.from === 'ask' && s.secret === true) f.push('🔒 가려서 물음');
  if (waitFor(s) === 'file') f.push(s.ifNone === 'skip' ? '안 오면 넘어감' : '안 오면 멈춰 물음');
  if (s.type === 'file') f.push(s.fileAct === 'copy' ? '📁 복사(원본 그대로)' : '📁 옮김(지우지 않음)');
  if (s.type === 'excel' && s.many === true && s.clear === true && s.pos !== 'next') f.push('🧹 넣은 표 아래의 옛 자료 지움');
  if (s.type === 'excel' && s.save) f.push('💾 엑셀 저장');
  if (isReadStep(s) && s.fresh === true) f.push('🔄 지난번과 달라질 때까지 기다림');
  if (groupTries(s) > 1) f.push(`🔄 안 되면 묶음의 처음부터 다시 (모두 ${groupTries(s)}번까지)`);
  if (rowsCols(s).length) f.push('📗 같이 읽는 열: ' + rowsCols(s).map(c => `${c.col} = ${c.name}`).join(' · '));
  if (rowsMark(s)) f.push(`✅ 줄마다 결과를 ${rowsMark(s)}열에 적음 · 완료한 줄은 다시 안 함`);
  if (rowsNext(s)) f.push('⏭ 한 줄이 안 되면 그 줄만 넘기고 다음 줄');
  if (isRowsLoop(s)) f.push('📗 빈 칸에서 끝 · 못 읽으면 멈춰 물음(F7 = 반복 끝)');
  return f;
}
function docSteps(steps, depth, offUp, pics) {
  if (!steps || !steps.length) return '';
  return `<ol>${steps.map(s => {
    const t = stepType(s);
    const note = cleanNote(s.note), fl = docFlags(s), off = !!offUp || isOff(s);
    let h = `<li${off ? ' class="off"' : ''}><span class="t">${t.ico} ${docEsc(stepDesc(s))}</span>${fl.length ? ` <span class="f">${fl.map(docEsc).join(' · ')}</span>` : ''}${note ? `<div class="n">${docEsc(note)}</div>` : ''}`;
    const pic = pics && !off && s.pic ? pics.get(s.pic) : ''; if (pic) h += `<img class="p" src="${docEsc(pic)}" alt="녹화할 때 누른 곳 (빨간 동그라미)">`;   // 📷 (Q4)
    if (s.type === 'repeat' || s.type === 'group') h += docSteps(s.children, depth + 1, off, pics);
    if (s.type === 'if') { h += `<div class="b">맞으면</div>` + (docSteps(s.children, depth + 1, off, pics) || '<div class="n">(할 일 없음)</div>'); if ((s.elseChildren || []).length) h += `<div class="b">아니면</div>` + docSteps(s.elseChildren, depth + 1, off, pics); }
    return h + '</li>';
  }).join('')}</ol>`;
}
/* 설명서에 넣을 수 있는 녹화 그림의 이름들 (꺼 둔 동작 빼고, 부른 작업방 것도) */
function docPicKeys(l) { const a = new Set(); walkOn(flatCalls(l).steps, s => { if (s.pic) a.add(s.pic); }); return [...a]; }
/* 설명서 HTML. opts.values = 변수 처음 값도 넣기 · opts.pics = Map(그림 이름 → data 주소): 고른 때만 (Q4) */
function docBuild(l, opts = {}) {
  l = flatCalls(l);   // 🧩 부른 작업방의 동작까지 적음 (K5)
  const all = []; walkOn(l.steps, s => all.push(s));   // 실제로 도는 동작만 (꺼 둔 동작은 목록에만 흐리게)
  let offN = 0; walkSteps(l.steps, s => { if (isOff(s)) offN++; });
  const name = String(l.name || '작업방');
  const needs = [];
  if (needsWeb(l.steps)) needs.push('웹 화면 단추·칸 찾기: 브라우저(엣지·크롬)가 앞에 떠 있어야 해요');
  if (needsOcr(l.steps)) needs.push('화면 글자 읽기(OCR): 화면 배율·글꼴이 만들 때와 비슷해야 잘 읽어요');
  const imgs = typeof imgNames === 'function' ? imgNames(l) : [];
  if (imgs.length) needs.push(`미리 찍어 둘 그림 ${imgs.length}개: ${imgs.slice(0, 12).join(', ')}${imgs.length > 12 ? ' …' : ''} (이미지 폴더)`);
  if (needsExcel(l.steps)) needs.push('엑셀(Excel)이 깔린 PC');
  if (needsAi(l.steps)) needs.push('AI에게 묻기: Claude API 키(없거나 회사에서 막히면 실행 창에서 사람에게 물어요)');
  if (all.some(s => s.type === 'file')) needs.push('파일 옮기기·복사: 폴더 ' + [...new Set(all.filter(s => s.type === 'file').flatMap(s => [s.from, s.to]).map(x => String(x || '').trim()).filter(Boolean))].slice(0, 6).join(', '));
  if (all.some(s => waitFor(s) === 'file')) needs.push('새 파일 기다리기: 폴더 ' + [...new Set(all.filter(s => waitFor(s) === 'file').map(s => String(s.dir || '').trim()).filter(Boolean))].slice(0, 6).join(', '));
  if (l.aiHeal === 'ai') needs.push('못 찾으면 F6 으로 AI 가 화면에서 자리 찾기(화면을 Anthropic 으로 보냄, 사람이 엔터로 확인)');
  const confirms = all.filter(s => s.confirm), aiScreen = all.filter(s => s.type === 'aiask' && s.who !== 'human' && s.see !== 'none');
  const vars = (l.vars || []).filter(v => cleanVarName(v.name));
  const today = new Date(), p2 = n => String(n).padStart(2, '0');
  const notes = all.filter(s => cleanNote(s.note)).length;
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${docEsc(name)} — 매크로 설명서</title>
<style>
body{font:14px/1.6 system-ui,-apple-system,"Malgun Gothic",sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#1d1d1f}
h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}
.meta{color:#666;font-size:12.5px}ol{padding-left:22px;margin:4px 0}li{margin:3px 0}.t{font-weight:500}
.f{font-size:12px;color:#8a4b00;background:#fff4e0;border-radius:6px;padding:0 6px}.n{color:#555;font-size:12.5px}
.b{font-size:12px;color:#666;margin-top:2px}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:3px 8px;text-align:left;font-size:13px}
.warn{background:#fff4f4;border:1px solid #f1c0c0;border-radius:8px;padding:8px 10px}li.off>.t,li.off>.n{opacity:.55}.p{display:block;max-width:360px;width:100%;margin:4px 0 8px;border:1px solid #ccc;border-radius:6px;break-inside:avoid}@media print{body{margin:0}}
</style></head><body>
<h1>${docEsc(name)}</h1>
<div class="meta">매크로 설계소에서 만든 설명서 · ${today.getFullYear()}-${p2(today.getMonth() + 1)}-${p2(today.getDate())} · 동작 ${all.length}개${offN ? ` (꺼 둔 동작 ${offN}개 빼고)` : ''} · 메모 ${notes}개${opts.pics && opts.pics.size ? ` · 녹화 그림 ${opts.pics.size}장 (화면에 보이던 이름·금액이 그대로 있을 수 있어요)` : ''}</div>
<h2>하는 일 (위에서 아래로)</h2>
${docSteps(l.steps, 0, false, opts.pics) || '<p>(동작이 없어요)</p>'}
<h2>사람이 확인하는 곳</h2>
${confirms.length ? `<ul>${confirms.map(s => `<li>🙋 ${docEsc(stepDesc(s))} — 실행 직전에 실행 창에서 물어요: F8 실행 · F7 건너뛰기 · F6 이번 실행 동안 다시 안 묻기 · F9 끝 (.ahk 는 예/아니요/취소 창, 기본 = 취소)</li>`).join('')}</ul>` : '<p>실행 전 확인이 걸린 동작이 없어요. 보내기·삭제·결재·저장처럼 되돌릴 수 없는 동작이 있으면 확인을 켜 두세요.</p>'}
${aiScreen.length ? `<div class="warn">🤖 화면을 Anthropic(Claude) 으로 보내는 동작이 ${aiScreen.length}개 있어요. 회사 화면이면 보안 규정을 먼저 확인하세요. AI 를 못 쓰면 실행 창에서 사람에게 물어요.</div>` : ''}
<h2>필요한 것</h2>
${needs.length ? `<ul>${needs.map(x => `<li>${docEsc(x)}</li>`).join('')}</ul>` : '<p>윈도우 PC 만 있으면 돼요.</p>'}
<h2>변수</h2>
${vars.length ? `<table><tr><th>이름</th>${opts.values ? '<th>처음 값</th>' : ''}</tr>${vars.map(v => `<tr><td>{${docEsc(cleanVarName(v.name))}}</td>${opts.values ? `<td>${v.secret === true ? '🔒 실행할 때 넣음 (저장 안 함)' : docEsc(v.value ?? '')}</td>` : ''}</tr>`).join('')}</table>${opts.values ? '' : '<p class="n">값은 뺐어요. 프로그램 오른쪽의 📦 변수에서 바꿔요.</p>'}` : '<p>작업방 변수가 없어요.</p>'}
<h2>돌리는 법</h2>
<ol><li><b>매크로 설계소</b> 프로그램을 열고 왼쪽에서 이 작업방 고르기</li><li>처음이면 <b>🧪 시험 실행</b> (찾고 마우스만 옮기고 누르기·입력·쓰기는 안 함)</li><li><b>▶ 실행</b> → 이번에 들어갈 값을 보고 <b>진짜로 실행</b> (매일 돌리려면 <b>더 보기 → ⏰ 예약 실행</b>)</li>
<li>도는 중: <b>F8</b> 일시정지·다시 찾기, <b>F7</b> 건너뛰기, <b>F9</b> 끝내기, 급하면 마우스를 화면 왼쪽 위 구석으로</li><li>무슨 일이 있었는지는 작업방 폴더의 <b>실행기록\\날짜.log</b> (<b>더 보기 → 📒 실행 기록</b>으로 살펴보기)${l.noShot === true ? '' : ', 오류로 멈춘 화면은 <b>실행기록\\사진</b> (이 PC 안에만, 최근 30장)'}${l.logText === true ? '. 넣은 글자도 기록에 그대로 적혀요' : '. 넣은 글자는 기록에 <b>●●●●</b>로 가려져요'}${logKeepDays(l) ? `. 실행할 때마다 <b>${logKeepDays(l)}일</b> 지난 기록은 지워요` : ''}</li>${dayCutOf(l) ? `<li>🌙 하루가 <b>${dayCutOf(l)}시</b>에 바뀌어요: 그 전에 돌리면 날짜가 <b>전날</b>로 들어가요 (시·분은 그대로)</li>` : ''}</ol>
</body></html>`;
}

/* 그림을 읽어 작은 JPEG 로 (한 장 20KB 안팎). 못 줄이면 받은 그대로 */
async function docPicLoad(keys) {
  const m = new Map();
  for (const k of keys) {
    const u = await deskPic(k); if (!u) continue;
    m.set(k, await new Promise(yes => { const i = new Image(); i.onerror = () => yes(''); i.onload = () => { try { const c = document.createElement('canvas'), z = Math.min(1, 720 / i.width); c.width = Math.round(i.width * z); c.height = Math.round(i.height * z); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); const j = c.toDataURL('image/jpeg', 0.85); yes(j.length < u.length ? j : u); } catch { yes(u); } }; i.src = u; }));
    if (!m.get(k)) m.delete(k);
  }
  return m;
}
function docInjectUI() {
  const exp = document.getElementById('more-files');
  if (!exp || document.getElementById('doc-make')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'out wide-out'; b.id = 'doc-make';
  b.innerHTML = '<b>📄 설명서 만들기</b><span>무엇을·어떤 순서로·어디서 확인하는지 한 장 (팀 공유·보고·인수인계, 변수 값은 뺌)</span>';
  exp.appendChild(b);
  b.onclick = async () => {
    const l = activeLoop(), nm = String(l.name || '작업방').replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 60) || '작업방', keys = desk.on ? docPicKeys(l) : [];
    let pics = null;
    if (keys.length) {   // 그림은 이 PC 에만 있던 것 → 만들 때마다 물음 (기본 = 글만)
      const a = await askBox({ title: '녹화 그림도 넣을까요?', mid: '글만', yes: '그림도 넣기', lines: [`누른 곳을 찍어 둔 작은 그림이 ${keys.length}장 있어요. 넣으면 단계마다 어디를 누르는지 보여요.`, '⚠ 그림에는 그때 화면에 보이던 이름·금액·문서 제목이 그대로 있을 수 있어요. 남에게 주기 전에 열어서 확인하세요.'] });
      if (!a) return;
      if (a === true) { toast('그림을 모으는 중…'); pics = await docPicLoad(keys); }
    }
    const file = `${nm}-설명서.html`, html = docBuild(l, { pics });
    if (desk.on) try { await deskKeep(file, html, '설명서를'); toast(pics && !pics.size ? '그림 파일이 없어 글만 넣었어요' : pics ? `설명서를 저장했어요 (그림 ${pics.size}장${pics.size < keys.length ? `, ${keys.length - pics.size}장은 파일이 없음` : ''}) — 남에게 주기 전에 열어서 확인하세요` : '설명서를 저장했어요 — [📂 저장한 폴더 열기]로 볼 수 있어요'); return; } catch (e) { toast(e.message); }
    download(file, html, 'text/html;charset=utf-8');
    toast(pics && !pics.size ? '그림 파일이 없어 글만 넣었어요' : pics ? `설명서를 내려받았어요 (그림 ${pics.size}장${pics.size < keys.length ? `, ${keys.length - pics.size}장은 파일이 없음` : ''}) — 남에게 주기 전에 열어서 확인하세요` : '설명서를 내려받았어요 — 열어서 인쇄하거나 메일에 붙이세요');
  };
}

docInjectUI();
