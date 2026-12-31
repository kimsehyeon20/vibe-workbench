// 개발용: 📊 표 통째로 읽기(D18)를 진짜 브라우저가 그린 표로 시험.  node apps/macro-studio/_dev/table_test.mjs [출력폴더]
//   1) 적어 둔 표 화면 × 창 크기 3가지: 정답(줄·칸) 또는 안 읽은 까닭 = 녹화기 C#(McNear.ReadText) = PS(ReadWeb) = 파이썬(read_web)
//   2) 무작위 표(정답을 알고 만듦: 합친 칸·여러 줄 머리글·머리글 따로·입력칸·빈칸·굴린 목록): 한 칸도 어긋나지 않아야 함
// 엑셀에 붙이기·흐름은 table_put_test.mjs. 도구가 없으면 그 부분만 건너뜀.  ONLY=cs,py · N=무작위 수 · SEED= · SHOW=1(어긋난 것 다)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, psFn, keyed, qPs, qCs } from './uia_harness.mjs';
import { uiaNodes } from './dom_nodes.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'table-')), ONLY = process.env.ONLY || '';
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { /* 없으면 못 함 */ }
if (!pw) { console.log('표 통째로 읽기 시험: 0 통과 / 0 실패  (playwright 가 없어 건너뜀)'); process.exit(0); }
const RD = o => Object.assign({ id: 'a', type: 'webclick', act: 'read', by: 'near', near: '번호', side: 'right', ctype: 'table', win: '', nth: 1, name: '', match: 'exact', readTo: '표', read: 'text', retries: 2, every: 0.7, notfound: 'pause', saveTo: '' }, o);
const LOOP = { id: 'L', name: '표', delay: 0, gap: 0, vars: [], steps: [RD({})] };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP] }, path.join(here, '../app.js')), T = tools(), want = l => !ONLY || ONLY.split(',').includes(l), notes = [];
const CSS = '<style>body{font:14px sans-serif;margin:12px}table{border-collapse:collapse}.t th,.t td{border:1px solid #999;padding:4px 8px}</style>', PAGE = html => '<!doctype html><html lang=ko><meta charset=utf-8><title>시험</title>' + CSS + '<body>' + html;
const SIZES = [[1000, 1200, 1], [760, 700, 1.25], [1400, 900, 1.5]];
const S = s => s.split('\n').map(r => r.split('|').map(c => c.trim()));   // 정답 쓰기: 줄마다 a|b|c

/* 화면: [이름, html, [[찾을 글자, 맞추기, 종류, 몇 번째, 정답(줄·칸) 또는 까닭]]] */
const PAGES = [
  ['기본', `<p>전체 <b>3</b>건</p><table class=t><thead><tr><th>번호</th><th>제목</th><th>기안자</th><th>금액</th></tr></thead><tbody><tr><td>1</td><td><a href="#">휴가 신청</a></td><td>홍길동</td><td>1,200</td></tr><tr><td>2</td><td>출장<br>보고</td><td></td><td></td></tr><tr><td>3</td><td>구매  품의</td><td>김철수</td><td>(30)</td></tr></tbody></table><p>끝</p>`, [
    ['번호', 'right', 'table', 1, S('번호|제목|기안자|금액\n1|휴가 신청|홍길동|1,200\n2|출장 보고||\n3|구매 품의|김철수|(30)')],
    ['번호', 'right', 'body', 1, S('1|휴가 신청|홍길동|1,200\n2|출장 보고||\n3|구매 품의|김철수|(30)')],
    ['금액', 'right', 'body', 1, S('1|휴가 신청|홍길동|1,200\n2|출장 보고||\n3|구매 품의|김철수|(30)')],
    ['홍길동', 'right', 'table', 1, S('번호|제목|기안자|금액\n1|휴가 신청|홍길동|1,200\n2|출장 보고||\n3|구매 품의|김철수|(30)')],
    ['홍길동', 'right', 'body', 1, S('2|출장 보고||\n3|구매 품의|김철수|(30)')],
    ['전체', 'right', 'table', 1, /기준 글자가 표 안에 없어요/], ['거래처', 'right', 'table', 1, /기준 글자가 창에 없어요/], ['*', 'right', 'table', 1, /비었거나 기호뿐/]]],
  ['머리글여러줄', `<table class=t><thead><tr><th rowspan=2>번호</th><th colspan=2>신청</th><th rowspan=2>금액<br>(원)</th></tr><tr><th>신청<br>일자</th><th>신청자</th></tr></thead><tbody><tr><td>1</td><td>12-01</td><td>김</td><td>100</td></tr><tr><td>2</td><td>12-02</td><td>이</td><td>200</td></tr></tbody></table>`, [
    ['번호', 'right', 'table', 1, S('번호|신청||금액 (원)\n|신청 일자|신청자|\n1|12-01|김|100\n2|12-02|이|200')], ['번호', 'right', 'body', 1, S('1|12-01|김|100\n2|12-02|이|200')], ['신청자', 'right', 'body', 1, S('1|12-01|김|100\n2|12-02|이|200')],
    ['신청', 'right', 'body', 1, S('|신청 일자|신청자|\n1|12-01|김|100\n2|12-02|이|200')]]],
  ['합친칸', `<table class=t><tr><th>부서</th><th>이름</th><th>1월</th><th>2월</th></tr><tr><td rowspan=2>총무</td><td>김</td><td colspan=2>휴직</td></tr><tr><td>이</td><td>3</td><td>4</td></tr><tr><td colspan=2>합계</td><td>3</td><td>4</td></tr></table>`, [
    ['부서', 'right', 'table', 1, S('부서|이름|1월|2월\n총무|김|휴직|\n|이|3|4\n합계||3|4')], ['1월', 'right', 'body', 1, S('총무|김|휴직|\n|이|3|4\n합계||3|4')]]],
  ['머리글따로', `<style>.h,.b{table-layout:fixed;width:600px}.h th,.b td{border:1px solid #ccc;padding:4px}</style><p>목록</p><div><div style="width:617px;background:#eee"><table class=h style="width:617px"><colgroup><col width=100><col width=300><col width=200><col width=17></colgroup><thead><tr><th>번호</th><th>제목</th><th>기안자</th><th></th></tr></thead></table></div>
<div style="height:120px;overflow:auto;width:617px" id=sc><table class=b id=bd><colgroup><col width=100><col width=300><col width=200></colgroup><tbody>${Array.from({ length: 12 }, (_, i) => `<tr><td>${12 - i}</td><td>문서 ${12 - i}</td><td>${i === 2 ? '' : '사람' + (12 - i)}</td></tr>`).join('')}</tbody></table></div></div><script>document.getElementById('sc').scrollTop = 90;</script><p>끝</p>`, (() => {
    const B = Array.from({ length: 12 }, (_, i) => [String(12 - i), '문서 ' + (12 - i), i === 2 ? '' : '사람' + (12 - i)]), H = ['번호', '제목', '기안자'];
    return [['번호', 'right', 'table', 1, [H, ...B]], ['번호', 'right', 'body', 1, B], ['문서 7', 'right', 'table', 1, [H, ...B]], ['문서 7', 'right', 'body', 1, B.slice(6)], ['bd', 'id', 'table', 1, [H, ...B]], ['bd', 'id', 'body', 1, B], ['sc', 'id', 'body', 1, B]];
  })()],
  ['격자', `<style>.g{width:600px;border:1px solid #999}.g [role=row]{display:flex}.g [role=row]>*{width:150px;padding:4px;border-bottom:1px solid #ddd}</style><div role=grid class=g id=grid><div role=rowgroup><div role=row><div role=columnheader>번호</div><div role=columnheader><button>제목 ▲</button></div><div role=columnheader>상태 <span>▼</span></div><div role=columnheader>처리</div></div></div><div role=rowgroup>${[['3', '가', '진행'], ['2', '나', ''], ['1', '다', '완료']].map(r => `<div role=row>${r.map(c => `<div role=gridcell>${c}</div>`).join('')}<div role=gridcell><button>보기</button> <button>삭제</button></div></div>`).join('')}</div></div>`, [
    ['번호', 'right', 'table', 1, S('번호|제목|상태|처리\n3|가|진행|보기 삭제\n2|나||보기 삭제\n1|다|완료|보기 삭제')], ['제목', 'right', 'body', 1, S('3|가|진행|보기 삭제\n2|나||보기 삭제\n1|다|완료|보기 삭제')], ['상태', 'below', 'table', 1, S('번호|제목|상태|처리\n3|가|진행|보기 삭제\n2|나||보기 삭제\n1|다|완료|보기 삭제')],
    ['grid', 'id', 'table', 1, S('번호|제목|상태|처리\n3|가|진행|보기 삭제\n2|나||보기 삭제\n1|다|완료|보기 삭제')], ['grid', 'id', 'body', 1, S('3|가|진행|보기 삭제\n2|나||보기 삭제\n1|다|완료|보기 삭제')], ['grid', 'id', 'table', 2, /1개뿐/]]],
  ['뒤섞인격자', `<style>.v{position:relative;width:420px;height:140px}.v [role=row]{position:absolute;left:0;height:28px;width:420px}.v [role=row]>div{position:absolute;width:140px;height:28px}</style><div role=grid class=v>${[['', '번호', '제목', '상태'], ['2', '나', '글2', '완료'], ['0', '가', '글0', '진행'], ['1', '다', '글1', '']].map((r, i) => `<div role=row style="top:${i ? 28 * (Number(r[0]) + 1) : 0}px">${[2, 0, 1].map(k => `<div role=${i ? 'gridcell' : 'columnheader'} style="left:${140 * k}px">${r[k + 1]}</div>`).join('')}</div>`).join('')}</div>`, [
    ['번호', 'right', 'table', 1, S('번호|제목|상태\n가|글0|진행\n다|글1|\n나|글2|완료')]]],
  ['입력칸', `<form><table class=t id=f><tr><th><input type=checkbox title="모두 고르기"></th><th>품목</th><th>수량</th><th>단위</th><th>비밀</th></tr><tr><td><input type=checkbox checked></td><td><input value="볼펜"></td><td><input type=number value=3></td><td><select><option>개<option selected>상자</select></td><td><input type=password value="abc"></td></tr><tr><td><input type=checkbox></td><td><input value=""></td><td><input type=number></td><td><select><option selected>개<option>상자</select></td><td></td></tr></table></form>`, [
    ['품목', 'right', 'table', 1, S('|품목|수량|단위|비밀\n1|볼펜|3|상자|\n0|||개|')], ['품목', 'right', 'body', 1, S('1|볼펜|3|상자|\n0|||개|')], ['f', 'id', 'body', 1, S('1|볼펜|3|상자|\n0|||개|')]]],
  ['표둘', `<table class=t id=a><tr><th>구분</th><th>금액</th></tr><tr><td>가</td><td>100</td></tr></table><p>-</p><div id=box><table class=t><tr><th>구분</th><th>인원</th></tr><tr><td>나</td><td>5</td></tr></table></div><div id=two><table class=t><tr><th>갑</th><th>병</th></tr></table><p>-</p><table class=t><tr><th>을</th><th>정</th></tr></table></div><p id=p>글</p><span id=in>밖</span><table class=t><tr><td>칸 <b id=cell>안</b></td><td>옆</td></tr></table>`, [
    ['구분', 'right', 'table', 1, /같은 글자가 든 표가 2개/], ['금액', 'right', 'table', 1, S('구분|금액\n가|100')], ['인원', 'right', 'body', 1, S('나|5')], ['a', 'id', 'table', 1, S('구분|금액\n가|100')], ['box', 'id', 'table', 1, S('구분|인원\n나|5')], ['two', 'id', 'table', 1, /안에 표가 2개/], ['p', 'id', 'table', 1, /표가 아니에요/], ['cell', 'id', 'table', 1, S('칸 안|옆')], ['none', 'id', 'table', 1, /그 숨은 이름\(id\)가 창에 없어요/]]],
  ['빈목록', `<table class=t id=e><thead><tr><th>신청일</th><th>사원</th><th>합계액</th></tr></thead><tbody></tbody></table><p>-</p><table class=t id=m><thead><tr><th>번호</th><th>제목</th></tr></thead><tbody id=tb><tr><td colspan=2>조회된 자료가 없습니다</td></tr></tbody></table>`, [
    ['신청일', 'right', 'table', 1, S('신청일|사원|합계액')], ['신청일', 'right', 'body', 1, []], ['제목', 'right', 'body', 1, S('조회된 자료가 없습니다|')], ['tb', 'id', 'table', 1, S('번호|제목\n조회된 자료가 없습니다|')]]],
  ['빈표', `<table class=t><thead><tr><th>번호</th><th>제목</th><th>기안자</th><th>금액</th></tr></thead><tbody></tbody></table>`, [['번호', 'right', 'table', 1, S('번호|제목|기안자|금액')], ['번호', 'right', 'body', 1, []]]],
  ['쪽2', `<table class=t><thead><tr><th>번호</th><th>제목</th><th>기안자</th><th>금액</th></tr></thead><tbody><tr><td>4</td><td>교육 신청</td><td>이영희</td><td>50</td></tr><tr><td>5</td><td>비품 구매</td><td>박</td><td></td></tr></tbody></table>`, [['번호', 'right', 'body', 1, S('4|교육 신청|이영희|50\n5|비품 구매|박|')]]],
  ['쪽2반', `<table class=t><thead><tr><th>번호</th><th>제목</th><th>기안자</th><th>금액</th></tr></thead><tbody><tr><td>4</td><td>교육 신청</td><td>이영희</td><td>50</td></tr></tbody></table>`, [['번호', 'right', 'body', 1, S('4|교육 신청|이영희|50')]]],
  ['반쯤', `<table class=t><thead><tr><th>번호</th><th>제목</th><th>기안자</th><th>금액</th></tr></thead><tbody><tr><td>1</td><td><a href="#">휴가 신청</a></td><td>홍길동</td><td>1,200</td></tr></tbody></table>`, [['번호', 'right', 'body', 1, S('1|휴가 신청|홍길동|1,200')]]],
  ['안쪽표', `<table style="width:700px"><tr><td>기안 정보</td></tr><tr><td><table class=t><tr><th>기안자</th><th>품목</th></tr><tr><td>홍길동</td><td><table><tr><td>노트북</td><td>2대</td></tr><tr><td>모니터</td><td>1대</td></tr></table></td></tr></table></td></tr></table>`, [
    ['기안자', 'right', 'table', 1, S('기안자|품목\n홍길동|노트북 2대 모니터 1대')]]],
  ['머리글없음', `<table class=t><tr><td>번호</td><td>제목</td></tr><tr><td>1</td><td>가</td></tr><tr><td>2</td><td>나</td></tr></table>`, [
    ['번호', 'right', 'table', 1, S('번호|제목\n1|가\n2|나')], ['번호', 'right', 'body', 1, S('1|가\n2|나')]]],
  ['행머리글', `<table class=t id=r><tr><th>구분</th><th>1월</th><th>2월</th></tr><tr><th>매출</th><td>100</td><td>200</td></tr><tr><th>비용</th><td>50</td><td></td></tr></table>`, [
    ['구분', 'right', 'body', 1, S('매출|100|200\n비용|50|')], ['r', 'id', 'body', 1, S('매출|100|200\n비용|50|')], ['매출', 'right', 'table', 1, S('구분|1월|2월\n매출|100|200\n비용|50|')]]],
  ['고정머리글', `<style>.s{height:110px;overflow:auto;width:420px}.s th{position:sticky;top:0;background:#fff}</style><div class=s id=sc><table class=t><thead><tr><th>번호</th><th>제목</th></tr></thead><tbody>${Array.from({ length: 9 }, (_, i) => `<tr><td>${i + 1}</td><td>글 ${i + 1}</td></tr>`).join('')}</tbody></table></div><script>document.getElementById('sc').scrollTop = 120;</script>`, [
    ['번호', 'right', 'table', 1, [['번호', '제목'], ...Array.from({ length: 9 }, (_, i) => [String(i + 1), '글 ' + (i + 1)])]], ['번호', 'right', 'body', 1, Array.from({ length: 9 }, (_, i) => [String(i + 1), '글 ' + (i + 1)])]]],
  ['접은줄', `<style>.g{width:400px}.g [role=row]{display:flex}.g [role=row]>*{width:200px;padding:4px;box-sizing:border-box}.g .fold{height:0;overflow:hidden}</style><div role=grid class=g><div role=row><div role=columnheader>번호</div><div role=columnheader>제목</div></div>${[['2', '가'], ['1', '나']].map(r => `<div role=row>${r.map(c => `<div role=gridcell>${c}</div>`).join('')}</div><div role=row class=fold><div role=gridcell>접힌 내용</div><div role=gridcell>숨음</div></div>`).join('')}</div>`, [
    ['번호', 'right', 'table', 1, S('번호|제목\n2|가\n1|나')]]],
  ['두줄자료', `<table class=t><thead><tr><th>번호</th><th>이름</th><th>부서</th></tr></thead><tbody><tr><td rowspan=2>1</td><td rowspan=2>김</td><td rowspan=2>총무</td></tr><tr></tr><tr><td>2</td><td>이</td><td>인사</td></tr></tbody></table>`, [
    ['번호', 'right', 'table', 1, S('번호|이름|부서\n1|김|총무\n2|이|인사')]]],
  ['숨은칸', `<table class=t><thead><tr><th>번호</th><th style="display:none">키</th><th>제목</th></tr></thead><tbody><tr><td>1</td><td style="display:none">K1</td><td>가</td></tr><tr style="display:none"><td>9</td><td>K9</td><td>숨음</td></tr><tr><td>2</td><td style="display:none">K2</td><td>나<span style="display:none">비밀</span></td></tr></tbody></table>`, [
    ['번호', 'right', 'table', 1, S('번호|제목\n1|가\n2|나')]]],
  // 아래는 망가뜨려 보기(run22)가 찾아낸 빈틈: 이런 모양이 없으면 규칙 하나가 빠져도 시험이 몰랐음
  ['머리글단추', `<table class=t id=b1><thead><tr><th><button>기안일</button> <button>거르기</button></th><th>제목</th></tr></thead><tbody><tr><td>12-01</td><td>가</td></tr></tbody></table>`, [
    ['제목', 'right', 'table', 1, S('기안일|제목\n12-01|가')], ['기안일', 'right', 'body', 1, S('12-01|가')]]],
  ['머리글두줄id', `<table class=t id=h2><thead><tr><th rowspan=2>번호</th><th colspan=2>신청</th></tr><tr><th>일자</th><th>신청자</th></tr></thead><tbody><tr><td>1</td><td>12-01</td><td>김</td></tr></tbody></table>`, [
    ['h2', 'id', 'table', 1, S('번호|신청|\n|일자|신청자\n1|12-01|김')], ['h2', 'id', 'body', 1, S('1|12-01|김')]]],
  ['체크칸머리글', `<table class=t id=ck><tr><td><input type=checkbox></td><th>번호</th><th>제목</th></tr><tr><td><input type=checkbox checked></td><td>1</td><td>가</td></tr></table>`, [
    ['ck', 'id', 'body', 1, S('1|1|가')], ['ck', 'id', 'table', 1, S('|번호|제목\n1|1|가')]]],
  ['따로숨긴머리글', `<style>.x{border-collapse:collapse;table-layout:fixed;width:400px}.x th,.x td{width:200px;padding:3px;border:1px solid #ccc}table.x *{box-sizing:border-box}.x .z th{font-size:3px;line-height:3px;padding:0;border:0}</style><div id=wrap><div><table class=x><thead><tr><th>번호</th><th>제목</th></tr></thead></table></div><div><table class=x id=low><thead><tr class=z><th>번호</th><th>제목</th></tr></thead><tbody><tr><td>1</td><td>가</td></tr><tr><td>2</td><td>나</td></tr></tbody></table></div></div>`, [
    ['wrap', 'id', 'table', 1, S('번호|제목\n1|가\n2|나')], ['wrap', 'id', 'body', 1, S('1|가\n2|나')]]],
  ['따로id', `<style>.x{border-collapse:collapse;table-layout:fixed;width:400px}.x th,.x td{width:200px;padding:3px;border:1px solid #ccc}</style><div id=wrap><div><table class=x><thead><tr><th>번호</th><th>제목</th></tr></thead></table></div><div><table class=x><tbody><tr><td>1</td><td>가</td></tr><tr><td>2</td><td>나</td></tr></tbody></table></div></div>`, [
    ['wrap', 'id', 'table', 1, S('번호|제목\n1|가\n2|나')], ['wrap', 'id', 'body', 1, S('1|가\n2|나')], ['제목', 'right', 'table', 1, S('번호|제목\n1|가\n2|나')]]],
  ['어긋난머리글', `<style>.x{border-collapse:collapse;table-layout:fixed}.x th,.x td{padding:0;border:0;height:24px}</style><div id=wrap><div style="width:617px"><table class=x style="width:617px"><thead><tr>${['번호', '제목', '고름', '끝'].map((h, i) => `<th style="width:${[20, 70, 5, 5][i]}%">${h}</th>`).join('')}</tr></thead></table></div><div style="width:617px;height:60px;overflow-y:scroll"><table class=x style="width:600px"><tbody>${[['1', '가', 'o', 'x'], ['2', '나', '', 'y'], ['3', '다', 'o', ''], ['4', '라', '', '']].map(r => `<tr>${r.map((c, i) => `<td style="width:${[20, 70, 5, 5][i]}%">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`, [
    ['번호', 'right', 'table', 1, S('번호|제목|고름|끝\n1|가|o|x\n2|나||y\n3|다|o|\n4|라||')], ['wrap', 'id', 'body', 1, S('1|가|o|x\n2|나||y\n3|다|o|\n4|라||')]]],
  ['어긋난두줄', `<style>.x{border-collapse:collapse;table-layout:fixed}.x th,.x td{padding:0;border:0;height:24px}</style><div><table class=x style="width:617px"><thead><tr><th rowspan=2 style="width:20%">번호</th><th colspan=2 style="width:50%">신청</th><th rowspan=2 style="width:30%">금액</th></tr><tr><th>일자</th><th>신청자</th></tr></thead></table></div><div style="width:617px;height:60px;overflow-y:scroll"><table class=x style="width:600px"><tbody>${[['1', '12-01', '김', '100'], ['2', '12-02', '이', '']].map(r => `<tr>${r.map((c, i) => `<td style="width:${[20, 25, 25, 30][i]}%">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, [
    ['번호', 'right', 'table', 1, S('번호|신청||금액\n|일자|신청자|\n1|12-01|김|100\n2|12-02|이|')]]],
  ['따로자료없음', `<style>.x{border-collapse:collapse;table-layout:fixed;width:400px}.x th,.x td{padding:3px;border:1px solid #ccc}</style><div><table class=x><thead><tr><th>번호</th><th>제목</th><th>기안자</th></tr></thead></table></div><div><table class=x id=no><tbody><tr><td colspan=3>자료가 없습니다</td></tr></tbody></table></div>`, [
    ['제목', 'right', 'table', 1, S('번호|제목|기안자\n자료가 없습니다||')]]],
  ['어긋난좁은열', `<style>.x{border-collapse:collapse;table-layout:fixed}.x th,.x td{padding:0;border:0;height:24px;overflow:hidden}</style><div><table class=x style="width:617px"><colgroup>${[116, 408, 17, 17, 25, 34].map(w => `<col style="width:${w}px">`).join('')}</colgroup><thead><tr><th>번호</th><th>제목</th><th>가</th><th>나</th><th>다</th><th></th></tr></thead></table></div><div style="width:617px;height:60px;overflow-y:scroll"><table class=x style="width:600px"><colgroup>${[120, 420, 18, 18, 24].map(w => `<col style="width:${w}px">`).join('')}</colgroup><tbody>${[['1', '글', 'a', 'b', 'c'], ['2', '글2', '', 'e', ''], ['3', '글3', 'g', '', 'i']].map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, [
    ['번호', 'right', 'table', 1, S('번호|제목|가|나|다\n1|글|a|b|c\n2|글2||e|\n3|글3|g||i')]]],
  ['좁은열자료없음', `<style>.x{border-collapse:collapse;table-layout:fixed;width:400px}.x th,.x td{padding:0;border:0;height:24px}</style><div><table class=x><colgroup><col style="width:35px"><col style="width:35px"><col></colgroup><thead><tr><th>번호</th><th>구분</th><th>제목</th></tr></thead></table></div><div><table class=x><tbody><tr><td colspan=3>자료가 없습니다</td></tr></tbody></table></div>`, [
    ['제목', 'right', 'table', 1, S('번호|구분|제목\n자료가 없습니다||')]]],
  ['딴열', `<style>.x{border-collapse:collapse;table-layout:fixed;width:300px}.x th,.x td{padding:0;border:0;height:24px}</style><div><table class=x><thead><tr><th>번호</th><th>구분</th><th>제목</th></tr></thead></table></div><div><table class=x><tbody><tr><td>1</td><td>가</td></tr><tr><td>2</td><td>나</td></tr></tbody></table></div>`, [
    ['번호', 'right', 'table', 1, S('번호|구분||제목\n1||가|\n2||나|')]]],
  ['떨어진표', `<style>.x{border-collapse:collapse;table-layout:fixed;width:400px}.x th,.x td{width:200px;padding:3px;border:1px solid #ccc}</style><table class=x><thead><tr><th>신청일</th><th>사원</th></tr></thead></table><div style="height:70px"></div><table class=x><tbody><tr><td>합계</td><td>9</td></tr><tr><td>평균</td><td>3</td></tr></tbody></table>`, [
    ['신청일', 'right', 'table', 1, S('신청일|사원')], ['신청일', 'right', 'body', 1, []], ['합계', 'right', 'table', 1, S('합계|9\n평균|3')]]],
  ['나란한표', `<style>.x{border-collapse:collapse;table-layout:fixed;width:240px}.x th,.x td{width:120px;padding:3px;border:1px solid #ccc}</style><div style="display:flex;gap:60px;align-items:flex-start"><table class=x><thead><tr><th>신청일</th><th>사원</th></tr></thead></table><table class=x><tbody><tr><td>합계</td><td>9</td></tr><tr><td>평균</td><td>3</td></tr></tbody></table></div>`, [
    ['신청일', 'right', 'table', 1, S('신청일|사원')], ['합계', 'right', 'table', 1, S('합계|9\n평균|3')]]],
  ['붙은두표', `<style>.x{border-collapse:collapse;table-layout:fixed;width:400px}.x th,.x td{width:200px;padding:3px;border:1px solid #ccc}</style><table class=x><thead><tr><th>신청일</th><th>사원</th></tr></thead><tbody><tr><td>12-01</td><td>김</td></tr></tbody></table><table class=x><tbody><tr><td>합계</td><td>9</td></tr><tr><td>평균</td><td>3</td></tr></tbody></table>`, [
    ['합계', 'right', 'table', 1, S('합계|9\n평균|3')], ['신청일', 'right', 'table', 1, S('신청일|사원\n12-01|김')]]],
  ['머리글없는빈표', `<style>.g{width:400px;border:1px solid #999}.g [role=row]{display:flex}.g [role=row]>*{width:200px;padding:4px;box-sizing:border-box}</style><div role=grid class=g><div role=row><div role=gridcell>신청일</div><div role=gridcell>사원</div></div></div>`, [
    ['신청일', 'right', 'table', 1, S('신청일|사원')], ['신청일', 'right', 'body', 1, []]]],
  ['빈칸머리글', `<table class=t><thead><tr><th>신청일</th><th style="width:30px"></th><th>사원</th></tr></thead><tbody></tbody></table>`, [['신청일', 'right', 'table', 1, S('신청일||사원')]]],
  ['따로빈열', `<style>.x{border-collapse:collapse;table-layout:fixed;width:390px}.x th,.x td{width:130px;padding:3px;border:1px solid #ccc}</style><div><table class=x><thead><tr><th>번호</th><th></th><th>제목</th></tr></thead></table></div><div><table class=x><tbody><tr><td>1</td><td></td><td>가</td></tr><tr><td>2</td><td></td><td>나</td></tr></tbody></table></div>`, [
    ['번호', 'right', 'table', 1, S('번호||제목\n1||가\n2||나')]]],
  ['폭0열', `<style>.g{width:404px;position:relative}.g [role=row]{display:flex}.g [role=row]>*{width:200px;height:24px;box-sizing:border-box;overflow:hidden}.g [role=row]>.o{width:0}</style><div role=grid class=g>${[['번호', '열쇠', '제목'], ['1', 'K1', '가'], ['2', 'K2', '나']].map((r, i) => `<div role=row>${r.map((c, k) => `<div role=${i ? 'gridcell' : 'columnheader'}${k === 1 ? ' class=o' : ''}>${c}</div>`).join('')}</div>`).join('')}</div>`, [
    ['번호', 'right', 'table', 1, S('번호|제목\n1|가\n2|나')]]],
];

/* 무작위 표: 정답 격자를 먼저 만들고 그 모양대로 html 로 */
function makeTables(n, seed) {
  let x = seed; const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) >>> 8) / 0x7fffff, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
  const HEAD = ['번호', '문서번호', '제목', '기안자', '부서', '기안일', '상태', '금액(원)', '비고', '처리 결과', '수량'], WORDS = ['휴가 신청', '홍길동', '총무팀', '2026-12-22', '1,200', '진행', '완료', '(30)', '3-2', '0012', '비품 구매 품의', 'A-1', '가나다 라마바', '-', '50%'], out = [];
  for (let i = 0; i < n; i++) {
    const cols = int(2, 6), rows = int(1, 8), sep = maybe(0.3), slip = sep && maybe(0.4), grid = !sep && maybe(0.2), heads = HEAD.map(h => [rnd(), h]).sort((a, b) => a[0] - b[0]).slice(0, cols).map(h => h[1]), W = Array.from({ length: cols }, () => int(80, 200)), truth = [], html = [];
    const two = !sep && !grid && cols >= 4 && maybe(0.3), g = two ? int(1, cols - 3) : 0;   // 두 줄 머리글: g·g+1 열이 '묶음' 아래
    const hd = (h, a = '') => `<th${a}>${maybe(0.2) ? `<button>${h}</button>` : h}${maybe(0.15) ? ' <span>▲</span>' : ''}</th>`;
    if (two) {
      truth.push(heads.map((h, k) => (k === g ? '묶음' : k === g + 1 ? '' : h)), heads.map((h, k) => (k === g || k === g + 1 ? h : '')));
      html.push(`<tr>${heads.map((h, k) => (k === g ? hd('묶음', ' colspan=2') : k === g + 1 ? '' : hd(h, ' rowspan=2'))).join('')}</tr><tr>${hd(heads[g])}${hd(heads[g + 1])}</tr>`);
    } else { truth.push(heads); html.push(grid ? `<div role=row>${heads.map((h, k) => `<div role=columnheader style="width:${W[k]}px">${h}</div>`).join('')}</div>` : `<tr>${heads.map(h => hd(h)).join('')}${sep && !slip ? '<th></th>' : ''}</tr>`); }
    const hold = Array(cols).fill(0), body = [];   // hold = 위에서 내려온 합친 칸이 남은 줄 수
    for (let r = 0; r < rows; r++) {
      const t = Array(cols).fill(''), cells = []; let k = 0;
      while (k < cols) {
        if (hold[k]) { hold[k]--; k++; continue; }
        const v = k === 0 ? String(rows - r) : maybe(0.15) ? '' : pick(WORDS), how = grid ? 'text' : pick(['text', 'text', 'text', 'link', 'input', 'select', 'br', 'btn', 'bold']);
        let wide = 1, tall = 1; if (!grid && k && maybe(0.08)) while (k + wide < cols && !hold[k + wide] && wide < 3) wide++; if (!grid && r + 1 < rows && maybe(0.1)) tall = int(2, Math.min(3, rows - r));
        const in_ = !v ? (how === 'input' ? '<input value="" style="width:50px">' : '') : how === 'link' ? `<a href="#">${v}</a>` : how === 'input' ? `<input value="${v}" style="width:60px">` : how === 'select' ? `<select><option>모름<option selected>${v}</select>` : how === 'br' ? v.replace(' ', '<br>') : how === 'btn' ? `${v} <button>보기</button>` : how === 'bold' ? `<b>${v[0]}</b>${v.slice(1)}` : v;
        t[k] = v; cells.push(grid ? `<div role=gridcell style="width:${W[k]}px">${in_}</div>` : `<td${wide > 1 ? ` colspan=${wide}` : ''}${tall > 1 ? ` rowspan=${tall}` : ''}>${in_}</td>`); for (let w = 0; w < wide; w++) hold[k + w] = tall - 1; k += wide;
      }
      body.push(t); html.push(grid ? `<div role=row>${cells.join('')}</div>` : `<tr>${cells.join('')}</tr>`);
    }
    const cg = `<colgroup>${W.map(w => `<col style="width:${w}px">`).join('')}`, sum = W.reduce((a, b) => a + b, 0), all = [...truth, ...body];
    const tbl = grid ? `<div role=grid id=tb>${html.join('')}</div>` : sep ? `<div><table class=t style="table-layout:fixed;width:${sum + 17}px">${cg}${slip ? '' : '<col style="width:17px">'}</colgroup><thead>${html[0]}</thead></table></div><div class=roll style="overflow-y:scroll;height:${pick([70, 400])}px;width:${sum + 17}px"><table class=t id=tb style="table-layout:fixed;width:${sum}px">${cg}</colgroup><tbody>${html.slice(1).join('')}</tbody></table></div>`
      : maybe(0.3) ? `<div class=roll style="overflow:auto;height:120px;width:${sum + 20}px"><table class=t id=tb style="width:${sum}px"><thead>${html[0]}</thead><tbody>${html.slice(1).join('')}</tbody></table></div>` : `<table class=t id=tb style="width:${sum}px"><thead>${html[0]}</thead><tbody>${html.slice(1).join('')}</tbody></table>`;
    out.push({ kind: slip ? '머리글어긋남' : sep ? '머리글따로' : grid ? '격자' : two ? '두줄머리글' : '보통', html: `<style>[role=row]{display:flex}[role=row]>*{padding:3px;box-sizing:border-box}</style><p>조회 결과 ${rows}건</p>${tbl}<p>끝</p><script>document.querySelectorAll('.roll').forEach(e => { e.scrollTop = ${int(0, 90)}; });</script>`, heads, all, body: body, by: two && maybe(0.5) ? heads[g] : heads[two ? 0 : int(0, cols - 1)] });
  }
  return out;
}

/* ---------- 화면 → 요소 나무 → 물음 ---------- */
const TREES = [], ASK = [], N = Number(process.env.N) || 200, RAND = makeTables(N, Number(process.env.SEED) || 20261222), clean = g => g.filter(r => r.some(c => c !== '')).map(r => r.join('\t')).join('\n');
const browser = await pw.chromium.launch(), shots = [];
await Promise.all([0, 1, 2, 3].map(async w => {
  const p = await browser.newPage();
  for (let i = w; i < PAGES.length + RAND.length; i += 4) {
    const fixed = i < PAGES.length, html = fixed ? PAGES[i][1] : RAND[i - PAGES.length].html, t = []; await p.setContent(PAGE(html));
    for (const [k, [vw, vh, s]] of SIZES.entries()) { if (!fixed && k !== i % 3) continue; await p.setViewportSize({ width: vw, height: vh }); t.push((await uiaNodes(p, { scale: s, dx: 3 * k, dy: 2 * k })).nodes); }
    shots[i] = t;
  }
}));
await browser.close();
PAGES.forEach(([name, , qs], i) => { const base = TREES.push(...shots[i]) - 3; qs.forEach(([t, m, kind, n, e]) => [0, 1, 2].forEach(k => ASK.push({ no: base + k, q: [t, m, kind, String(n)], tag: '화면', expect: e instanceof RegExp ? e : clean(e), say: `${name}/${k} ${t}` }))); });
RAND.forEach((r, i) => {
  const no = TREES.push(shots[PAGES.length + i][0]) - 1, say = `무작위 ${i} ${r.kind}`, add = (t, m, kind, e) => ASK.push({ no, q: [t, m, kind, '1'], tag: '무작위', kind: r.kind, expect: clean(e), say });
  add(r.by, 'right', 'table', r.all); add(r.by, 'right', 'body', r.body); add('tb', 'id', 'table', r.all); add('tb', 'id', 'body', r.body);
});
ASK.forEach((a, i) => { a.id = 'a' + i; });
const esc = s => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t'), un = s => s.replace(/\\(\\|n|t)/g, (_, c) => ({ n: '\n', t: '\t', '\\': '\\' }[c]));
const tf = path.join(out, 'trees.txt'), af = path.join(out, 'ask.txt'); fs.writeFileSync(tf, TREES.map(t => ['#', ...t.map(n => n.join('\t'))].join('\n')).join('\n') + '\n'); fs.writeFileSync(af, ASK.map(a => [a.id, a.no, ...a.q].join('\t')).join('\n') + '\n');

const run = {
  'C#': () => { const r = runCs(out, G.REC_CS, String.raw`  static string Q(string s) { return s.Replace("\\", "\\\\").Replace("\n", "\\n").Replace("\t", "\\t"); }
  static string Asks(string tf, string af) { int last = -1; FakeUia.Load(tf); foreach (string l in System.IO.File.ReadAllLines(af)) { string[] q = l.Split('\t'); string v; int n = int.Parse(q[1]); if (n != last) { FakeUia.Use(n, "doc"); last = n; }
    try { ReadHit h = McNear.ReadText(System.Windows.Automation.AutomationElement.RootElement.FakeKids[0], q[2], q[3], q[4], int.Parse(q[5])); v = h.Ok ? "=" + Q(h.Text) + (h.Bare ? "\t1" : "\t0") : "!" + h.Why; } catch (Exception e) { v = "ERR " + Q(e.ToString()); } Console.WriteLine(q[0] + " " + v); } return "ok"; }`,
    [['asks', `return Asks(${qCs(tf)}, ${qCs(af)});`]]); ok(r.compiled && r.got.asks === 'ok', '녹화기 C# 컴파일·실행 ' + (r.err || '').slice(0, 400)); return r.got; },
  PS: () => { const g = runPs(out, T.pwsh, G.genPS1(LOOP), [`[FakeUia]::Load(${qPs(tf)}); $last = -1`, `foreach($l in [System.IO.File]::ReadAllLines(${qPs(af)})){ $q = $l.Split("\`t"); if([int]$q[1] -ne $last){ $last = [int]$q[1]; [FakeUia]::Use($last, "doc") }`,
    '  if(ReadWeb $q[2] $q[3] $q[4] "" $q[5] 1 0 $false){ "$($q[0]) =" + $script:webText.Replace("\\", "\\\\").Replace("`n", "\\n").Replace("`t", "\\t") + "`t" + [int]$script:webBare } else { "$($q[0]) !" + $script:webNear } }']); ok(!g.err.trim(), 'PS: 오류 없이 끝남 ' + g.err.slice(0, 400)); return keyed(g.out); },
  파이썬: () => { const sf = path.join(out, 'ask.json'); fs.writeFileSync(sf, JSON.stringify({ trees: TREES, ask: ASK.map(a => [a.id, a.no, ...a.q]) }));
    const g = runPy(out, T.py, G.genPY(LOOP), [`S = json.load(open(${JSON.stringify(sf)}, encoding='utf-8')); last = None`, 'for i, no, t, m, k, n in S["ask"]:', '    if no != last: build(S["trees"][no], "doc"); last = no',
      '    v = g["read_web"](t, m, k, "", n, 1, 0); print(i, "=" + v.replace("\\\\", "\\\\\\\\").replace("\\n", "\\\\n").replace("\\t", "\\\\t") + "\\t" + str(int(g["_rd_bare"][0])) if v is not None else "!" + g["_web_near"][0])'].join('\n')); ok(!g.err.trim(), '파이썬: 오류 없이 끝남 ' + g.err.slice(-400)); return keyed(g.out); },
};
const judge = (a, g) => {
  if (g === undefined) return '답 없음'; if (g.startsWith('ERR')) return g.slice(0, 300);
  if (g[0] === '!') return a.expect instanceof RegExp ? (a.expect.test(g) ? '' : '까닭이 다름: ' + g) : '못 읽음: ' + g;
  const v = un(g.slice(1).split('\t')[0]); return a.expect instanceof RegExp ? '안 읽어야 하는데 읽음: ' + JSON.stringify(v) : v === a.expect ? '' : '다른 표: ' + JSON.stringify(v);
};
for (const [lang, on] of [['C#', T.cs && want('cs')], ['PS', T.pwsh && want('ps')], ['파이썬', T.py && want('py')]]) {
  if (!on) { notes.push(lang + ' 건너뜀'); continue; }
  const g = run[lang](); ASK.forEach(a => { a[lang] = g[a.id]; });
  for (const tag of ['화면', '무작위']) { const L = ASK.filter(a => a.tag === tag), bad = L.map(a => [a, judge(a, a[lang])]).filter(x => x[1]); ok(!bad.length, `${lang} ${tag}: 어긋남 ${bad.length}/${L.length}\n${bad.slice(0, process.env.SHOW ? 40 : 3).map(([a, w]) => `    ${a.say} ${a.q.join(' ')} → ${w}\n      기대 ${a.expect instanceof RegExp ? a.expect : JSON.stringify(a.expect)}`).join('\n')}`); }
}
for (const [a, b] of [['C#', '파이썬'], ['C#', 'PS'], ['PS', '파이썬']]) { const L = ASK.filter(x => x[a] !== undefined && x[b] !== undefined), d = L.filter(x => x[a] !== x[b]); if (L.length) ok(!d.length, `${a} = ${b}: 다름 ${d.length}/${L.length} ${d.slice(0, 3).map(x => `${x.say} ${x.q.join(' ')}: ${x[a]} ↔ ${x[b]}`).join(' | ')}`); }
for (const l of ['C#', 'PS', '파이썬'].filter(l => ASK.some(a => a[l] !== undefined))) { const b = ASK.filter(a => a.tag === '화면' && a[l] && a[l][0] === '=' && ['=0', '=1'].includes('=' + a[l].slice(-1))), EMPTY = /^(빈목록\/\d+ 신청일|빈표\/|떨어진표\/\d+ 신청일|나란한표\/\d+ 신청일|머리글없는빈표\/|빈칸머리글\/)/, bad = b.filter(a => (a[l].slice(-1) === '1') !== EMPTY.test(a.say)); ok(b.filter(a => EMPTY.test(a.say)).length >= 24 && !bad.length, `${l} 머리글뿐인 표만 "줄 없음": 어긋남 ${bad.length} ${bad.slice(0, 4).map(a => a.say)}`); }
/* ---------- 3) 기다리기와 변수에 담기: 생성된 동작 그대로, 화면이 도중에 바뀜 ---------- [이름, 동작, 처음 화면, [[그 ms 뒤, 화면]], 누를 키, 기대 {표}, 화면·기록에 있을 말, 없을 말, 기다린 ms]. 같은 묶음 안에서는 이어서 실행 (fresh 가 지난번을 기억) */
const P1 = '기본', P2 = '합친칸', at = (name, k = 0) => ASK.find(a => a.say.startsWith(`${name}/${k} `)).no, txt = (name, kind, t) => PAGES.find(p => p[0] === name)[2].find(q => q[2] === kind && (!t || q[0] === t))[4], A = clean(txt(P1, 'table', '번호')), Ab = clean(txt(P1, 'body', '번호')), M = clean(txt('빈목록', 'table', '신청일'));
const FLOW = [
  [['그냥 읽기', RD({}), P1, [], [], A, ['   {표} = 표 4줄 × 4칸 — 첫 줄: 번호 | 제목 | 기안자 | 금액', '   → {표} 읽음 (표 4줄 × 4칸)'], ['홍길동'], 0]],
  [['머리글 빼기', RD({ head: false }), P1, [], [], Ab, ['표 3줄 × 4칸 — 첫 줄: 1 | 휴가 신청'], [], 0]],
  [['머리글뿐', RD({ near: '신청일' }), '빈목록', [], [], M, ['표 1줄 × 3칸', '[주의] {표}: 표에 머리글만 있고 줄이 없어요'], [], 0]],
  [['머리글뿐인데 머리글 빼기', RD({ near: '신청일', head: false }), '빈목록', [], [], '', ['[주의] {표}: 찾았지만 비어 있어요 (빈 값)'], [], 700]],   // 빈 글이라 한 번 더 봄
  [['줄이 뜰 때까지: 표가 없어짐', RD({ by: 'id', aid: 'e', near: '', fill: true, retries: 5 }), '빈목록', [[1400, '입력칸']], ['skip'], '', ['[멈춤] 표 (id \'e\') 을(를) 읽을 수 없어요 (5번 시도)'], [], 2800]],
  [['줄이 뜰 때까지: 끝내 안 뜸', RD({ near: '신청일', fill: true, retries: 3 }), '빈목록', [], ['skip'], '', ['표는 있는데 아직 줄이 없어요'], [], 1400]],
  [['줄이 뜰 때까지: 처음부터 있음', RD({ fill: true, retries: 5 }), P1, [], [], A, ['표 4줄'], ['멈춤'], 0]],
  [['줄이 뜰 때까지: 두 번 같을 때 믿음', RD({ near: '번호', fill: true, retries: 8 }), '빈표', [[1400, '반쯤'], [2100, P1]], [], A, ['표 4줄'], ['멈춤'], 2800]],   // 줄이 하나씩 그려지는 중(반쯤)에는 안 읽음
  [['달라질 때까지: 처음 (머리글까지)', RD({ retries: 3 }), P1, [], [], A, [], ['멈춤'], 0], ['달라질 때까지: 바뀜', RD({ id: 'b', head: false, fresh: true, retries: 5 }), P1, [[1400, '머리글없음']], [], clean(txt('머리글없음', 'body')), ['표 2줄 × 2칸'], ['멈춤'], 2100],
    ['달라질 때까지: 안 바뀜', RD({ id: 'b', head: false, fresh: true, retries: 3 }), '머리글없음', [], ['skip'], '', ['지난번에 읽은 것과 똑같아요 (아직 안 바뀌었거나 마지막 쪽이에요)'], [], 1400], ['달라질 때까지: 못 읽은 뒤에도 지난번을 기억', RD({ id: 'b', fresh: true, retries: 2 }), '머리글없음', [], ['skip'], '', ['똑같아요'], [], 700],
    ['달라질 때까지: 멈춘 뒤 F8', RD({ id: 'b', fresh: true, retries: 2 }), '머리글없음', [[1000, P1]], ['retry'], A, ['똑같아요', '표 4줄'], [], 1400]],
  [['다른 변수는 따로 기억', RD({}), P1, [], [], A, [], [], 0], ['다른 변수는 따로 기억 2', RD({ readTo: '표2', fresh: true, retries: 2 }), P1, [], [], A, [], ['멈춤'], 0]],
  [['표가 아닌 글자도 달라질 때까지', RD({ near: '번호', side: 'below', ctype: 'cell', readTo: '첫줄' }), P1, [], [], '1', [], [], 0], ['표가 아닌 글자도 2', RD({ near: '번호', side: 'below', ctype: 'cell', readTo: '첫줄', fresh: true, retries: 4 }), P1, [[700, '격자']], [], '3', [], ['멈춤'], 700]],
  [['마지막 쪽이면 빈 값으로 넘어감', RD({ fresh: true, retries: 2, notfound: 'continue', saveTo: '됨' }), P1, [], [], A, ['됨=1'], [], 0], ['마지막 쪽이면 빈 값으로 넘어감 2', RD({ fresh: true, retries: 2, notfound: 'continue', saveTo: '됨' }), P1, [], [], '', ['빈 값으로 두고 넘어가요', '됨=0'], ['멈춤'], 700]],
  [['비밀 이름의 변수', RD({ readTo: '비밀번호' }), P1, [], [], A, ['{비밀번호} = 표 4줄 × 4칸 (가림)'], ['첫 줄'], 0]],
];
{ const L = FLOW.flat(), to = s => s.readTo, FL = st => ({ ...LOOP, steps: st }), ind = (t, n) => t.map(x => ' '.repeat(n) + x).join('\n'), sw = f => f[3].map(([ms, pg]) => [ms, at(pg)]);
  const code = (gen, fn) => FLOW.map(g => { const l = FL(g.map(f => f[1])); gen(l); return g.map(f => fn(f[1], null)); }).flat();   // gen 을 먼저 불러 비밀 변수 목록을 채움
  const judge3 = (lang, R) => { ok(R.length === L.length, `${lang} 흐름: 다 돌았나 ${R.length}/${L.length}`); L.forEach((f, i) => { const o = R[i]; if (!o) return; const m = `${lang} 흐름 ${f[0]}`, log = o.log.join('\n'); ok(o.v === f[5], `${m}: {표} ${JSON.stringify(o.v)} (기대 ${JSON.stringify(f[5])})`); f[6].forEach(x => ok(log.includes(x), `${m}: '${x}' 없음 — ${log}`)); f[7].forEach(x => ok(!log.includes(x), `${m}: '${x}' 있음 — ${log}`)); ok(o.ms === f[8], `${m}: 기다린 ${o.ms}ms (기대 ${f[8]})`); }); };
  if (T.pwsh && want('ps')) {
    const C = code(G.genPS1, G.psReadStep), body = L.map((f, i) => `$script:LOG = @(); $script:KEYS = @(${f[4].map(qPs).join(', ')}); $script:W = 0; $script:SW = @(${sw(f).map(x => `,@(${x.join(', ')})`).join('; ')}); [FakeUia]::Use(${at(f[2])}, 'doc')${FLOW.some(g => g[0] === f) ? "; $script:readOld = @{}" : ''}\n${C[i].join('\n')}\n'@@' + (ConvertTo-Json -Compress @{ v = [string]$script:MacroVars[${qPs(to(f[1]))}]; log = @($script:LOG${f[1].saveTo ? `; '됨=' + $script:MacroVars['됨']` : ''}); ms = $script:W })`);
    const g = runPs(out, T.pwsh, G.genPS1(FL([RD({ fresh: true })])), [`[FakeUia]::Load(${qPs(tf)})`, '$script:readOld = @{}; $script:webBare = $false; $script:webSame = ""', 'function Write-Host($Object, $ForegroundColor){ $script:LOG += [string]$Object }', "function ErrorPause($m){ $script:LOG += '[멈춤] ' + $m; $k = $script:KEYS[0]; $script:KEYS = @($script:KEYS | Select-Object -Skip 1); return $k }",
      "function WaitMs($ms){ $script:W += [int]$ms; foreach($x in $script:SW){ if($script:W -ge $x[0]){ [FakeUia]::Use($x[1], 'doc') } } }", ...body]);
    ok(!g.err.trim(), 'PS 흐름: 오류 없이 ' + g.err.slice(0, 500)); judge3('PS', g.out.split(/\r?\n/).filter(x => x.startsWith('@@')).map(x => JSON.parse(x.slice(2))));
  }
  if (T.py && want('py')) {
    const C = code(G.genPY, G.pyReadStep), sf = path.join(out, 'flow.json'); fs.writeFileSync(sf, JSON.stringify({ trees: TREES }));
    const g = runPy(out, T.py, G.genPY(FL([RD({ fresh: true })])), [`TR = json.load(open(${JSON.stringify(sf)}, encoding='utf-8'))["trees"]`, 'ST = {}', 'def slp(s):', '    ST["w"] += round(s * 1000)', '    for ms, no in ST["sw"]:', '        if ST["w"] >= ms: build(TR[no], "doc")',
      'class TM:\n    sleep = staticmethod(slp)\n    monotonic = staticmethod(lambda: 0.0)', 'g["time"] = TM; g["print"] = lambda *a: LOG.append(" ".join(map(str, a)))', 'def ep(m, **k): LOG.append("[멈춤] " + m); return ST["keys"].pop(0)', 'g["error_pause"] = ep; g["run_log"] = lambda m: LOG.append(m)',
      ...L.map((f, i) => `LOG.clear(); ST.update(w=0, sw=${JSON.stringify(sw(f))}, keys=${JSON.stringify(f[4])}); build(TR[${at(f[2])}], "doc")${FLOW.some(x => x[0] === f) ? '; g["_read_old"].clear()' : ''}\nexec(${JSON.stringify(C[i].join('\n'))}, g)\nprint('@@' + json.dumps({'v': g['V'][${JSON.stringify(to(f[1]))}], 'log': list(LOG)${f[1].saveTo ? " + ['됨=' + g['V']['됨']]" : ''}, 'ms': ST['w']}, ensure_ascii=False))`)].join('\n'));
    ok(!g.err.trim(), '파이썬 흐름: 오류 없이 ' + g.err.slice(-600)); judge3('파이썬', g.out.split(/\r?\n/).filter(x => x.startsWith('@@')).map(x => JSON.parse(x.slice(2))));
  }
  const f1 = FL([RD({ fresh: true })]), f0 = FL([RD({})]); ok(/InitVars[\s\S]*\$script:readOld = @\{\}   # F10/.test(G.genPS1(f1)) && /init_vars\(\)[\s\S]*_read_old\.clear\(\)   # F10/.test(G.genPY(f1)) && !/readOld = @\{\}   # F10/.test(G.genPS1(f0)) && !/_read_old\.clear/.test(G.genPY(f0)), 'F10 으로 처음부터면 지난번에 읽은 글자도 잊음');
}
/* ---------- 4) 견본 "웹 표를 통째로 엑셀로" 끝까지: 다음 쪽이 늦게(빈 표 → 한 줄 → 다) 떠도 쪽마다 한 번씩, 빠지거나 겹치지 않음 ---------- */
{ const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+tpl.js');
  fs.writeFileSync(joined, strip('app.js') + '\n;' + strip('templates.js').replace(/\ntplInjectUI\(\);[\s\S]*$/, '') + '\n;globalThis.__t = { TEMPLATES, tplBuild };');
  const H = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP] }, joined), mk = () => { const st = H.__t.tplBuild(H.__t.TEMPLATES.find(t => t.id === 'web-table-to-excel')); H.walkSteps(st, s => { if (s.type === 'win') s.title = '목록'; if (s.near === '') s.near = '번호'; ok(!H.stepIssue(s), `견본: 빈칸을 채우면 빨간 표시가 없음 (${s.type} ${H.stepIssue(s)})`); }); return { ...LOOP, steps: st }; };
  const l = mk(), sched = [[[600, '빈표'], [2000, '쪽2반'], [2800, '쪽2']], [[400, '빈표'], [1500, '반쯤']], []].map(x => x.map(([ms, p]) => [ms, at(p)])), body = n => clean(txt(n, 'body', '번호'));   // 다음을 누를 때마다: 화면이 바뀌는 차례. 셋째부터는 '다음' 단추가 없음
  const wantPut = [`cell|A1|${A}`, `next|A|${body('쪽2')}`, `next|A|${body('반쯤')}`, '읽음=0'];
  if (T.pwsh && want('ps')) {
    const PS = H.genPS1(l).replace(/\r/g, ''), P = []; H.emitPS(l.steps, P, '', { g: 0 });
    const g = runPs(out, T.pwsh, PS, [`[FakeUia]::Load(${qPs(tf)})`, `[FakeUia]::Use(${at(P1)}, 'doc'); $script:readOld = @{}; $script:webBare = $false; $script:webSame = ''; $script:W = 0; $script:T0 = 0; $script:SW = @(); $script:NO = 0; $script:PUT = @()`, ...['SetVar', 'GetVar', 'Fill', 'TextCmp'].map(n => psFn(PS, n)),
      'function Write-Host($Object, $ForegroundColor){}; function StepGate($b){ $true }; function ActivateWin($t){}; function WebNow { return $script:W }', "function ErrorPause($m){ throw ('멈춤 ' + $m) }", "function WaitMs($ms){ $script:W += [int]$ms; foreach($x in $script:SW){ if($script:W - $script:T0 -ge $x[0]){ [FakeUia]::Use($x[1], 'doc') } } }",
      `$script:ALL = @(${sched.map(q => `,@(${q.map(x => `,@(${x.join(', ')})`).join('; ')})`).join('; ')})`, "function FindWeb { if($script:NO -ge 2){ $script:lastErr = 'notfound'; return $null }; return @(5, 5) }; function WebWhy { '' }; function ClickAt { $script:SW = $script:ALL[$script:NO]; $script:NO++; $script:T0 = $script:W }",
      "function ExcelTable($f, $sh, $pos, $cell, $col, $val){ $script:PUT += ($pos + '|' + $(if($pos -eq 'next'){ $col } else { $cell }) + '|' + $val); return $true }", ...P, "'@@' + (ConvertTo-Json -Compress @($script:PUT; '읽음=' + (GetVar '읽음')))"], 'tpl');
    const o = g.out.split(/\r?\n/).find(x => x.startsWith('@@')); ok(!g.err.trim() && o && JSON.stringify(JSON.parse(o.slice(2))) === JSON.stringify(wantPut), `PS 견본 끝까지: ${o} ${g.err.slice(0, 500)}\n   기대 ${JSON.stringify(wantPut)}`);
  }
  if (T.py && want('py')) {
    const PY = H.genPY(l).replace(/\r/g, ''), P = []; H.emitPY(l.steps, P, { g: 0 }); const def = n => { const m = new RegExp(`^def ${n}\\([\\s\\S]*?(?=^\\S)`, 'm').exec(PY); return m[0]; }, sf = path.join(out, 'flow.json'); fs.writeFileSync(sf, JSON.stringify({ trees: TREES }));
    const g = runPy(out, T.py, PY, [`TR = json.load(open(${JSON.stringify(sf)}, encoding='utf-8'))["trees"]`, `ST = dict(w=0, t0=0, sw=[], no=0); PUT = []; ALL = ${JSON.stringify(sched)}; build(TR[${at(P1)}], "doc")`, `exec(${JSON.stringify(['get_var', 'fill', 'text_cond'].map(def).join('\n'))}, g)`,
      'def slp(s):\n    ST["w"] += round(s * 1000)\n    for ms, no in ST["sw"]:\n        if ST["w"] - ST["t0"] >= ms: build(TR[no], "doc")', 'class TM:\n    sleep = staticmethod(slp)\n    monotonic = staticmethod(lambda: ST["w"] / 1000)', 'class PG:\n    @staticmethod\n    def click(*a, **k): ST["sw"] = ALL[ST["no"]]; ST["no"] += 1; ST["t0"] = ST["w"]',
      'def ep(m, **k): raise RuntimeError("멈춤 " + m)', 'def et(f, sh, pos, cell, col, val, *a): PUT.append(pos + "|" + (col if pos == "next" else cell) + "|" + val); return True', 'def fw(*a):\n    if ST["no"] < 2: return (5, 5)\n    g["_last_err"][0] = "notfound"; return None',
      'g.update(time=TM, print=lambda *a: None, step_gate=lambda b=False: True, activate_window=lambda t: None, error_pause=ep, excel_table=et, find_web=fw, web_why=lambda: "", _web_pop=lambda: "", pyautogui=PG, _xy=lambda x, y: (x, y), _xl_pend=[None], _xl_spot=[None], _xl_msg=[""])', `exec(${JSON.stringify(P.join('\n'))}, g)`, "print('@@' + json.dumps(PUT + ['읽음=' + g['V']['읽음']], ensure_ascii=False))"].join('\n'), 'pytpl');
    const o = g.out.split(/\r?\n/).find(x => x.startsWith('@@')); ok(!g.err.trim() && o && JSON.stringify(JSON.parse(o.slice(2))) === JSON.stringify(wantPut), `파이썬 견본 끝까지: ${o} ${g.err.slice(-600)}\n   기대 ${JSON.stringify(wantPut)}`);
  }
}
/* 생성된 파이썬에서 같은 이름을 두 번 정하면 앞의 것이 조용히 덮임 (PS·C# 은 갈래가 달라 안 겹침) — 함수·전역·클래스 안의 함수 */
{ const py = G.genPY({ ...LOOP, steps: [RD({ fresh: true }), RD({ id: 'n', act: 'set', ctype: 'any', value: '1' }), { id: 'x', type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'A1', col: 'A', src: 'text', value: '{표}', save: false, many: true }] }), names = [...py.matchAll(/^(?:def|class) (\w+)|^((?:\w+ = [^;\n]*; )*\w+ = )/gm)].flatMap(m => (m[1] ? ['def ' + m[1]] : [...m[2].matchAll(/(\w+) = /g)].map(x => x[1])));
  const defs = names.filter(n => n.startsWith('def ')).map(n => n.slice(4)), cls = [...py.matchAll(/^class (\w+)[^\n]*\n((?: [^\n]*\n|\r?\n)+)/gm)].flatMap(m => [...m[2].matchAll(/^    def (\w+)\(/gm)].map(x => m[1] + '.' + x[1])), twice = L => L.filter((n, i) => L.indexOf(n) !== i);
  ok(defs.length > 60 && !twice(defs).length && !twice(cls).length && !defs.filter(d => names.includes(d)).length, `파이썬: 겹치는 이름 ${[...twice(defs), ...twice(cls), ...defs.filter(d => names.includes(d))]} (함수 ${defs.length})`); }
notes.push(`화면 ${PAGES.length}가지 · 무작위 ${RAND.length} · 물음 ${ASK.length}`);
console.log(`표 통째로 읽기 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ')})`);
process.exit(fail ? 1 : 0);
