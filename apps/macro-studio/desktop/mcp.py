# -*- coding: utf-8 -*-
"""매크로 설계소 ↔ AI 에이전트 연결 (MCP). Claude Code·Codex 같은 프로그램이 켜서 씀 — 사람이 직접 열 일은 없음.

여기서는 부탁을 전달만 함: 표준 입력으로 온 부탁 → program\\agent 폴더의 쪽지(.ask) → 열려 있는 프로그램 창이 하고 → 답 쪽지(.ans) → 표준 출력.
인터넷에 나가지 않고 포트도 열지 않음. 프로그램의 [🔌 AI 에이전트 연결]에서 켜 두지 않으면(agent\\on.txt 없음) 아무것도 안 함.
파이썬이 없는 PC 는 같은 일을 mcp.ps1 이 함 → 규칙을 바꾸면 두 곳 다 (mcp_test 가 둘을 같은 시험으로 봄).
"""
import json
import os
import re
import subprocess
import sys
import threading
import time
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BOX = os.path.join(HERE, 'agent')
KNOWN = ('2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05')   # 아는 약속(프로토콜) 판
OFF = '매크로 설계소의 AI 에이전트 연결이 꺼져 있어요. 사용자에게 프로그램에서 [🔌 AI 에이전트 연결] → [연결 켜기]를 눌러 달라고 하세요.'
LATE = '매크로 설계소를 켜는 중이에요. 10초쯤 뒤에 같은 부탁을 다시 하세요. 계속 이러면 사용자에게 STUDIO.bat 을 열어 달라고 하세요.'
SLOW = '프로그램이 아직 답하지 않아요. 창에 묻는 상자가 떠 있는지 사용자에게 확인을 부탁한 뒤 다시 해 보세요.'
PICK, OPEN, WAIT = 2.5, 40, 55   # 쪽지를 가져가기를 기다리는 초 · 프로그램을 켠 뒤 기다리는 초 · 답을 기다리는 초

out_lock = threading.Lock()
gone = set()          # 부른 쪽이 그만둔 부탁의 번호
who = {'name': ''}
started = {'at': -1e9}


def send(o):
    b = json.dumps(o, ensure_ascii=True, separators=(',', ':')).encode('ascii') + b'\n'
    with out_lock:
        sys.stdout.buffer.write(b)
        sys.stdout.buffer.flush()


def say(text, bad=True):
    return {'content': [{'type': 'text', 'text': text}], 'isError': bad}


def spec():
    with open(os.path.join(HERE, 'mcp-tools.json'), encoding='utf-8-sig') as f:
        return json.load(f)


def start_program():
    """프로그램 켜기. 탐색기에게 부탁함 → 이 연결이나 AI 프로그램을 꺼도 창은 그대로 남음"""
    bat = os.path.join(ROOT, 'STUDIO.bat')
    if os.name != 'nt' or not os.path.isfile(bat):
        return
    try:
        subprocess.Popen([os.path.join(os.environ.get('SystemRoot', r'C:\Windows'), 'explorer.exe'), bat], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, close_fds=True)
    except OSError:
        os.startfile(bat)


def drop(p):
    for _ in range(5):
        try:
            os.remove(p)
            return
        except FileNotFoundError:
            return
        except OSError:   # 백신이 잠깐 잡고 있음
            time.sleep(0.05)


def ask(line, rid):
    """부탁 하나를 프로그램 창에 전하고 답을 기다림 → tools/call 의 결과. 부른 쪽이 그만두면 None"""
    if not os.path.isfile(os.path.join(BOX, 'on.txt')):
        return say(OFF)
    n = uuid.uuid4().hex
    q, a, t = os.path.join(BOX, n + '.ask'), os.path.join(BOX, n + '.ans'), os.path.join(BOX, n + '.tmp')
    try:
        with open(t, 'w', encoding='utf-8', newline='') as f:
            json.dump({'who': who['name'], 'raw': line}, f, ensure_ascii=True)
        os.replace(t, q)
    except OSError as e:
        drop(t)
        return say('프로그램 폴더에 쓸 수 없어요: %s' % (e.strerror or e))
    t0, took, tried = time.monotonic(), None, False
    try:
        while True:
            now = time.monotonic()
            if rid in gone:
                return None
            if os.path.isfile(a):
                try:
                    with open(a, encoding='utf-8-sig') as f:
                        return json.load(f)
                except (OSError, ValueError):   # 잠깐 잠겨 있음
                    if took and now - took > WAIT:
                        return say(SLOW)
            elif took is None and not os.path.isfile(q):
                took = now
            elif took is None and now - t0 > PICK and not tried:   # 가져가지 않음 = 프로그램이 꺼져 있음
                tried = True
                if now - started['at'] > 30:
                    started['at'] = now
                    start_program()
            elif took is None and now - t0 > OPEN:
                return say(LATE)
            elif took and now - took > WAIT:
                return say(SLOW)
            time.sleep(0.05)
    finally:
        drop(q)
        drop(a)


def answer(m, line):
    """부탁 하나 → 답 하나. 알림(id 없음)은 None"""
    rid, what, p = m.get('id'), m.get('method'), m.get('params') if isinstance(m.get('params'), dict) else {}
    if what == 'notifications/cancelled':
        gone.add(p.get('requestId'))
    if rid is None or not isinstance(what, str):
        return None   # 알림이거나, 우리가 보낸 적 없는 부탁의 답
    ok = lambda r: {'jsonrpc': '2.0', 'id': rid, 'result': r}
    no = lambda c, t: {'jsonrpc': '2.0', 'id': rid, 'error': {'code': c, 'message': t}}
    if what == 'ping':
        return ok({})
    if what == 'initialize':
        c, v, s = p.get('clientInfo') if isinstance(p.get('clientInfo'), dict) else {}, p.get('protocolVersion'), spec()
        who['name'] = re.sub(r'[\x00-\x1f]', ' ', str(c.get('title') or c.get('name') or ''))[:60]
        return ok({'protocolVersion': v if v in KNOWN else KNOWN[0], 'capabilities': {'tools': {}}, 'serverInfo': {'name': s['name'], 'title': s['title'], 'version': s.get('version') or '1'}, 'instructions': s['instructions']})
    if what == 'tools/list':
        return ok({'tools': spec()['tools']})
    if what == 'tools/call':
        if p.get('name') not in [t['name'] for t in spec()['tools']]:
            return no(-32602, '모르는 도구예요: %s' % p.get('name'))
        r = ask(line, rid)
        return None if r is None else ok(r)
    return no(-32601, '모르는 부탁이에요: %s' % what)


def one(m, line):
    try:
        r = answer(m, line)
    except Exception as e:   # 하나가 잘못돼도 연결은 살아 있게
        r = None if m.get('id') is None else {'jsonrpc': '2.0', 'id': m['id'], 'error': {'code': -32603, 'message': '%s: %s' % (type(e).__name__, e)}}
    if r is not None and m.get('id') not in gone:
        send(r)


def main():
    for b in iter(sys.stdin.buffer.readline, b''):
        line = b.decode('utf-8-sig', 'replace').strip()
        if not line:
            continue
        try:
            m = json.loads(line)
        except ValueError:
            send({'jsonrpc': '2.0', 'id': None, 'error': {'code': -32700, 'message': 'JSON 이 아니에요'}})
            continue
        for x in m if isinstance(m, list) else [m]:
            if not isinstance(x, dict):
                continue
            s = json.dumps(x, ensure_ascii=True) if isinstance(m, list) else line
            if x.get('method') == 'tools/call':   # 오래 걸리는 것만 따로 → 기다리는 동안에도 ping·취소에 답함
                threading.Thread(target=one, args=(x, s), daemon=True).start()
            else:
                one(x, s)
    os._exit(0)   # 부른 쪽이 닫음 → 기다리던 것까지 같이 끝


if __name__ == '__main__':
    main()
