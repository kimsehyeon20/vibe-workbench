'use strict';
// 강의 목록 데이터. 순서 = 실제 수업 순서 (공식 일정표 https://cs329z.stanford.edu/ 기준).
// slides: 공식 슬라이드 PDF 번호 (영상 강의 번호와 다를 수 있음). null 이면 슬라이드 없음.

window.COURSE = {
  code: 'CS329Z',
  title: 'Engineering AI Agents',
  term: '2026년 가을',
  teachers: 'Diyi Yang · Michael Ryan · John Yang',
  site: 'https://cs329z.stanford.edu/',
  playlist: 'https://www.youtube.com/playlist?list=PLPRcF5HR02_U',
  listId: 'PLPRcF5HR02_U',
  slideBase: 'https://web.stanford.edu/class/cs329z/slides/',
};

window.PARTS = [
  { ko: '기초와 전체 그림', en: 'Foundations & Landscape', desc: '에이전트가 무엇이고, 그 두뇌인 LLM이 어떻게 움직이는지 알아요.' },
  { ko: '핵심 부품', en: 'Building Blocks', desc: '에이전트의 기본 부품인 검색(RAG)과 도구 사용을 배워요.' },
  { ko: '프레임워크와 설계', en: 'Frameworks & Agent Design', desc: '부품을 엮는 프레임워크와 검증된 설계 패턴을 배워요.' },
  { ko: '기억과 멀티 에이전트', en: 'Memory & Multi-Agent Systems', desc: '오래 기억하는 법과 여러 에이전트가 함께 일하는 법을 배워요.' },
  { ko: '최적화와 특강', en: 'Optimization', desc: '프롬프트와 모델을 고쳐 성능을 올리는 법, 그리고 실전 벤치마크 이야기를 들어요.' },
  { ko: '데이터', en: 'Data for Agentic Systems', desc: '에이전트를 가르치고 평가하는 데 필요한 데이터를 모으고 고르는 법을 배워요.' },
  { ko: '평가', en: 'Evaluation for Agentic Systems', desc: '에이전트가 정말 잘하는지 제대로 재는 법을 배워요.' },
  { ko: '안전', en: 'Safety', desc: '에이전트가 사고를 치지 않게 지키는 법을 배워요.' },
  { ko: '코딩·능동형 에이전트', en: 'Coding Agents & Proactive Agents', desc: '가장 널리 쓰이는 코딩 에이전트와, 먼저 말을 거는 에이전트의 미래를 봐요.' },
];

window.LECTURES = [
  { id: '01', label: '1강', part: 0, ko: 'AI 에이전트란 무엇인가', en: 'What Are AI Agents? Agentic Systems Explained', who: 'Diyi Yang', date: '2026-09-23', vid: 'DGI4vucR71w', dur: 4176, slides: 'lecture01.pdf' },
  { id: '02', label: '2강', part: 0, ko: '에이전트 개발자를 위한 LLM 기초', en: 'LLMs for Agent Builders: Context Engineering', who: 'Michael Ryan', date: '2026-09-28', vid: 'Vr1NzH8bT44', dur: 4673, slides: 'lecture02.pdf' },
  { id: '03', label: '3강', part: 1, ko: 'RAG: 찾아보고 답하는 AI', en: 'RAG Explained: From BM25 to Agentic RAG', who: 'Diyi Yang', date: '2026-09-30', vid: 'psLc-46GqY0', dur: 4591, slides: 'lecture03.pdf' },
  { id: '04', label: '4강', part: 1, ko: '도구 사용: 함수 호출과 MCP', en: 'How AI Agents Use Tools: Function Calling & MCP', who: 'Diyi Yang', date: '2026-10-05', vid: 's0S38lz6O7M', dur: 4756, slides: 'lecture04.pdf' },
  { id: '05', label: '5강', part: 2, ko: '프레임워크: DSPy와 LangGraph', en: 'DSPy vs. LangGraph: AI Agent Frameworks Explained', who: 'Michael Ryan', date: '2026-10-07', vid: 'q0Q-Hy8TTps', dur: 4634, slides: 'lecture05.pdf' },
  { id: '06', label: '6강', part: 2, ko: '에이전트 설계 패턴: ReAct·CodeAct 외', en: 'AI Agent Design Patterns: ReAct, CodeAct & More', who: 'Michael Ryan', date: '2026-10-12', vid: 'JC_pLC5EX_w', dur: 4611, slides: 'lecture06.pdf' },
  { id: '07', label: '7강', part: 3, ko: '에이전트의 기억: 메모리 구조', en: 'How AI Agent Memory Works: MemGPT & Memory Types', who: 'Michael Ryan', date: '2026-10-14', vid: 'qh5tP6PBZ6U', dur: 4735, slides: 'lecture07.pdf' },
  { id: '08', label: '8강', part: 3, ko: '멀티 에이전트: 여럿이 일하면 더 나을까', en: 'Multi-Agent Systems: When More Agents Help or Hurt', who: 'Michael Ryan', date: '2026-10-19', vid: 'TlX_ft_PQIM', dur: 4736, slides: 'lecture08.pdf' },
  { id: '09', label: '9강', part: 4, ko: '최적화: 프롬프트를 고칠까, 모델을 고칠까', en: 'Optimizing AI Agents: Prompts vs. Weights (GEPA, GRPO)', who: 'Michael Ryan', date: '2026-10-21', vid: 'e_m99aR7_3Q', dur: 4834, slides: 'lecture09.pdf' },
  { id: 'tb', label: '특강', part: 4, ko: 'Terminal-Bench: 터미널 과제로 에이전트 평가하기', en: 'Terminal-Bench: Evaluating AI Agents', who: 'Alex Shaw · Ryan Marten (게스트)', date: '2026-10-26', vid: '7GW-9ug2nvw', dur: 4404, slides: 'lecture10.pdf' },
  { id: '10', label: '10강', part: 5, ko: '에이전트에게 필요한 데이터', en: 'What Data Do AI Agents Need?', who: 'John Yang', date: '2026-10-28', vid: 'HbgZFwWj4vY', dur: 5078, slides: 'lecture11.pdf' },
  { id: '11', label: '11강', part: 5, ko: '더 좋은 데이터: 고르기와 품질 관리', en: 'Better Data for AI Agents: Data Selection & Quality', who: 'John Yang', date: '2026-11-02', vid: 'y2cwbmOy12U', dur: 4498, slides: 'lecture12.pdf' },
  { id: '12', label: '12강', part: 6, ko: '에이전트 평가: 벤치마크 설계', en: 'How to Evaluate AI Agents: Benchmark Design', who: 'John Yang', date: '2026-11-04', vid: '_iVIugwpiUI', dur: 4871, slides: 'lecture13.pdf' },
  { id: 'ng', label: '대담', part: 6, ko: '앤드루 응과의 대담: AI 에이전트 만들기', en: 'Andrew Ng on Building AI Agents', who: 'Andrew Ng · Diyi Yang', date: '2026-11-09', vid: 'aDHf1r6ZZRA', dur: 4251, slides: null },
  { id: '13', label: '13강', part: 6, ko: 'LLM 채점관: AI로 AI 평가하기', en: 'LLM-as-a-Judge: How to Grade AI Agents', who: 'John Yang', date: '2026-11-11', vid: 'J61-q-mk9y0', dur: 4802, slides: 'lecture15.pdf' },
  { id: '14', label: '14강', part: 7, ko: '에이전트 안전: 프롬프트 인젝션과 가드레일', en: 'AI Agent Safety: Prompt Injection & Guardrails', who: 'Diyi Yang', date: '2026-11-18', vid: 'svGRZtwuUs4', dur: 4630, slides: 'lecture17.pdf' },
  { id: '15', label: '15강', part: 8, ko: '코딩 에이전트는 어떻게 일할까', en: 'How Coding Agents Work: SWE-agent & Claude Code', who: 'John Yang', date: '2026-11-30', vid: 'kx6314HoVPI', dur: 4951, slides: 'lecture18.pdf' },
  { id: '16', label: '16강', part: 8, ko: '능동형 에이전트: AI는 언제 먼저 나서야 할까', en: 'Proactive AI Agents: When Should AI Act on Its Own?', who: 'Diyi Yang', date: '2026-12-02', vid: 'qGPH0rxoBwE', dur: 3730, slides: 'lecture19.pdf' },
];
