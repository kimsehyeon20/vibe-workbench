#!/usr/bin/env python3
"""glassbox_mcp - 글래스박스 기록기를 AI 도구(MCP 클라이언트)에서 부를 수 있게 하는 MCP 서버.

표준 입출력(stdio)으로 MCP(JSON-RPC 2.0) 메시지를 주고받는다. 표준 라이브러리만 사용.
glassbox.py 와 같은 폴더에 두고 실행한다.

  Claude Code : claude mcp add glassbox -- python /절대경로/glassbox_mcp.py
  JSON 설정   : {"mcpServers": {"glassbox": {"command": "python", "args": ["/절대경로/glassbox_mcp.py"]}}}

도구
  glassbox_run      프로그램을 한 번 실행해 기록하고, 결과를 글로 요약해 돌려준다
  glassbox_scan     실행 없이 뼈대(함수·호출·SQL·DB 표)만 읽어 요약
  glassbox_summary  이미 있는 기록 파일(기본: 마지막 기록)을 글로 요약

stdout 에는 MCP 메시지만 쓴다. 대상 프로그램은 별도 프로세스로 돌리고 출력은 모아서 결과에 붙인다.
"""
import json
import os
import shlex
import subprocess
import sys

sys.dont_write_bytecode = True  # 이 폴더에 __pycache__ 를 만들지 않음
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import glassbox  # noqa: E402  (같은 폴더)

GLASSBOX = os.path.join(HERE, "glassbox.py")
VIEWER = "https://kimsehyeon20.github.io/vibe-workbench/apps/glassbox/"
SERVER_INFO = {"name": "glassbox", "version": glassbox.VERSION}
OUT_TAIL = 60  # 결과에 붙일 프로그램 출력 줄 수

COMMON = {
    "cwd": {"type": "string", "description": "사용자 프로젝트 폴더의 절대 경로. 이 폴더 안의 .py 파일과 SQLite DB 를 기록 대상으로 본다."},
    "python": {"type": "string", "description": "쓸 파이썬 실행 파일 (선택). 프로젝트 가상환경이 있으면 그 python 경로. 기본: 이 서버를 띄운 python"},
}
TOOLS = [
    {
        "name": "glassbox_run",
        "description": (
            "사용자의 Python 프로그램을 한 번 실행하면서 무엇이 어떻게 흘렀는지 기록한다: 함수 호출 트리와 인자·반환값 모양, "
            "SQLite 쿼리(읽기/쓰기), 신경망 층(직접 만든 NumPy 층, PyTorch nn.Module)의 입출력 모양, 실행되지 않은 함수, "
            "오류가 났다면 오류 위치(내 코드 줄), 오래 걸린 함수, 실행 중 바뀐 프로젝트 파일. "
            "프로그램 코드는 고치지 않는다. 결과로 실행 흐름 요약 글과 기록 파일 경로(3D 뷰어에서 열 수 있음)를 돌려준다. "
            "버그 원인 찾기, 데이터가 DB→전처리→모델→DB 로 어떻게 지나가는지 확인할 때 쓴다."
        ),
        "inputSchema": {
            "type": "object",
            "properties": dict(COMMON, **{
                "command": {"type": "string", "description": "실행할 명령. 예: 'python predict.py --n 3' 또는 'python -m app.main'"},
                "full": {"type": "boolean", "description": "true 면 층별 실제 숫자·가중치까지 저장 (입력 1건 실행일 때만 권장). 기본 false"},
                "no_source": {"type": "boolean", "description": "true 면 기록 파일에 코드 글을 넣지 않음. 기본 false (비밀값 모양은 *** 로 가려 넣음)"},
                "timeout_sec": {"type": "integer", "description": "최대 실행 시간(초). 기본 600"},
                "lines": {"type": "integer", "description": "요약 최대 줄 수. 기본 250"},
            }),
            "required": ["cwd", "command"],
        },
    },
    {
        "name": "glassbox_scan",
        "description": "프로그램을 실행하지 않고 프로젝트의 뼈대를 읽는다: 파일별 함수, 함수가 부르는 함수, 코드 속 SQL, SQLite DB 표·열·외래키. 실행이 위험하거나 오래 걸릴 때 쓴다.",
        "inputSchema": {"type": "object", "properties": dict(COMMON, **{"lines": {"type": "integer", "description": "요약 최대 줄 수. 기본 250"}}), "required": ["cwd"]},
    },
    {
        "name": "glassbox_summary",
        "description": "이미 만든 글래스박스 기록 파일을 글로 요약한다(구조 점검 칸 포함). trace 를 비우면 cwd 프로젝트의 마지막 기록을 쓴다.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "cwd": COMMON["cwd"],
                "trace": {"type": "string", "description": "기록 파일(.json) 경로 (선택)"},
                "lines": {"type": "integer", "description": "요약 최대 줄 수. 기본 250"},
            },
        },
    },
    {
        "name": "glassbox_diff",
        "description": (
            "두 실행 기록을 비교해 동작이 같은지 판정한다: 종료 코드·오류, 프로그램 출력, DB 쓰기 쿼리·행 수 변화, "
            "같은 인자를 받은 함수의 반환값, 실행 중 바뀐 파일, 모델 층. 구조 변화(함수 추가·삭제·이동, 모듈 의존, 구조 점검 지표)도 보여 준다. "
            "리팩터링(구조 정리) 전에 glassbox_run 으로 한 번, 고친 뒤 같은 명령으로 한 번 기록하고 이 도구로 비교한다. "
            "before·after 를 비우면 cwd 프로젝트의 마지막 두 기록(오래된 쪽이 전)을 쓴다."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "cwd": COMMON["cwd"],
                "before": {"type": "string", "description": "고치기 전 기록 파일(.json) 경로 (선택)"},
                "after": {"type": "string", "description": "고친 뒤 기록 파일(.json) 경로 (선택)"},
            },
        },
    },
]


def log(msg):
    sys.stderr.write("[glassbox-mcp] %s\n" % msg)
    sys.stderr.flush()


def send(obj):
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n"
    sys.stdout.buffer.write(data.encode("utf-8"))
    sys.stdout.buffer.flush()


def text_result(text, is_error=False):
    res = {"content": [{"type": "text", "text": text}]}
    if is_error:
        res["isError"] = True
    return res


def project_dir(args):
    cwd = args.get("cwd") or os.getcwd()
    cwd = os.path.abspath(os.path.expanduser(cwd))
    if not os.path.isdir(cwd):
        raise ValueError("cwd 폴더가 없어요: " + cwd)
    return cwd


def run_glassbox(argv, cwd, python=None, timeout=600):
    """glassbox.py 를 별도 프로세스로 돌린다. (출력 전체, 종료 코드, 기록 파일 경로)"""
    exe = python or sys.executable
    env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONDONTWRITEBYTECODE="1")
    try:
        p = subprocess.run([exe, GLASSBOX] + argv, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=timeout)
        out = p.stdout.decode("utf-8", "replace")
        code = p.returncode
    except subprocess.TimeoutExpired as e:
        out = (e.stdout or b"").decode("utf-8", "replace") + "\n[glassbox-mcp] %d초가 지나 멈춤" % timeout
        code = -1
    except FileNotFoundError:
        raise ValueError("파이썬을 찾을 수 없어요: " + exe)
    trace = None
    for line in out.splitlines():
        if line.startswith("[glassbox] 저장: "):
            trace = line[len("[glassbox] 저장: "):].rsplit(" (", 1)[0].strip()
    return out, code, trace


def summary_of(path, lines):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    return glassbox.summarize(data, max_lines=lines or 250)


def tail(text, n):
    rows = [ln for ln in text.splitlines() if not ln.startswith("[glassbox]") and ln.strip("-") != ""]
    if len(rows) > n:
        return ["… (앞 %d줄 생략)" % (len(rows) - n)] + rows[-n:]
    return rows


def tool_run(args):
    cwd = project_dir(args)
    command = args.get("command")
    if not command:
        raise ValueError("command 가 필요해요. 예: 'python predict.py'")
    parts = command if isinstance(command, list) else shlex.split(command, posix=(os.name != "nt"))
    argv = ["run"] + (["--full"] if args.get("full") else []) + (["--no-source"] if args.get("no_source") else []) + ["--"] + parts
    out, code, trace = run_glassbox(argv, cwd, args.get("python"), int(args.get("timeout_sec") or 600))
    if not trace or not os.path.isfile(trace):
        return text_result("기록 파일이 만들어지지 않았어요 (종료 코드 %s).\n\n%s" % (code, "\n".join(tail(out, OUT_TAIL))), True)
    body = [
        "기록 파일: " + trace,
        "3D로 보기: %s 를 열고 [열기]로 이 파일 선택 (파일은 기기 밖으로 안 나감)" % VIEWER,
        "프로그램 종료 코드: %s" % code,
        "",
        summary_of(trace, args.get("lines")),
    ]
    prog = tail(out, OUT_TAIL)
    if prog:
        body += ["", "## 프로그램 출력 (끝부분)"] + prog
    return text_result("\n".join(body))


def tool_scan(args):
    cwd = project_dir(args)
    out, code, trace = run_glassbox(["scan"], cwd, args.get("python"), 300)
    if not trace or not os.path.isfile(trace):
        return text_result("뼈대를 읽지 못했어요.\n\n" + "\n".join(tail(out, OUT_TAIL)), True)
    return text_result("기록 파일: %s\n\n%s" % (trace, summary_of(trace, args.get("lines"))))


def tool_summary(args):
    path = args.get("trace")
    if path:
        path = os.path.abspath(os.path.expanduser(path))
    else:
        path = glassbox.latest_trace(project_dir(args))
    if not path or not os.path.isfile(path):
        return text_result("기록 파일이 없어요. 먼저 glassbox_run 으로 실행을 기록하세요.", True)
    return text_result("기록 파일: %s\n\n%s" % (path, summary_of(path, args.get("lines"))))


def tool_diff(args):
    fix = lambda p: os.path.abspath(os.path.expanduser(p)) if p else None  # noqa: E731
    before, after = fix(args.get("before")), fix(args.get("after"))
    known = glassbox.list_traces(project_dir(args)) if not (before and after) else []
    if not after:  # 비우면 가장 최근 기록 (before 와 다른 것)
        rest = [p for p in known if p != before]
        after = rest[-1] if rest else None
    if not before:  # 비우면 after 바로 앞 기록
        older = [p for p in known if p != after and (not os.path.isfile(after or "") or os.path.getmtime(p) <= os.path.getmtime(after))]
        before = older[-1] if older else None
    if not before or not after:
        return text_result("비교할 기록이 모자라요. 고치기 전과 후에 glassbox_run 으로 한 번씩 기록하세요.", True)
    for p in (before, after):
        if not os.path.isfile(p):
            return text_result("기록 파일이 없어요: " + p, True)
    text, _code = glassbox.diff_traces(glassbox.load_trace(before), glassbox.load_trace(after), before, after)
    return text_result(text)


HANDLERS = {"glassbox_run": tool_run, "glassbox_scan": tool_scan, "glassbox_summary": tool_summary, "glassbox_diff": tool_diff}


def handle(msg):
    method = msg.get("method")
    mid = msg.get("id")
    params = msg.get("params") or {}
    if mid is None:  # 알림(notifications/*)은 답하지 않는다
        return None
    if method == "initialize":
        version = params.get("protocolVersion") or "2025-06-18"
        return {"jsonrpc": "2.0", "id": mid, "result": {
            "protocolVersion": version,
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": SERVER_INFO,
            "instructions": "Python 프로그램의 실제 실행 흐름(함수 호출·SQLite·신경망 층)을 기록·요약하는 도구. "
                            "코드를 고치지 않는다. 먼저 glassbox_run(cwd, command)을 쓰고, 결과 요약을 근거로 설명·디버깅한다. "
                            "구조를 고칠 때는 고치기 전·후에 같은 명령으로 glassbox_run 을 하고 glassbox_diff 로 동작이 같은지 확인한다.",
        }}
    if method == "ping":
        return {"jsonrpc": "2.0", "id": mid, "result": {}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": mid, "result": {"tools": TOOLS}}
    if method == "tools/call":
        name = params.get("name")
        fn = HANDLERS.get(name)
        if not fn:
            return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32602, "message": "알 수 없는 도구: %s" % name}}
        try:
            result = fn(params.get("arguments") or {})
        except Exception as e:  # 도구 오류는 결과로 알린다
            result = text_result("%s: %s" % (type(e).__name__, e), True)
        return {"jsonrpc": "2.0", "id": mid, "result": result}
    if method in ("resources/list", "prompts/list"):
        key = method.split("/")[0]
        return {"jsonrpc": "2.0", "id": mid, "result": {key: []}}
    return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": "지원하지 않는 메서드: %s" % method}}


def main():
    log("시작 (glassbox %s)" % glassbox.VERSION)
    while True:
        line = sys.stdin.buffer.readline()
        if not line:
            break
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line.decode("utf-8"))
        except ValueError:
            send({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "JSON 을 읽을 수 없어요"}})
            continue
        batch = msg if isinstance(msg, list) else [msg]
        replies = [r for r in (handle(m) for m in batch if isinstance(m, dict)) if r is not None]
        if isinstance(msg, list):
            if replies:
                send(replies)
        elif replies:
            send(replies[0])
    return 0


if __name__ == "__main__":
    sys.exit(main())
