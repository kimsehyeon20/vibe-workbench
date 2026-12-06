#!/usr/bin/env python3
"""glassbox - 내 AI 프로그램 실행 1회를 기록해 '글래스박스' 3D 화면용 파일을 만든다.

사용법 (프로젝트 폴더에서)
  python glassbox.py run -- python predict.py [인자...]    실행을 기록
  python glassbox.py run --full -- python predict.py       입력 1건일 때: 층별 실제 숫자·가중치까지 저장
  python glassbox.py scan                                   실행 없이 뼈대(파일·함수·DB 표)만 읽기
  python glassbox.py summary [기록.json] [--lines 250]      마지막 기록을 글로 요약 (AI에게 보여 주기용)
  python glassbox.py diff [전.json] [후.json]                두 기록의 동작·구조 비교 (비우면 마지막 두 기록)
  --no-source                                               기록에 내 코드 글을 넣지 않음 (기본: 넣음, 비밀값은 *** 로 가림)
  --no-stdout                                               프로그램 출력(print) 사본을 기록에 남기지 않음 (기본: 앞뒤 200줄 남김, diff 비교용)

결과: ~/.glassbox/<프로젝트 이름>/trace-<시각>.json  (scan 은 scan-<시각>.json)
      글래스박스 웹 화면에서 [파일 열기]로 연다. 파일은 내 PC 밖으로 보내지지 않는다.

지키는 규칙
  - 프로젝트 폴더에 파일을 만들거나 고치지 않는다(.pyc 캐시도 만들지 않음)
  - 기록은 관찰만 한다: 값을 바꾸지 않고, 난수를 쓰지 않고, 실행 중 DB에 쿼리를 보내지 않는다
  - 기록기 안에서 오류가 나면 기록만 멈추고 프로그램은 계속 돈다
  - 끝나면 프로파일러·hook·sqlite3 감시를 모두 해제한다
  - 인터넷 통신, AI API 호출을 하지 않는다
필요한 것: Python 3.8 이상 (표준 라이브러리만 사용, NumPy·PyTorch는 있으면 활용)
"""
import ast
import collections
import datetime as _dt
import difflib
import functools
import hashlib
import itertools
import json
import math
import os
import re
import runpy
import sqlite3
import sys
import threading
import time
import traceback
import weakref

VERSION = "0.5.0"
FORMAT = "glassbox-trace"
SKIP_DIRS = {
    "venv", ".venv", "env", ".env", "site-packages", "dist-packages", "__pycache__",
    "node_modules", ".git", ".hg", ".svn", ".idea", ".vscode", "build", "dist", ".mypy_cache",
    ".pytest_cache", ".tox", ".ipynb_checkpoints",
}
DB_EXT = (".db", ".sqlite", ".sqlite3")
PARAM_NAMES = ("W", "w", "weight", "weights", "kernel", "b", "bias", "biases", "coef_", "intercept_")
# 층 파라미터로 볼 속성 이름: W·weight·kernel(뒤에 _q, 1, q 같은 꼬리 허용), b·bias(_q, 1 꼬리), RNN의 U·V, 정규화의 gamma·beta
PARAM_RE = re.compile(r"^(?:W(?:_?[A-Za-z0-9]{1,8})?|w(?:\d{1,2}|_[A-Za-z0-9]{1,8})?|(?:weight|weights|kernel)(?:_[A-Za-z0-9]{1,8}|\d{1,2})?"
                      r"|(?:b|bias|biases)(?:_[A-Za-z0-9]{1,8}|\d{1,2})?|U|V|gamma|beta|coef_|intercept_)$")
PARAM_MAX = 8
ACTIVATIONS = {"relu", "sigmoid", "tanh", "softmax", "gelu", "leaky_relu", "elu", "selu", "softplus", "swish", "silu"}
SQL_RE = re.compile(r"^\s*(SELECT|INSERT|UPDATE|DELETE|REPLACE|WITH|CREATE|DROP|ALTER)\b", re.I)
SQL_IN_TEXT_RE = re.compile(r"\b(SELECT\b[\s\S]*\bFROM|INSERT\s+(OR\s+\w+\s+)?INTO|UPDATE\s+[\w\"`\[\]]+\s+SET|DELETE\s+FROM|CREATE\s+TABLE)\b", re.I)
# SQL 이름: "띄어 쓴 이름", `이름`, [이름], 이름 · 앞에 스키마가 붙을 수 있음(archive.history → history)
_NAME = r"(?:\"[^\"]+\"|`[^`]+`|\[[^\]]+\]|[A-Za-z_][\w$]*)"
IDENT = r"(?:" + _NAME + r"\s*\.\s*)?(" + _NAME + r")"
# 코드·문자열 속 비밀값(키·토큰·비밀번호) 가리기
SECRET_ASSIGN_RE = re.compile(r"""(?i)((?:api[_-]?key|secret|token|passw(?:or)?d|pwd|access[_-]?key|private[_-]?key|auth[_-]?key|client[_-]?secret)\w*["']?\s*[=:]\s*[rbuf]?)(["'])([^"'\n]{4,})\2""")
SECRET_KEY_RE = re.compile(r"(?i)api[_-]?key|secret|token(?!izer)|passw(?:or)?d|pwd|passphrase|private[_-]?key|access[_-]?key|auth(?!or)|credential|cookie|session[_-]?id|bearer")
TOKEN_RE = re.compile(r"\b(sk-[A-Za-z0-9_\-]{16,}|sk-ant-[A-Za-z0-9_\-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[abposr]-[A-Za-z0-9\-]{10,}|AIza[0-9A-Za-z_\-]{30,}|eyJ[A-Za-z0-9_\-]{20,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,})")
SOURCE_MAX_CHARS = 600_000  # 기록에 넣을 코드 전체 글자 수 한도
SOURCE_FILE_MAX = 4000      # 이보다 긴 파일은 코드를 넣지 않음(줄 수)
CO_OPTIMIZED = 0x0001
CO_VARARGS = 0x0004
CO_VARKEYWORDS = 0x0008
CO_GENERATOR = 0x0020
CO_COROUTINE = 0x0080
CO_ASYNC_GENERATOR = 0x0200
GEN_FLAGS = CO_GENERATOR | CO_COROUTINE | CO_ASYNC_GENERATOR
GEN_PARTS = 3       # 제너레이터가 내보낸(yield) 값을 앞에서 몇 개까지 요약할지
GEN_TRACK_MAX = 20000  # 멈춰 있는 제너레이터를 몇 개까지 기억할지 (넘으면 비움)

HEAD = 6            # 앞부분 값 개수
DICT_KEYS = 16      # dict 키를 몇 개까지 적을지 (안쪽 dict 는 DICT_KEYS_INNER)
DICT_KEYS_INNER = 8
DICT_PARTS = 8      # dict 값을 몇 개까지 요약할지
FULL_MAX = 4096     # --full 일 때 값 하나에 저장할 최대 숫자 개수
FULL_BUDGET = 3_000_000  # --full 전체 숫자 개수 한도
PER_PAIR = 25       # 같은 (부른 함수, 불린 함수, 몇 번째) 조합을 자세히 기록할 최대 횟수
SIBLING_MAX = 40    # 함수 1번 실행 안에서 같은 함수를 자세히 기록할 최대 횟수 (긴 반복문 대비)
PAIR_TOTAL = 100    # 같은 (부른 함수, 불린 함수) 조합을 통틀어 기록할 대략의 최대 횟수 (부른 함수 실행 단위로 끊음)
PER_LAYER = 25      # 모델(바깥 모듈)마다 층까지 자세히 기록할 실행 횟수
RUN_EVENT_BUDGET = 1200  # 모델·부른 함수 조합마다 모델 실행 기록에 쓸 이벤트 수 (넘으면 그 뒤 실행은 세기만)
LAYER_REPEAT_MAX = 64  # 실행 1번 안에서 같은 층을 몇 번까지 기록할지 (긴 RNN 시퀀스 대비)


def hide_secrets(s):
    if not s:
        return s
    s = SECRET_ASSIGN_RE.sub(lambda m: m.group(1) + m.group(2) + "***" + m.group(2), s)
    return TOKEN_RE.sub("***", s)


def say(msg):
    try:
        print(msg, flush=True)
    except UnicodeEncodeError:
        print(msg.encode("ascii", "replace").decode("ascii"), flush=True)


def num(x):
    """JSON에 넣을 수 있는 숫자로(유효숫자 6자리)."""
    try:
        f = float(x)
    except Exception:
        return None
    if math.isnan(f) or math.isinf(f):
        return str(f)
    if f == 0:
        return 0
    if f.is_integer() and abs(f) < 1e15:
        return int(f)
    return float("%.6g" % f)


def to_nested(lst):
    if isinstance(lst, list):
        return [to_nested(v) for v in lst]
    if isinstance(lst, (bool,)):
        return int(lst)
    if isinstance(lst, (int, float)):
        return num(lst)
    return str(lst)[:40]


# ---------------------------------------------------------------- 값 요약
class ObjTags:
    """객체 → 기록용 번호(1, 2, 3...).

    id()는 메모리 주소라서 객체가 사라지면 다른 객체가 같은 값을 다시 받는다.
    그대로 쓰면 '지운 손실함수의 이름이 새 층에 붙는' 식의 오류가 생기므로,
    약한 참조(weakref)로 같은 객체가 아직 살아 있는지 확인한다. 객체 수명은 바꾸지 않는다.
    약한 참조가 안 되는 값(list·dict 등)은 주소만 본다(모양·길이로 한 번 더 걸러짐).
    """

    def __init__(self):
        self.by_addr = {}
        self.seq = 0

    def get(self, obj):
        addr = id(obj)
        hit = self.by_addr.get(addr)
        if hit is not None:
            ref, tag = hit
            if ref is None or ref() is obj:
                return tag
        try:
            ref = weakref.ref(obj)
        except TypeError:
            ref = None
        self.seq += 1
        self.by_addr[addr] = (ref, self.seq)
        return self.seq


class Summarizer:
    def __init__(self, full, root=None, tags=None):
        self.full = full
        self.full_used = 0
        self.tags = tags or ObjTags()
        # 문자열 속 내 PC 경로는 가린다 (기록 파일을 남에게 보여 줄 때 대비)
        self.masks = []
        if root:
            self.masks.append((os.path.abspath(root), "<프로젝트>"))
        home = os.path.expanduser("~")
        if home and home not in ("/", "~"):
            self.masks.append((home, "~"))

    def mask(self, s):
        for src, dst in self.masks:
            if src in s:
                s = s.replace(src, dst)
            alt = src.replace("\\", "/")
            if alt != src and alt in s:
                s = s.replace(alt, dst)
        return TOKEN_RE.sub("***", s)

    def _full_ok(self, n):
        if not self.full or n > FULL_MAX or self.full_used + n > FULL_BUDGET:
            return False
        self.full_used += n
        return True

    def __call__(self, v, depth=0, want_full=True):
        try:
            return self._summ(v, depth, want_full)
        except Exception as e:  # 요약 실패는 기록만
            return {"type": type(v).__name__, "error": str(e)[:80]}

    def _summ(self, v, depth, want_full):
        t = type(v)
        tname = t.__name__
        mod = getattr(t, "__module__", "") or ""
        if v is None:
            return {"type": "None"}
        if t is bool:
            return {"type": "bool", "value": v}
        if t is int or t is float:
            return {"type": tname, "value": num(v)}
        if t is str:
            return {"type": "str", "len": len(v), "text": self.mask(v[:400])[:160]}
        if t is bytes or t is bytearray:
            return {"type": tname, "len": len(v)}
        out = {"type": tname, "oid": self.tags.get(v)}
        # NumPy 배열 / 스칼라
        if mod == "numpy" and hasattr(v, "shape") and hasattr(v, "dtype"):
            return self._array(v, out, want_full)
        if mod.startswith("torch") and hasattr(v, "detach") and hasattr(v, "shape"):
            return self._tensor(v, out, want_full)
        if mod.startswith("pandas"):
            return self._pandas(v, out)
        if t in (list, tuple):
            return self._seq(v, out, depth, want_full)
        if isinstance(v, dict):  # dict, OrderedDict, defaultdict, Counter, 모델 출력 같은 하위 클래스
            return self._dict(v, out, depth, want_full)
        if t in (set, frozenset):
            out["len"] = len(v)
            return out
        out["type"] = (mod + "." if mod and mod != "builtins" else "") + getattr(t, "__qualname__", tname)
        return out

    def _array(self, a, out, want_full):
        out["type"] = "ndarray" if type(a).__name__ == "ndarray" else type(a).__name__
        shape = [int(s) for s in getattr(a, "shape", ())]
        out["shape"] = shape
        out["dtype"] = str(a.dtype)
        size = int(getattr(a, "size", 1))
        out["size"] = size
        if a.dtype.kind in "biuf" and size > 0:
            import numpy as np
            flat = a.reshape(-1)
            sample = flat if size <= 2_000_000 else flat[:2_000_000]
            out["min"] = num(np.nanmin(sample))
            out["max"] = num(np.nanmax(sample))
            out["mean"] = num(np.nanmean(sample.astype("float64")))
            out["head"] = [num(x) for x in flat[:HEAD].tolist()]
            if want_full and self._full_ok(size):
                out["full"] = to_nested(a.tolist())
        elif size > 0:
            out["head"] = [str(x)[:30] for x in a.reshape(-1)[:HEAD].tolist()]
        if not shape:
            out["value"] = num(a.item()) if a.dtype.kind in "biuf" else str(a.item())[:60]
        return out

    def _tensor(self, t, out, want_full):
        d = t.detach()
        out["type"] = "Tensor"
        out["shape"] = [int(s) for s in d.shape]
        out["dtype"] = str(d.dtype).replace("torch.", "")
        n = int(d.numel())
        out["size"] = n
        out["device"] = str(d.device)
        if n > 0 and (d.is_floating_point() or d.dtype.is_signed or str(d.dtype) in ("torch.uint8", "torch.bool")):
            f = d.float()
            out["min"] = num(f.min().item())
            out["max"] = num(f.max().item())
            out["mean"] = num(f.mean().item())
            out["head"] = [num(x) for x in f.reshape(-1)[:HEAD].cpu().tolist()]
            if want_full and self._full_ok(n):
                out["full"] = to_nested(f.cpu().tolist())
        return out

    def _pandas(self, v, out):
        tn = type(v).__name__
        out["type"] = tn
        if tn == "DataFrame":
            out["shape"] = [int(x) for x in v.shape]
            out["cols"] = [str(c)[:30] for c in list(v.columns)[:30]]
            if len(v):
                out["head"] = [to_nested(x) if isinstance(x, (int, float)) else str(x)[:30] for x in v.iloc[0].tolist()[:HEAD]]
        elif tn == "Series":
            out["shape"] = [int(len(v))]
            out["name"] = str(v.name)[:30]
            out["head"] = [to_nested(x) if isinstance(x, (int, float)) else str(x)[:30] for x in v.iloc[:HEAD].tolist()]
        return out

    def _seq(self, v, out, depth, want_full):
        n = len(v)
        out["len"] = n
        if n == 0:
            out["shape"] = [0]
            return out
        first = v[:50]
        if all(type(x) in (int, float, bool) for x in first):
            vals = [float(x) for x in v[:100000] if type(x) in (int, float, bool)]
            out["shape"] = [n]
            if vals:
                out["min"], out["max"] = num(min(vals)), num(max(vals))
                out["mean"] = num(sum(vals) / len(vals))
            out["head"] = [num(x) for x in v[:HEAD]]
            if want_full and self._full_ok(n):
                out["full"] = [num(x) for x in v]
            return out
        if all(type(x) in (list, tuple) for x in first):
            m = len(v[0])
            if all(len(x) == m for x in first):
                out["shape"] = [n, m]
                out["head"] = [[self._cell(c) for c in row[:8]] for row in v[:3]]
                cells = n * m
                if want_full and all(all(type(c) in (int, float, bool, str) or c is None for c in row) for row in v[:200]) and self._full_ok(cells):
                    out["full"] = [[self._cell(c) for c in row] for row in v]
                return out
        if depth == 0:
            out["parts"] = [self._summ(x, 1, want_full) for x in v[:6]]
        return out

    def _dict(self, v, out, depth, want_full):
        t = type(v)
        mod = getattr(t, "__module__", "") or ""
        if t is not dict:
            name = getattr(t, "__qualname__", t.__name__)
            out["type"] = name if mod in ("builtins", "collections") else mod + "." + name
        out["len"] = len(v)
        # dict 메서드를 직접 써서 사용자 하위 클래스의 __getitem__ 등은 부르지 않는다 (동작 방해 금지)
        items = list(itertools.islice(dict.items(v), DICT_KEYS if depth == 0 else DICT_KEYS_INNER))
        out["keys"] = [str(k)[:30] for k, _ in items]
        if depth == 0:
            parts = []
            for k, x in items[:DICT_PARTS]:
                if isinstance(x, str) and SECRET_KEY_RE.search(str(k)):
                    parts.append({"type": "str", "len": len(x), "text": "***"})  # 비밀번호·토큰처럼 보이는 키의 값은 가림
                else:
                    parts.append(self._summ(x, 1, want_full))
            out["parts"] = parts
        return out

    @staticmethod
    def _cell(c):
        if c is None:
            return None
        if type(c) in (int, float, bool):
            return num(c)
        return str(c)[:40]


# ---------------------------------------------------------------- 뼈대(정적 분석)
def is_skipped_dir(name):
    return name in SKIP_DIRS or name.startswith(".")


def iter_project_files(root, exts, limit=800):
    found = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if not is_skipped_dir(d))
        for f in sorted(filenames):
            if f.lower().endswith(exts):
                found.append(os.path.join(dirpath, f))
                if len(found) >= limit:
                    return found
    return found


def module_name(root, path):
    rel = os.path.relpath(path, root)
    rel = rel[:-3] if rel.endswith(".py") else rel
    parts = rel.replace("\\", "/").split("/")
    if parts and parts[-1] == "__init__":
        parts = parts[:-1] or ["__init__"]
    return ".".join(parts)


def sql_info(text):
    """SQL 문에서 종류(read/write/schema)와 표 이름을 뽑는다."""
    s = re.sub(r"--[^\n]*", " ", text)
    s = re.sub(r"/\*[\s\S]*?\*/", " ", s)
    s = re.sub(r"'(?:[^']|'')*'", "''", s)
    m = SQL_RE.match(s)
    word = m.group(1).upper() if m else (s.strip().split(None, 1)[0].upper() if s.strip() else "")
    unq = lambda n: n[1:-1] if n and n[0] in "\"`[" else n  # noqa: E731
    # WITH 이름 AS (...) 의 이름은 임시 결과라 표가 아님
    ctes = {unq(c).lower() for c in re.findall(r"(?:\bWITH(?:\s+RECURSIVE)?|,)\s*(" + _NAME + r")\s*(?:\([^)]*\)\s*)?AS\s*(?:NOT\s+)?(?:MATERIALIZED\s*)?\(", s, re.I)}
    reads = [unq(r) for r in re.findall(r"\b(?:FROM|JOIN)\s+" + IDENT, s, re.I)]
    target = None
    one = lambda pat: (lambda t: unq(t.group(1)) if t else None)(re.search(pat, s, re.I))  # noqa: E731
    if word in ("INSERT", "REPLACE") or (word == "WITH" and re.search(r"\)\s*(INSERT|REPLACE)\b", s, re.I)):
        target = one(r"\bINTO\s+" + IDENT)
        op = "write"
    elif word == "UPDATE" or (word == "WITH" and re.search(r"\)\s*UPDATE\b", s, re.I)):
        target = one(r"\bUPDATE\s+(?:OR\s+\w+\s+)?" + IDENT)
        op = "write"
    elif word == "DELETE" or (word == "WITH" and re.search(r"\)\s*DELETE\b", s, re.I)):
        target = one(r"\bDELETE\s+FROM\s+" + IDENT)
        if target in reads:
            reads.remove(target)
        op = "write"
    elif word in ("CREATE", "DROP", "ALTER"):
        target = one(r"\b(?:TABLE|INDEX|VIEW|TRIGGER)\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?" + IDENT)
        op = "schema"
    elif word in ("SELECT", "WITH"):
        op = "read"
    else:
        op = "other"
    reads = [r for r in dict.fromkeys(reads) if r.lower() not in ("select", "(") and r.lower() not in ctes]
    return {"op": op, "verb": word, "table": target, "reads": reads}


class Skeleton:
    """실행 없이 파일·함수·호출 관계·SQL·DB 표를 읽는다."""

    def __init__(self, root, exclude=()):
        self.root = root
        self.exclude = {os.path.normcase(os.path.abspath(p)) for p in exclude}
        self.functions = {}
        self.modules = {}
        self.first_line = {}  # (파일, 첫 줄) → 함수 id
        self.errors = []
        self.sources = {}  # 상대 경로 → 코드 글

    def build(self):
        files = [p for p in iter_project_files(self.root, (".py",)) if os.path.normcase(os.path.abspath(p)) not in self.exclude]
        mods = {module_name(self.root, p): p for p in files}
        self.modnames = set(mods)
        for mod, path in mods.items():
            try:
                with open(path, "r", encoding="utf-8", errors="replace") as f:
                    src = f.read()
                tree = ast.parse(src, filename=path)
            except Exception as e:
                self.errors.append("%s: %s" % (os.path.relpath(path, self.root), e))
                continue
            self._module(mod, path, tree, src)
        return self

    def _resolve_module(self, mod, name, level):
        if level:
            base = mod.split(".")[:-level] if level <= mod.count(".") + 1 else []
            full = ".".join(base + ([name] if name else []))
            return full
        return name

    def _module(self, mod, path, tree, src):
        rel = os.path.relpath(path, self.root).replace("\\", "/")
        lines = src.count("\n") + 1
        self.modules[mod] = {"id": mod, "file": rel, "lines": lines}
        self.sources[rel] = src
        imports = {}  # 이름 → 대상 id (모듈 또는 모듈.함수)
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for a in node.names:
                    if a.name in self.modnames:
                        imports[a.asname or a.name.split(".")[0]] = a.name if a.asname else a.name.split(".")[0]
            elif isinstance(node, ast.ImportFrom):
                base = self._resolve_module(mod, node.module or "", node.level or 0)
                for a in node.names:
                    cand = (base + "." + a.name) if base else a.name
                    if cand in self.modnames:
                        imports[a.asname or a.name] = cand
                    elif base in self.modnames:
                        imports[a.asname or a.name] = base + "." + a.name
        top_defs = {}
        classes = {}
        for node in tree.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                top_defs[node.name] = mod + "." + node.name
            elif isinstance(node, ast.ClassDef):
                classes[node.name] = mod + "." + node.name
        ctx = {"mod": mod, "rel": rel, "imports": imports, "top": top_defs, "classes": classes, "attr_types": {}}
        # 클래스 속성 타입: self.x = SomeClass(...)
        for node in tree.body:
            if isinstance(node, ast.ClassDef):
                at = {}
                for sub in ast.walk(node):
                    if isinstance(sub, ast.Assign) and isinstance(sub.value, ast.Call):
                        target_cls = self._callee_name(sub.value.func, ctx, None)
                        for tg in sub.targets:
                            if isinstance(tg, ast.Attribute) and isinstance(tg.value, ast.Name) and tg.value.id == "self" and target_cls:
                                at[tg.attr] = target_cls
                ctx["attr_types"][mod + "." + node.name] = at
        # 모듈 최상위 코드
        modfn = {"id": mod + ".<module>", "module": mod, "name": "<module>", "qualname": "<module>",
                 "file": rel, "line": 1, "end": lines, "cls": None, "calls": [], "sql": [], "kind": "module"}
        body_calls, body_sql = [], []
        for node in tree.body:
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                self._scan_body(node, ctx, None, body_calls, body_sql)
        modfn["calls"] = list(dict.fromkeys(body_calls))
        modfn["sql"] = body_sql
        self.functions[modfn["id"]] = modfn
        self._defs(tree.body, ctx, [], None)

    def _defs(self, body, ctx, prefix, cls):
        for node in body:
            if isinstance(node, ast.ClassDef):
                self._defs(node.body, ctx, prefix + [node.name], ctx["mod"] + "." + ".".join(prefix + [node.name]))
            elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                qual = ".".join(prefix + [node.name])
                fid = ctx["mod"] + "." + qual
                first = min([node.lineno] + [d.lineno for d in node.decorator_list])
                calls, sqls = [], []
                for stmt in node.body:
                    self._scan_body(stmt, ctx, cls, calls, sqls)
                params = {}
                if node.name == "__init__" and cls:
                    for sub in ast.walk(node):
                        if isinstance(sub, ast.Assign):
                            for tg in sub.targets:
                                if isinstance(tg, ast.Attribute) and isinstance(tg.value, ast.Name) and tg.value.id == "self" and PARAM_RE.match(tg.attr) \
                                        and re.match(r"^(W|w|weight|weights|kernel|coef_)", tg.attr):
                                    params[tg.attr] = True
                kind = "function"
                if node.name.lower() in ACTIVATIONS:
                    kind = "activation"
                self.functions[fid] = {
                    "id": fid, "module": ctx["mod"], "name": node.name, "qualname": qual, "file": ctx["rel"],
                    "line": node.lineno, "end": getattr(node, "end_lineno", node.lineno), "cls": cls,
                    "calls": list(dict.fromkeys(calls)), "sql": sqls, "kind": kind,
                    "args": [a.arg for a in node.args.args],
                }
                if params and cls:
                    for f in self.functions.values():
                        if f.get("cls") == cls:
                            f["layer"] = True
                    self.functions[fid]["layer"] = True
                self.first_line[(ctx["rel"], first)] = fid
                self.first_line[(ctx["rel"], node.lineno)] = fid
                self._defs(node.body, ctx, prefix + [node.name, "<locals>"], cls)

    def _callee_name(self, func, ctx, cls):
        mod = ctx["mod"]
        if isinstance(func, ast.Name):
            n = func.id
            if n in ctx["top"]:
                return ctx["top"][n]
            if n in ctx["classes"]:
                return ctx["classes"][n] + ".__init__"
            if n in ctx["imports"]:
                return ctx["imports"][n]
            return None
        if isinstance(func, ast.Attribute):
            v = func.value
            if isinstance(v, ast.Name):
                if v.id in ("self", "cls") and cls:
                    return cls + "." + func.attr
                if v.id in ctx["imports"]:
                    return ctx["imports"][v.id] + "." + func.attr
                if v.id in ctx["classes"]:
                    return ctx["classes"][v.id] + "." + func.attr
            if isinstance(v, ast.Attribute) and isinstance(v.value, ast.Name) and v.value.id == "self" and cls:
                t = ctx["attr_types"].get(cls, {}).get(v.attr)
                if t:
                    return (t[:-9] if t.endswith(".__init__") else t) + "." + func.attr
        return None

    def _scan_body(self, node, ctx, cls, calls, sqls):
        for sub in ast.walk(node):
            if isinstance(sub, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)) and sub is not node:
                continue
            if isinstance(sub, ast.Call):
                name = self._callee_name(sub.func, ctx, cls)
                if name:
                    calls.append(name)
            elif isinstance(sub, ast.Constant) and isinstance(sub.value, str) and SQL_IN_TEXT_RE.search(sub.value):
                info = sql_info(sub.value.strip())
                info["line"] = getattr(sub, "lineno", None)
                info["sql"] = " ".join(sub.value.split())[:300]
                sqls.append(info)

    def function_at(self, rel, line):
        """파일의 그 줄을 품은 가장 안쪽 함수 id (없으면 모듈)."""
        best = None
        for f in self.functions.values():
            if f["file"] != rel or f.get("kind") == "module":
                continue
            if f["line"] <= line <= (f.get("end") or f["line"]) and (best is None or f["line"] >= best["line"]):
                best = f
        if best:
            return best["id"]
        for f in self.functions.values():
            if f["file"] == rel and f.get("kind") == "module":
                return f["id"]
        return None

    def pack_sources(self, mask, first=()):
        """기록에 넣을 코드: 비밀값과 내 PC 경로를 가리고, 한도 안에서. first 의 파일부터."""
        out = {}
        total = 0
        order = [f for f in first if f in self.sources] + sorted(f for f in self.sources if f not in first)
        for rel in order:
            lines = self.sources[rel].splitlines()
            if len(lines) > SOURCE_FILE_MAX:
                continue
            lines = [mask(hide_secrets(ln)) for ln in lines]
            size = sum(len(ln) + 1 for ln in lines)
            if total + size > SOURCE_MAX_CHARS:
                continue
            out[rel] = lines
            total += size
        return out

    def finish(self):
        """정적 호출 대상 중 실제로 있는 함수만 남긴다 (클래스 생성 → __init__ 없으면 제거)."""
        known = set(self.functions)
        for f in self.functions.values():
            f["calls"] = [c for c in f["calls"] if c in known or (c + ".__init__") in known]
        return self


def quote_ident(name):
    return '"' + name.replace('"', '""') + '"'


def read_db_schema(path, connect):
    """읽기 전용·불변 모드로 열어 표 구조와 행 수를 읽는다(파일을 만들거나 잠그지 않음)."""
    from pathlib import Path
    uri = Path(path).resolve().as_uri() + "?mode=ro&immutable=1"
    conn = connect(uri, uri=True)
    try:
        tables = []
        names = [r[0] for r in conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
        for t in names[:200]:
            cols = [{"name": r[1], "type": r[2], "notnull": bool(r[3]), "pk": bool(r[5])}
                    for r in conn.execute("PRAGMA table_info(%s)" % quote_ident(t))]
            fks = [{"from": r[3], "table": r[2], "to": r[4]}
                   for r in conn.execute("PRAGMA foreign_key_list(%s)" % quote_ident(t))]
            try:
                rows = conn.execute("SELECT COUNT(*) FROM %s" % quote_ident(t)).fetchone()[0]
            except Exception:
                rows = None
            tables.append({"name": t, "columns": cols, "fks": fks, "rows": rows})
        return tables
    finally:
        conn.close()


# ---------------------------------------------------------------- 실행 기록
class Entry:
    __slots__ = ("frame", "code", "fid", "index", "mode", "lib", "kids", "gen", "ret", "pend")

    def __init__(self, frame, fid, index, mode, lib=False):
        self.frame = frame
        self.gen = 0      # 제너레이터·코루틴이면 co_flags 의 해당 비트 (아래 셋은 그때만 채움)
        # code: 멈춘 제너레이터의 코드 / ret: 이미 내보낸 return 이벤트
        # pend: None 을 내보내고 멈춤 (다시 이어지면 진짜 yield, 아니면 close·예외로 끝난 것)
        self.fid = fid
        self.index = index
        self.mode = mode  # rec | quiet(세기만) | pass(투명)
        self.lib = lib
        self.kids = None  # 이 호출 안에서 함수별로 몇 번째 호출인지

    def nth(self, fid):
        if self.kids is None:
            self.kids = {}
        k = self.kids.get(fid, 0)
        self.kids[fid] = k + 1
        return k


class Recorder:
    def __init__(self, root, skeleton, full=False, max_events=5000, main_file=None):
        self.root = os.path.normcase(os.path.abspath(root))
        self.sk = skeleton
        self.tags = ObjTags()
        self.summ = Summarizer(full, root, self.tags)
        self.full = full
        self.max_events = max_events
        self.main_file = os.path.normcase(os.path.abspath(main_file)) if main_file else None
        self.self_file = os.path.normcase(os.path.abspath(__file__))
        self.events = []
        self.stack = []
        self.open = []       # 기록 파일을 읽는 쪽이 보게 될 '아직 안 끝난 호출' 번호 (짝 맞춤 흉내)
        self.gens = {}       # 멈춘(yield/await) 제너레이터·코루틴: id(frame) → Entry (frame 자체는 붙잡지 않음)
        self.gen_code = {}   # code → (처음 시작 위치, {위치: 명령 이름})
        self.code_kind = {}
        self.call_kind = {}
        self.thread_seen = {}
        self.thread_fns = set()
        self.fid_cache = {}
        self.counts = {}
        self.pair_counts = {}
        self.pair_total = {}
        self.inst_names = {}
        self.inst_seq = {}
        self.layer_counts = {}  # 이번 실행 안에서 층 이름별 기록 횟수
        self.root_runs = {}     # (바깥 모듈 번호, 부른 내 함수) → 실행 횟수
        self.run_rec = True     # 이번 모델 실행을 층까지 기록하나
        self.root_ev = {}       # (바깥 모듈 번호, 부른 내 함수) → 모델 실행 기록에 쓴 이벤트 수
        self.run_key = None     # 지금 실행 중인 모델의 키와 시작 시점 이벤트 수
        self.run_ev0 = 0
        self.sql_counts = {}
        self.models = {}
        self.db_paths = []
        self.conns = []
        self.notes = []
        self.truncated = False
        self.failed = None
        self.t0 = time.perf_counter()
        self.torch_handles = []
        self.torch_names = {}   # 객체 번호 → 이름
        self.torch_stack = []   # 실행 중인 모듈 [번호, 안에서 기록된 층이 있나]
        self.torch_run = 0      # 바깥 모듈 호출 번호
        self.skipped_deep = 0   # 재귀가 너무 깊어 건너뛴 이벤트 수
        self.orig_connect = sqlite3.connect
        self.active = False
        self.thread = threading.get_ident()

    # -- 시작·종료 --------------------------------------------------
    def start(self):
        self._patch_sqlite()
        self.active = True
        sys.setprofile(self._profile)
        threading.setprofile(self._thread_probe)

    def _thread_probe(self, frame, event, arg):
        """다른 스레드는 기록하지 않지만, 거기서 내 함수가 돌았는지만 알아 두고 바로 빠진다 (안내용)."""
        if event != "call":
            return
        try:
            tid = threading.get_ident()
            n = self.thread_seen.get(tid, 0) + 1
            self.thread_seen[tid] = n
            code = frame.f_code
            if (self.code_kind.get(code) or self._kind(code)) == "proj" and code.co_name != "<module>":
                if len(self.thread_fns) < 5:
                    self.thread_fns.add(code.co_name)
                sys.setprofile(None)
            elif n > 5000:
                sys.setprofile(None)  # 내 코드를 안 부르는 라이브러리 스레드: 오래 붙어 있지 않는다
        except Exception:
            sys.setprofile(None)

    def stop(self):
        self.active = False
        sys.setprofile(None)
        threading.setprofile(None)
        if self.thread_fns:
            self.notes.append("다른 스레드에서 돈 내 함수는 기록하지 않음(메인 스레드만 기록): " + ", ".join(sorted(self.thread_fns)))
        for h in self.torch_handles:
            try:
                h.remove()
            except Exception:
                pass
        self.torch_handles = []
        self._unpatch_sqlite()
        if self.skipped_deep:
            self.notes.append("재귀가 아주 깊은 곳(파이썬 한도 근처)의 호출 %d개는 기록하지 못하고 건너뜀" % self.skipped_deep)

    def fail(self, err):
        """기록기 안의 오류: 기록만 멈추고 프로그램은 계속."""
        if self.failed is None:
            self.failed = "%s: %s" % (type(err).__name__, err)
            self.notes.append("기록기 오류로 기록을 멈춤: " + self.failed)
        self.active = False
        try:
            sys.setprofile(None)
        except Exception:
            pass

    def ms(self):
        return round((time.perf_counter() - self.t0) * 1000, 3)

    def emit(self, ev):
        if len(self.events) >= self.max_events:
            if not self.truncated:
                self.truncated = True
                self.notes.append("이벤트가 %d개를 넘어 이후 기록을 멈춤" % self.max_events)
            self.active = False
            sys.setprofile(None)
            return None
        ev["i"] = len(self.events)
        ev["t"] = self.ms()
        self.events.append(ev)
        k = ev.get("k")
        if k == "call":
            self.open.append(ev["i"])
        elif k == "return":
            c = ev.get("call")
            for j in range(len(self.open) - 1, -1, -1):
                if self.open[j] == c:
                    del self.open[j:]
                    break
        return ev["i"]

    def _link(self, ev, owner):
        """제너레이터·코루틴처럼 호출이 겹쳐 짝 순서로는 부모를 알 수 없을 때만 부모 호출 번호(up)를 적는다."""
        p = owner.index if owner is not None and owner.mode == "rec" else None
        if p != (self.open[-1] if self.open else None):
            ev["up"] = p

    # -- 코드 분류 --------------------------------------------------
    def _kind(self, code):
        k = self.code_kind.get(code)
        if k is not None:
            return k
        fn = code.co_filename
        if not fn or fn.startswith("<"):
            k = "skip"
        else:
            p = os.path.normcase(os.path.abspath(fn))
            if p == self.self_file:
                k = "skip"
            elif p.startswith(self.root + os.sep) and not any(is_skipped_dir(part) for part in os.path.relpath(p, self.root).split(os.sep)[:-1]):
                k = "proj"
            elif "site-packages" in p or "dist-packages" in p:
                k = "lib"
            else:
                k = "skip"
        self.code_kind[code] = k
        return k

    def _fid(self, code):
        f = self.fid_cache.get(code)
        if f:
            return f
        path = os.path.abspath(code.co_filename)
        mod = module_name(self.root, path)
        rel = os.path.relpath(path, self.root).replace("\\", "/")
        f = self.sk.first_line.get((rel, code.co_firstlineno))
        if not f:
            q = getattr(code, "co_qualname", None) or code.co_name
            f = mod + "." + q
        self.fid_cache[code] = f
        return f

    def _parent(self):
        for e in reversed(self.stack):
            if e.mode != "pass":
                return e
        return None

    def _proj_frame(self):
        for e in reversed(self.stack):
            if not e.lib and e.mode != "pass":
                return e
        return None

    # -- 프로파일러 ---------------------------------------------------
    def _profile(self, frame, event, arg):
        # C 함수(c_call/c_return)는 기록하지 않으므로 가장 먼저 걸러 낸다 (반복문이 많은 프로그램의 속도)
        if (event != "call" and event != "return") or not self.active:
            return
        try:
            if threading.get_ident() != self.thread:
                return
            if event == "call":
                code = frame.f_code
                k = self.code_kind.get(code) or self._kind(code)
                gen = code.co_flags & GEN_FLAGS
                if gen and k != "skip" and not self._gen_fresh(frame, code):
                    self._on_resume(frame, k)  # yield/await 뒤 다시 이어서 도는 것: 새 호출이 아님
                    return
                if k == "proj":
                    self._on_call(frame, code)
                elif k == "lib" and self.stack and self.stack[-1].frame is frame.f_back and not self.stack[-1].lib:
                    self._on_lib_call(frame, code)
                if gen and self.stack and self.stack[-1].frame is frame:
                    top = self.stack[-1]
                    top.gen, top.code, top.ret, top.pend = gen, code, None, False
                if k == "proj" and not self.torch_handles and "torch" in sys.modules:
                    self._attach_torch()
            elif event == "return":
                if self.stack and self.stack[-1].frame is frame:
                    self._on_return(frame, arg)
        except RecursionError:
            # 프로그램 재귀가 한도 가까이 깊어 기록기 쪽 함수가 들어갈 자리가 없음: 이 이벤트만 건너뜀
            # (call 이면 스택에 안 넣었으므로 return 도 짝이 맞게 무시된다)
            self.skipped_deep += 1
        except Exception as e:
            self.fail(e)

    def _call_kind(self, code):
        """코드마다 한 번만 판단: (0, fid) 보통 함수 / ("quiet", None) 세기만 / ("pass", None) 투명."""
        name = code.co_name
        if name == "<module>":
            p = os.path.normcase(os.path.abspath(code.co_filename))
            if p != self.main_file:  # import 중 모듈 코드는 세기만
                return ("quiet", None)
        elif not (code.co_flags & CO_OPTIMIZED):  # class 본문
            return ("quiet", None)
        elif name in ("<genexpr>", "<listcomp>", "<dictcomp>", "<setcomp>", "<lambda>"):
            return ("pass", None)
        return (0, self._fid(code))

    def _on_call(self, frame, code):
        info = self.call_kind.get(code)
        if info is None:
            info = self.call_kind[code] = self._call_kind(code)
        mode, fid = info
        if mode:
            self.stack.append(Entry(frame, None, None, mode))
            return
        st = self.stack
        parent = st[-1] if st and st[-1].mode != "pass" else self._parent()
        self.counts[fid] = self.counts.get(fid, 0) + 1
        if parent is not None and parent.mode == "quiet":
            self.stack.append(Entry(frame, fid, None, "quiet"))
            return
        by = parent.fid if parent else None
        if not self._take(parent, by, fid):
            self.stack.append(Entry(frame, fid, None, "quiet"))
            return
        args, self_obj = self._args(frame, code)
        ev = {"k": "call", "fn": fid, "by": by, "args": args}
        self._link(ev, parent)
        caller = frame.f_back
        if caller is not None:
            ev["at"] = [self._rel(caller.f_code.co_filename), caller.f_lineno]
        if self_obj is not None:
            ev["self"] = type(self_obj).__name__
            ev["self_oid"] = self.tags.get(self_obj)
            params = self._params(self_obj)
            if params:
                ev["params"] = params
                ev["inst"] = self._inst_name(self_obj, caller)
                ev["ltype"] = type(self_obj).__name__
        idx = self.emit(ev)
        self.stack.append(Entry(frame, fid, idx, "rec" if idx is not None else "quiet"))

    def _take(self, parent, by, fid):
        """이 호출을 자세히 기록할지.

        (부른 함수, 불린 함수, 부른 함수 1번 실행 안에서 몇 번째 호출인지) 마다 PER_PAIR 번까지만 기록한다.
        예: 모델 forward 안에서 층 7개를 부르는 경우, forward 가 25번 불릴 때까지 7개 모두 기록되고
        그 뒤로는 7개 모두 세기만 한다(모델 실행이 중간에 잘리지 않음).
        한 번의 실행 안에서 같은 함수를 SIBLING_MAX 번 넘게 부르면(긴 반복문) 그 뒤는 세기만 한다.
        """
        k = parent.nth(fid) if parent is not None else 0
        if k >= SIBLING_MAX:
            return False
        if self.torch_stack:
            # PyTorch 모델 실행 안: 층 기록과 같은 기준(모델 실행 단위)으로 통째로 기록하거나 통째로 건너뛴다
            return self.run_rec
        if parent is not None:
            # 데이터 32개 읽기처럼 한 번에 여러 번 부르는 호출이 기록을 다 차지하지 않게:
            # 이미 PAIR_TOTAL 번 넘게 기록한 조합이면 이번 부른 함수 실행 안의 그 호출은 통째로 세기만 한다
            if k == 0 and self.pair_total.get((by, fid), 0) >= PAIR_TOTAL:
                parent.kids[(fid,)] = True
            if (fid,) in parent.kids:
                return False
        key = (by, fid, k)
        n = self.pair_counts.get(key, 0)
        if n >= PER_PAIR:
            return False
        self.pair_counts[key] = n + 1
        self.pair_total[(by, fid)] = self.pair_total.get((by, fid), 0) + 1
        return True

    def _on_lib_call(self, frame, code):
        if code.co_name.startswith("_") or "<locals>" in (getattr(code, "co_qualname", "") or ""):
            self.stack.append(Entry(frame, None, None, "pass", lib=True))  # 라이브러리 내부 도우미는 건너뜀
            return
        loc = frame.f_locals
        self_obj = loc.get("self") if "self" in code.co_varnames[:1] else None
        tmod = type(self_obj).__module__ if self_obj is not None else ""
        if self_obj is not None and tmod.startswith("torch") and hasattr(self_obj, "named_modules"):
            self.stack.append(Entry(frame, None, None, "pass", lib=True))  # 층은 torch hook이 기록
            return
        pkg = (frame.f_globals.get("__name__") or "?").split(".")[0]
        q = (type(self_obj).__name__ + "." + code.co_name) if self_obj is not None else (getattr(code, "co_qualname", None) or code.co_name)
        fid = pkg + ":" + q
        parent = self._parent()
        if parent is None or parent.mode == "quiet":
            self.stack.append(Entry(frame, fid, None, "quiet", lib=True))
            return
        self.counts[fid] = self.counts.get(fid, 0) + 1
        if not self._take(parent, parent.fid, fid):
            self.stack.append(Entry(frame, fid, None, "quiet", lib=True))
            return
        args, _ = self._args(frame, code)
        ev = {"k": "call", "lib": pkg, "fn": fid, "by": parent.fid, "args": args,
              "at": [self._rel(frame.f_back.f_code.co_filename), frame.f_back.f_lineno]}
        self._link(ev, parent)
        if self_obj is not None and tmod.split(".")[0] in ("sklearn", "xgboost", "lightgbm", "catboost"):
            ev["est"] = self._estimator(self_obj)
        idx = self.emit(ev)
        self.stack.append(Entry(frame, fid, idx, "rec" if idx is not None else "quiet", lib=True))

    def _on_return(self, frame, value):
        e = self.stack.pop()
        if self.torch_stack and self.torch_stack[0][2] is frame:
            del self.torch_stack[:]  # 모델을 부른 파이썬 호출이 끝남 = 모델 실행도 끝 (예외로 post hook 이 안 온 경우 정리)
            self._end_run()
        if e.gen:
            self._gen_return(e, frame, value)
        elif e.mode == "rec" and e.index is not None:
            ev = {"k": "return", "fn": e.fid, "call": e.index, "value": self.summ(value)}
            if value is None and not self._gen_done(frame):
                ev["raised"] = True  # return 문이 아닌 곳에서 끝남 = 예외가 이 함수 밖으로 나감 (잡혔든 안 잡혔든)
            self.emit(ev)

    # -- 제너레이터·코루틴 ---------------------------------------------
    # 파이썬은 yield/await 로 멈췄다 다시 이어질 때마다 call/return 을 또 알린다.
    # 그대로 적으면 for 문 한 번이 호출 수십 번으로 보이므로, 처음 시작만 호출로 적고
    # 이어서 도는 것은 같은 호출로 다룬다. 버전마다 다른 내부 표시 대신 '시작 위치'와 '끝 명령'만 본다.
    def _gen_info(self, code):
        info = self.gen_code.get(code)
        if info is None:
            import dis
            ops = {i.offset: i.opname for i in dis.get_instructions(code)}
            start = min((o for o, n in ops.items() if n == "RESUME"), default=-2)  # 3.11+: 첫 RESUME
            info = self.gen_code[code] = (start, ops)
        return info

    def _gen_fresh(self, frame, code):
        lasti = frame.f_lasti
        return lasti < 0 or lasti == self._gen_info(code)[0]  # 3.10 이하: 처음이면 -1

    def _gen_done(self, frame):
        return self._gen_info(frame.f_code)[1].get(frame.f_lasti) in ("RETURN_VALUE", "RETURN_CONST")

    def _on_resume(self, frame, k):
        e = self.gens.get(id(frame))
        if e is not None and e.code is frame.f_code:
            e.frame = frame
            if e.pend:
                e.pend = False
                self._gen_yield(e, None)
            self.stack.append(e)
        elif k == "proj":
            self.stack.append(Entry(frame, None, None, "pass"))  # 기억에 없는(기록 전에 시작한) 것은 투명하게

    def _gen_return(self, e, frame, value):
        done = self._gen_done(frame)  # False 면 yield/await 로 잠시 멈춤 (또는 close·예외로 끝남)
        key = id(frame)
        e.frame = None
        e.code = frame.f_code
        if done:
            if self.gens.get(key) is e:
                del self.gens[key]
        else:
            if len(self.gens) >= GEN_TRACK_MAX:
                self.gens.clear()
            self.gens[key] = e
        if e.mode != "rec" or e.index is None:
            return
        if e.gen & (CO_COROUTINE | CO_ASYNC_GENERATOR):
            # async: 멈출 때 나오는 값은 asyncio 내부 값이라 의미 없음 → 진짜로 끝날 때 한 번만
            if done and e.ret is None:
                v = self.summ(value) if e.gen & CO_COROUTINE else {"type": "async_generator"}
                e.ret = {"k": "return", "fn": e.fid, "call": e.index, "value": v}
                self.emit(e.ret)
            return
        if not done and value is None:
            # None 으로 멈춤: 맨 yield 일 수도, break 뒤 close·예외로 끝난 것일 수도 → 다시 이어질 때 센다
            e.pend = True
            return
        if done:
            if e.ret is None:
                v = {"type": "generator", "yields": 0}
                if value is not None:
                    v["result"] = self.summ(value)
                e.ret = {"k": "return", "fn": e.fid, "call": e.index, "value": v}
                self.emit(e.ret)
            elif value is not None:
                e.ret["value"]["result"] = self.summ(value)
            return
        self._gen_yield(e, value)

    def _gen_yield(self, e, value):
        """제너레이터가 값 하나를 내보냄: 첫 값일 때 return 으로 적고, 뒤로는 개수와 앞 몇 개만 더한다."""
        if e.mode != "rec" or e.index is None:
            return
        if e.ret is None:
            e.ret = {"k": "return", "fn": e.fid, "call": e.index,
                     "value": {"type": "generator", "yields": 1, "parts": [self.summ(value)]}}
            self.emit(e.ret)
            return
        v = e.ret["value"]
        v["yields"] = v.get("yields", 0) + 1
        parts = v.setdefault("parts", [])
        if len(parts) < GEN_PARTS:
            parts.append(self.summ(value))

    def _rel(self, filename):
        try:
            p = os.path.abspath(filename)
            if os.path.normcase(p).startswith(self.root + os.sep):
                return os.path.relpath(p, self.root).replace("\\", "/")
            return os.path.basename(p)
        except Exception:
            return str(filename)[-40:]

    def _args(self, frame, code):
        n = code.co_argcount + code.co_kwonlyargcount
        if code.co_flags & CO_VARARGS:
            n += 1
        if code.co_flags & CO_VARKEYWORDS:
            n += 1
        names = code.co_varnames[:n]
        loc = frame.f_locals
        out = {}
        self_obj = None
        for nm in names:
            if nm not in loc:
                continue
            v = loc[nm]
            if nm in ("self", "cls") and nm == names[0]:
                self_obj = v if nm == "self" else None
                continue
            if len(out) >= 8:
                break
            out[nm] = self.summ(v)
        return out, self_obj

    def _params(self, obj):
        try:
            d = object.__getattribute__(obj, "__dict__")
        except Exception:
            return None
        params = {}
        try:
            items = list(d.items())
        except Exception:
            return None
        for nm, v in items:
            if v is None or type(nm) is not str or not PARAM_RE.match(nm):
                continue
            tm = type(v).__module__ or ""
            if (tm == "numpy" and getattr(v, "ndim", 0) >= 1 and getattr(getattr(v, "dtype", None), "kind", "") in "fciu") \
                    or (tm.startswith("torch") and hasattr(v, "detach")):
                params[nm] = self.summ(v)
                if len(params) >= PARAM_MAX:
                    break
        if params and not any(not re.match(r"^(b|bias|biases|gamma|beta|intercept_)", k) for k in params):
            # 편향·정규화 값만 있고 가중치가 없으면: 정규화 층(gamma·beta)만 층으로 본다
            if not ("gamma" in params or "beta" in params):
                return None
        return params or None

    def _inst_name(self, obj, caller):
        key = self.tags.get(obj)
        name = self.inst_names.get(key)
        if name:
            return name
        try:
            owner = caller.f_locals.get("self") if caller is not None else None
            if owner is not None and owner is not obj:
                od = object.__getattribute__(owner, "__dict__")
                for attr, val in od.items():
                    if val is obj:
                        name = type(owner).__name__ + "." + attr
                        break
                    if type(val) in (list, tuple):
                        for i, item in enumerate(val):
                            if item is obj:
                                name = "%s.%s[%d]" % (type(owner).__name__, attr, i)
                                break
                    if name:
                        break
        except Exception:
            name = None
        if not name:
            t = type(obj).__name__
            self.inst_seq[t] = self.inst_seq.get(t, 0) + 1
            name = "%s#%d" % (t, self.inst_seq[t])
        self.inst_names[key] = name
        return name

    def _estimator(self, est):
        info = {"class": type(est).__name__}
        for attr in ("n_features_in_", "n_estimators", "max_depth", "n_classes_"):
            try:
                v = getattr(est, attr, None)
                if isinstance(v, (int, float)):
                    info[attr] = num(v)
            except Exception:
                pass
        try:
            ests = getattr(est, "estimators_", None)
            if ests is not None:
                info["trees"] = len(ests)
        except Exception:
            pass
        for attr in ("feature_importances_", "coef_"):
            try:
                v = getattr(est, attr, None)
                if v is not None:
                    info[attr] = self.summ(v, want_full=False)
                    import numpy as np
                    flat = np.asarray(v).reshape(-1)
                    if flat.size <= 256:
                        info[attr]["full"] = [num(x) for x in flat.tolist()]
            except Exception:
                pass
        names = getattr(est, "feature_names_in_", None)
        if names is not None:
            try:
                info["features"] = [str(x)[:30] for x in list(names)[:256]]
            except Exception:
                pass
        return info

    # -- sqlite3 감시 -------------------------------------------------
    def _patch_sqlite(self):
        rec = self
        orig = self.orig_connect

        @functools.wraps(orig)
        def connect(*args, **kwargs):
            conn = orig(*args, **kwargs)
            try:
                if rec.active:
                    target = args[0] if args else kwargs.get("database", "")
                    name = os.path.basename(str(target)) or str(target)
                    if str(target) not in (":memory:", "") and str(target) not in rec.db_paths:
                        rec.db_paths.append(str(target))
                    conn.set_trace_callback(lambda sql, _n=name: rec._on_sql(sql, _n))
                    rec.conns.append(conn)
            except Exception as e:
                rec.fail(e)
            return conn

        sqlite3.connect = connect
        sqlite3.dbapi2.connect = connect

    def _unpatch_sqlite(self):
        sqlite3.connect = self.orig_connect
        sqlite3.dbapi2.connect = self.orig_connect
        for c in self.conns:
            try:
                c.set_trace_callback(None)
            except Exception:
                pass
        self.conns = []

    def _on_sql(self, sql, dbname):
        if not self.active or threading.get_ident() != self.thread:
            return
        try:
            text = " ".join(str(sql).split())
            if not SQL_RE.match(text):
                return
            info = sql_info(text)
            e = self._proj_frame()
            fid = e.fid if e else None
            if e is not None and e.mode == "quiet":
                self.sql_counts[(fid, info["verb"], info["table"])] = self.sql_counts.get((fid, info["verb"], info["table"]), 0) + 1
                return
            key = (fid, info["verb"], info["table"], tuple(info["reads"]))
            n = self.sql_counts.get(key, 0)
            self.sql_counts[key] = n + 1
            if n >= PER_PAIR:
                return
            ev = {"k": "sql", "fn": fid, "db": dbname, "sql": self.summ.mask(text)[:600]}
            ev.update(info)
            self._link(ev, next((x for x in reversed(self.stack) if x.mode == "rec"), None))
            if e is not None:
                ev["at"] = [self._rel(e.frame.f_code.co_filename), e.frame.f_lineno]
            self.emit(ev)
        except Exception as err:
            self.fail(err)

    # -- PyTorch 층 ---------------------------------------------------
    def _attach_torch(self):
        try:
            import torch.nn.modules.module as tm
        except Exception:
            self.torch_handles = [None]
            return
        rec = self

        def pre(module, inputs):
            try:
                if rec.active and threading.get_ident() == rec.thread:
                    rec._on_torch_pre(module)
            except RecursionError:
                rec.skipped_deep += 1
            except Exception as e:
                rec.fail(e)
            return None

        def post(module, inputs, output):
            try:
                if rec.active and threading.get_ident() == rec.thread:
                    rec._on_torch_layer(module, inputs, output)
            except RecursionError:
                rec.skipped_deep += 1
            except Exception as e:
                rec.fail(e)
            return None

        h1 = tm.register_module_forward_pre_hook(pre)
        h2 = tm.register_module_forward_hook(post)
        self.torch_handles = [h1, h2]

    @staticmethod
    def _is_loss(module):
        t = type(module)
        return (t.__module__ or "").startswith("torch.nn.modules.loss") or t.__name__.endswith("Loss")

    def _on_torch_pre(self, module):
        tag = self.tags.get(module)
        if tag not in self.torch_names:
            if self._is_loss(module):
                self.torch_names[tag] = None  # 손실 함수는 모델이 아님: 기록 안 함
            else:
                self._name_torch_root(module)
        anchor = self.stack[-1].frame if self.stack else None
        if self.torch_stack:
            # 오류로 post hook 없이 끝난 모듈 칸이 남아 있으면 비운다 (그 칸을 연 파이썬 호출이 이미 끝남)
            a0 = self.torch_stack[0][2]
            if a0 is not None and not any(en.frame is a0 for en in reversed(self.stack)):
                del self.torch_stack[:]
                self._end_run()
        if not self.torch_stack:
            self.torch_run += 1  # 바깥 모듈 호출 1번 = 모델 실행 1번
            # 층 기록 여부는 실행 단위로 정한다: 같은 층을 여러 번 부르는 모델(RNN 셀·임베딩 반복)도
            # 실행이 중간에 잘리지 않게, 모델마다 앞 PER_LAYER 번의 실행을 통째로 기록한다
            # 부른 내 함수별로 따로 센다: 학습 반복이 예산을 다 써도 평가·예측(generate 등) 실행은 기록된다
            e = self._proj_frame()
            key = (tag, e.fid if e else None)
            n = self.root_runs.get(key, 0) + 1
            self.root_runs[key] = n
            self.run_rec = n <= PER_LAYER and self.root_ev.get(key, 0) < RUN_EVENT_BUDGET
            self.layer_counts = {}
            self.run_key, self.run_ev0 = key, len(self.events)
        self.torch_stack.append([tag, False, anchor])

    def _name_torch_root(self, root):
        base = type(root).__name__
        n = sum(1 for m in self.models.values() if m["class"] == base)
        rname = base if n == 0 else "%s#%d" % (base, n + 1)
        layers = []
        for name, m in root.named_modules():
            tag = self.tags.get(m)
            if self.torch_names.get(tag):
                continue
            full = rname + ("." + name if name else "")
            self.torch_names[tag] = full
            leaf = not any(True for _ in m.children())
            if leaf and name:
                pc = sum(int(p.numel()) for p in m.parameters(recurse=False))
                layers.append({"inst": full, "type": type(m).__name__, "params": pc})
        total = sum(int(p.numel()) for p in root.parameters())
        self.models[rname] = {"name": rname, "class": base, "kind": "torch", "layers": layers, "params": total}

    def _on_torch_layer(self, module, inputs, output):
        tag = self.tags.get(module)
        # 이 모듈의 실행 칸을 스택에서 꺼낸다 (중간에 오류로 끝난 칸이 남아 있으면 함께 정리)
        fired = False
        for j in range(len(self.torch_stack) - 1, -1, -1):
            if self.torch_stack[j][0] == tag:
                fired = self.torch_stack[j][1]
                del self.torch_stack[j:]
                break
        if not self.torch_stack:
            self._end_run()
        name = self.torch_names.get(tag)
        if not name:
            return
        leaf = not any(True for _ in module.children())
        # 묶음 모듈은 안쪽 층이 하나도 기록되지 않았을 때만 기록한다
        # (예: Transformer 빠른 경로, MultiheadAttention 처럼 자식 모듈을 부르지 않고 직접 계산하는 경우)
        if not leaf and fired:
            self._mark_torch_fired()
            return
        self._mark_torch_fired()
        if not self.run_rec:
            return
        n = self.layer_counts.get(name, 0)
        if n >= LAYER_REPEAT_MAX:
            return
        self.layer_counts[name] = n + 1
        e = self._proj_frame()
        x = inputs[0] if isinstance(inputs, tuple) and inputs else inputs
        y = output
        if isinstance(output, (tuple, list)) and output and hasattr(output[0], "shape"):
            y = output[0]  # LSTM (출력, (h, c)) · 어텐션 (출력, 가중치): 주 출력만
        ev = {"k": "layer", "inst": name, "ltype": type(module).__name__, "fn": e.fid if e else None,
              "run": self.torch_run, "in": self.summ(x), "out": self.summ(y)}
        if not leaf:
            ev["composite"] = True
        params = {}
        for pn, p in module.named_parameters(recurse=not leaf):
            params[pn] = self.summ(p)
            if len(params) >= PARAM_MAX:
                break
        if params:
            ev["params"] = params
        self.emit(ev)

    def _end_run(self):
        """모델 실행 1번이 끝남: 쓴 이벤트 수를 그 모델·부른 함수 몫에 더한다."""
        if self.run_key is not None:
            self.root_ev[self.run_key] = self.root_ev.get(self.run_key, 0) + len(self.events) - self.run_ev0
            self.run_key = None

    def _mark_torch_fired(self):
        if self.torch_stack:
            self.torch_stack[-1][1] = True


# ---------------------------------------------------------------- 명령
OUT_KEEP = 200  # 프로그램 출력 사본: 앞 200줄 + 끝 200줄 (전후 비교용)


class OutTee:
    """프로그램의 print 출력을 그대로 내보내면서 사본을 조금 남긴다.
    쓰기(write)만 가로채고 나머지(flush·isatty·encoding·fileno …)는 모두 원래 출력에 넘긴다."""

    def __init__(self, real):
        self._gb_real = real
        self._gb_hash = hashlib.sha1()
        self._gb_head = []
        self._gb_tail = collections.deque(maxlen=OUT_KEEP)
        self._gb_buf = ""
        self._gb_n = 0

    def write(self, s):
        n = self._gb_real.write(s)
        try:
            self._gb_take(s)
        except Exception:
            pass
        return n

    def writelines(self, lines):
        for s in lines:
            self.write(s)

    def __getattr__(self, name):
        return getattr(self._gb_real, name)

    def _gb_take(self, s):
        if not isinstance(s, str):
            return
        self._gb_hash.update(s.encode("utf-8", "replace"))
        buf = self._gb_buf + s.replace("\r\n", "\n")
        *done, self._gb_buf = buf.split("\n")
        for ln in done:
            self._gb_line(ln)
        if len(self._gb_buf) > 4000:  # 줄바꿈 없이 계속 쓰는 출력
            self._gb_line(self._gb_buf)
            self._gb_buf = ""

    def _gb_line(self, ln):
        ln = ln.rsplit("\r", 1)[-1][:300]  # 진행 막대(\r 로 덮어쓰기)는 마지막 모습만
        if self._gb_n < OUT_KEEP:
            self._gb_head.append(ln)
        else:
            self._gb_tail.append(ln)
        self._gb_n += 1

    def result(self, mask):
        if self._gb_buf:
            self._gb_line(self._gb_buf)
            self._gb_buf = ""
        clean = lambda xs: [mask(hide_secrets(x)) for x in xs]  # noqa: E731
        return {"lines": self._gb_n, "hash": self._gb_hash.hexdigest()[:16], "head": clean(self._gb_head),
                "tail": clean(self._gb_tail), "skipped": max(0, self._gb_n - OUT_KEEP - len(self._gb_tail))}


def parse_args(argv, anywhere=False):
    """anywhere=True (summary·scan): 옵션이 파일 이름 뒤에 와도 읽는다.
    run 은 첫 위치 인자부터 실행할 프로그램 몫이라 그 뒤는 건드리지 않는다."""
    opts = {"full": False, "root": None, "out": None, "max_events": 5000, "open": False}
    rest = []
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == "--":
            rest = rest + argv[i + 1:] if anywhere else argv[i + 1:]
            break
        if anywhere and not a.startswith("-"):
            rest.append(a)
            i += 1
            continue
        if a == "--full":
            opts["full"] = True
        elif a == "--root":
            i += 1
            opts["root"] = argv[i]
        elif a == "--out":
            i += 1
            opts["out"] = argv[i]
        elif a == "--max-events":
            i += 1
            opts["max_events"] = int(argv[i])
        elif a == "--no-source":
            opts["no_source"] = True
        elif a == "--no-stdout":
            opts["no_stdout"] = True
        elif a == "--lines":
            i += 1
            opts["lines"] = int(argv[i])
        elif a.startswith("-") and not rest:
            raise SystemExit("알 수 없는 옵션: " + a)
        else:
            rest = argv[i:]
            break
        i += 1
    if rest and re.match(r"^(python[\d.]*|py)(\.exe)?$", os.path.basename(rest[0]).lower()):
        rest = rest[1:]
    return opts, rest


def snapshot_files(root, limit=5000):
    """프로젝트 파일 목록과 (크기, 수정 시각). 실행 전후를 비교해 바뀐 파일을 찾는다."""
    snap = {}
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d == "__pycache__" or not is_skipped_dir(d)]
        for f in filenames:
            p = os.path.join(dirpath, f)
            try:
                st = os.stat(p)
            except OSError:
                continue
            snap[os.path.relpath(p, root).replace("\\", "/")] = (st.st_size, st.st_mtime_ns)
            if len(snap) >= limit:
                return snap, True
    return snap, False


def diff_snapshots(a, b):
    out = []
    for k in sorted(set(a) | set(b)):
        if k not in a:
            out.append({"file": k, "change": "added", "size": b[k][0]})
        elif k not in b:
            out.append({"file": k, "change": "deleted", "size_before": a[k][0]})
        elif a[k] != b[k]:
            out.append({"file": k, "change": "modified", "size_before": a[k][0], "size": b[k][0]})
    return out


def project_frames(tb, root, sk, mask):
    """오류 traceback 중 내 프로젝트 파일에 있는 줄들 (바깥 → 안쪽)."""
    frames = []
    me = os.path.normcase(os.path.abspath(__file__))
    rootn = os.path.normcase(root) + os.sep
    last_outside = None
    for fs in traceback.extract_tb(tb):
        if not fs.filename or fs.filename.startswith("<"):  # <frozen runpy> 같은 파이썬 내부
            continue
        path = os.path.normcase(os.path.abspath(fs.filename))
        if path == me or not path.startswith(rootn):
            last_outside = fs.filename
            continue
        last_outside = None
        rel = os.path.relpath(os.path.abspath(fs.filename), root).replace("\\", "/")
        frames.append({"file": rel, "line": fs.lineno, "name": fs.name, "fn": sk.function_at(rel, fs.lineno),
                       "code": mask(hide_secrets((fs.line or "").strip()))[:200]})
    where = None
    if last_outside and frames:  # 마지막으로 내 코드를 떠나 라이브러리 안에서 오류가 났다
        parts = re.split(r"[\\/]", last_outside)
        for key in ("site-packages", "dist-packages"):
            if key in parts and parts.index(key) + 1 < len(parts):
                where = parts[parts.index(key) + 1]
                break
        where = where or os.path.basename(last_outside)
    return frames[-15:], where


def module_file(target, base):
    """'pkg.sub' → base/pkg/sub.py 또는 base/pkg/sub/__main__.py (없으면 None)."""
    parts = target.split(".")
    if not all(re.match(r"^[A-Za-z_]\w*$", p) for p in parts):
        return None
    p = os.path.join(base, *parts)
    for cand in (p + ".py", os.path.join(p, "__main__.py")):
        if os.path.isfile(cand):
            return os.path.abspath(cand)
    return None


def project_info(root):
    name = os.path.basename(os.path.normpath(root)) or "project"
    return re.sub(r"[^\w\-.가-힣]", "_", name)


def out_path(opts, root, stamp, prefix="trace"):
    if opts["out"]:
        return opts["out"]
    base = os.path.join(os.path.expanduser("~"), ".glassbox", project_info(root))
    os.makedirs(base, exist_ok=True)
    path = os.path.join(base, "%s-%s.json" % (prefix, stamp))
    n = 2
    while os.path.exists(path):  # 같은 초에 두 번 기록해도 덮어쓰지 않게
        path = os.path.join(base, "%s-%s-%d.json" % (prefix, stamp, n))
        n += 1
    return path


def find_dbs(root, extra=()):
    paths = []
    for p in iter_project_files(root, DB_EXT, limit=30):
        paths.append(os.path.abspath(p))
    for p in extra:
        ap = os.path.abspath(p)
        if os.path.isfile(ap) and ap not in paths:
            paths.append(ap)
    return paths


def schema_for(paths, root, connect):
    dbs = []
    for p in paths:
        try:
            if os.path.getsize(p) > 4 * 1024 ** 3:
                continue
            tables = read_db_schema(p, connect)
            rel = os.path.relpath(p, root).replace("\\", "/") if os.path.normcase(p).startswith(os.path.normcase(root)) else os.path.basename(p)
            dbs.append({"file": rel, "name": os.path.basename(p), "tables": tables})
        except Exception as e:
            dbs.append({"file": os.path.basename(p), "name": os.path.basename(p), "tables": [], "error": str(e)[:120]})
    return dbs


def clean_json(v):
    if isinstance(v, float):
        return v if math.isfinite(v) else str(v)
    if isinstance(v, dict):
        return {str(k): clean_json(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [clean_json(x) for x in v]
    return v


def write_trace(path, data):
    tmp = path + ".part"
    try:
        text = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    except (ValueError, TypeError):
        text = json.dumps(clean_json(data), ensure_ascii=False, separators=(",", ":"), default=str)
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, path)


def base_meta(root, command, full):
    return {
        "project": project_info(root),
        "recorded_at": _dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "command": command,
        "python": "%d.%d.%d" % sys.version_info[:3],
        "platform": sys.platform,
        "full": full,
        "glassbox": VERSION,
    }


def cmd_scan(opts, _rest):
    root = os.path.abspath(opts["root"] or os.getcwd())
    sk = Skeleton(root, exclude=[__file__]).build().finish()
    dbs = schema_for(find_dbs(root), root, sqlite3.connect)
    stamp = _dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    data = {"format": FORMAT, "version": 1, "meta": base_meta(root, "scan", False),
            "skeleton": {"modules": list(sk.modules.values()), "functions": list(sk.functions.values()), "errors": sk.errors},
            "dbs": dbs, "events": [], "models": []}
    data["meta"]["kind"] = "scan"
    if not opts.get("no_source"):
        data["sources"] = sk.pack_sources(Summarizer(False, root).mask)
    path = out_path(opts, root, stamp, prefix="scan")
    write_trace(path, data)
    say("[glassbox] 뼈대 읽기 완료: 함수 %d개, DB %d개" % (len(sk.functions), len(dbs)))
    say("[glassbox] 저장: " + path)
    return 0


def cmd_run(opts, rest):
    if not rest:
        raise SystemExit("실행할 스크립트를 주세요. 예: python glassbox.py run -- python predict.py")
    root = os.path.abspath(opts["root"] or os.getcwd())
    module_mode = rest[0] == "-m"
    if module_mode:
        if len(rest) < 2:
            raise SystemExit("-m 뒤에 모듈 이름이 필요해요")
        target, args = rest[1], rest[2:]
        # 모듈 파일 위치를 import 없이 찾는다 (find_spec 은 상위 패키지를 실제로 import 해서
        # 기록 전에 프로젝트 코드가 실행되고 __pycache__ 가 생길 수 있음)
        main_file = module_file(target, os.getcwd())
    else:
        target, args = rest[0], rest[1:]
        if not os.path.isfile(target):
            raise SystemExit("스크립트를 찾을 수 없어요: " + target)
        main_file = os.path.abspath(target)
    say("[glassbox] 뼈대 읽는 중... (%s)" % root)
    sk = Skeleton(root, exclude=[__file__]).build().finish()
    db_files = find_dbs(root)
    dbs_before = schema_for(db_files, root, sqlite3.connect)

    snap_before, snap_partial = snapshot_files(root)
    rec = Recorder(root, sk, full=opts["full"], max_events=opts["max_events"], main_file=main_file)
    old_argv, old_path0, old_dwb = sys.argv[:], sys.path[0] if sys.path else None, sys.dont_write_bytecode
    sys.dont_write_bytecode = True  # 프로젝트 폴더에 __pycache__ 를 만들지 않음
    exit_code = 0
    error = None
    error_trace, error_in = [], None
    say("[glassbox] 기록 시작: %s %s" % (target, " ".join(args)))
    say("-" * 60)
    tee = None
    if not opts.get("no_stdout"):
        tee = OutTee(sys.stdout)
        sys.stdout = tee
    t_start = time.perf_counter()
    try:
        if module_mode:
            sys.argv = [target] + args
            sys.path.insert(0, os.getcwd())
            rec.start()
            runpy.run_module(target, run_name="__main__", alter_sys=True)
        else:
            sys.argv = [main_file] + args
            sys.path.insert(0, os.path.dirname(main_file))
            rec.start()
            runpy.run_path(main_file, run_name="__main__")
    except SystemExit as e:
        exit_code = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
    except KeyboardInterrupt:
        # 서버·게임 루프처럼 끝나지 않는 프로그램을 Ctrl+C 로 멈춘 것: 오류가 아니라 '여기까지 기록'
        exit_code = 130
        rec.notes.append("Ctrl+C 로 멈춤: 멈춘 순간까지 기록함")
        traceback.print_exc()
    except BaseException as e:  # 프로그램 오류도 기록에 남긴다
        exit_code = 1
        error = rec.summ.mask(hide_secrets("".join(traceback.format_exception_only(type(e), e)).strip()))
        try:
            error_trace, error_in = project_frames(e.__traceback__, root, sk, rec.summ.mask)
        except Exception:
            error_trace, error_in = [], None
        traceback.print_exc()
    finally:
        rec.stop()
        if tee is not None and sys.stdout is tee:
            sys.stdout = tee._gb_real
        sys.argv = old_argv
        if old_path0 is not None and sys.path and sys.path[0] != old_path0:
            sys.path.pop(0)
        sys.dont_write_bytecode = old_dwb
    duration = round((time.perf_counter() - t_start) * 1000, 1)
    say("-" * 60)
    snap_after, _ = snapshot_files(root)
    file_changes = diff_snapshots(snap_before, snap_after)

    extra = [p for p in rec.db_paths if os.path.isfile(p)]
    all_dbs = list(dict.fromkeys(db_files + [os.path.abspath(p) for p in extra]))
    dbs_after = schema_for(all_dbs, root, sqlite3.connect)
    before = {(d["file"], t["name"]): t.get("rows") for d in dbs_before for t in d["tables"]}
    for d in dbs_after:
        for t in d["tables"]:
            t["rows_before"] = before.get((d["file"], t["name"]))
            t["rows_after"] = t.pop("rows", None)

    stamp = _dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    meta = base_meta(root, " ".join(["python", os.path.relpath(target, root) if not module_mode else "-m " + target] + args), opts["full"])
    meta.update({
        "kind": "run", "exit_code": exit_code, "error": error, "error_trace": error_trace, "error_in": error_in,
        "duration_ms": duration,
        "file_changes": file_changes[:100], "files_watched": len(snap_before), "files_watch_partial": snap_partial,
        "events": len(rec.events), "truncated": rec.truncated, "notes": rec.notes,
        "call_counts": rec.counts, "main_module": module_name(root, main_file) if main_file else target,
        "threads": "메인 스레드만 기록",
    })
    if tee is not None:
        try:
            meta["stdout"] = tee.result(rec.summ.mask)
        except Exception:
            pass
    data = {
        "format": FORMAT, "version": 1, "meta": meta,
        "skeleton": {"modules": list(sk.modules.values()), "functions": list(sk.functions.values()), "errors": sk.errors},
        "dbs": dbs_after, "events": rec.events, "models": list(rec.models.values()),
    }
    if not opts.get("no_source"):
        ran_files = [sk.functions[f]["file"] for f in rec.counts if f in sk.functions]
        data["sources"] = sk.pack_sources(rec.summ.mask, first=list(dict.fromkeys(ran_files)))
    path = out_path(opts, root, stamp)
    write_trace(path, data)
    size_kb = os.path.getsize(path) / 1024
    say("[glassbox] 기록 완료: 이벤트 %d개, %.0f ms%s" % (len(rec.events), duration, " (일부만 기록)" if rec.truncated else ""))
    for n in rec.notes:
        say("[glassbox] 참고: " + n)
    if file_changes:
        say("[glassbox] 실행 중 바뀐 프로젝트 파일 %d개 (프로그램이 바꾼 것): %s" % (
            len(file_changes), ", ".join(c["file"] for c in file_changes[:5]) + (" …" if len(file_changes) > 5 else "")))
    say("[glassbox] 저장: %s (%.0f KB)" % (path, size_kb))
    say("[glassbox] 글래스박스 화면에서 [파일 열기]로 이 파일을 여세요.")
    say("[glassbox] 글로 요약: python %s summary" % (sys.argv[0] if sys.argv and sys.argv[0].endswith(".py") else "glassbox.py"))
    return exit_code


# ---------------------------------------------------------------- 글 요약 (AI가 읽기용)
def fmt_val(v, width=60):
    """값 요약 하나를 짧은 글로: ndarray(1,6,4)[0.43~0.61], 'text', 3, {price=1000, stock=5}."""
    if not isinstance(v, dict):
        return str(v)[:width]
    t = v.get("type", "?")
    short = t.rsplit(".", 1)[-1] if t.count(".") else t
    if t == "bool" and "value" in v:
        return "True" if v["value"] else "False"
    if "value" in v and "shape" not in v or (v.get("shape") == [] and "value" in v):
        return str(v["value"])[:width]
    if "text" in v:
        s = v["text"]
        return repr(s if len(s) <= width else s[:width] + "…")
    if "shape" in v:
        dims = ",".join(str(x) for x in v["shape"])
        out = "%s(%s)" % (short, dims)
        if "min" in v and "max" in v:
            if v["min"] == v["max"]:
                out += "=%s" % v["min"]
            else:
                out += "[%s~%s]" % (v["min"], v["max"])
        return out
    if t == "generator":
        parts = v.get("parts") or []
        n = v.get("yields", 0)
        out = "yield %d번" % n
        if parts:
            out += ": " + ", ".join(fmt_val(p, 16) for p in parts) + (" …" if n > len(parts) else "")
        if v.get("result"):
            out += " / return " + fmt_val(v["result"], 20)
        return out[:width + 20]
    if "keys" in v:
        return _fmt_dict(v, short, width)
    if "len" in v:
        out = "%s[%d]" % (short, v["len"])
        first = (v.get("parts") or [None])[0]
        if isinstance(first, dict) and first.get("keys"):
            out += " " + _fmt_dict(first, "", max(16, width - len(out) - 1))
        return out
    return short


def _fmt_dict(v, short, width):
    """dict 요약을 {price=1000, stock=5} 처럼. 값이 없으면 키만 {price, stock}."""
    keys = v.get("keys") or []
    parts = v.get("parts") or []
    n = v.get("len", len(keys))
    head = "" if short == "dict" else short
    items = []
    for i, k in enumerate(keys):
        items.append("%s=%s" % (k, fmt_val(parts[i], 16)) if i < len(parts) else k)
    body, shown = "", 0
    for it in items:
        cand = body + (", " if body else "") + it
        if shown and len(head) + len(cand) + 2 > width:
            break
        body, shown = cand, shown + 1
    if shown < n:
        body += (" " if body else "") + "…외 %d개" % (n - shown)
    return "%s{%s}" % (head, body)


def _fn_label(fid):
    return fid.replace(":", ".")


SQL_OP_LABEL = {"read": "읽기", "write": "쓰기", "schema": "구조 변경", "other": "기타"}


def _shape(v):
    if isinstance(v, dict) and "shape" in v:
        return "(%s)" % ",".join(str(x) for x in v["shape"])
    return fmt_val(v, 20)


def layer_groups(events, meta):
    """층 이벤트를 '모델 실행 1번' 단위로 묶는다: [(부른 함수, [층 글...]), ...]"""
    calls = {e.get("i"): e for e in events if e.get("k") == "call"}
    rets = {e.get("call"): e for e in events if e.get("k") == "return"}
    err_fns = {fr.get("fn") for fr in meta.get("error_trace") or [] if fr.get("fn")}
    parent = {}
    st = []
    for e in events:
        k = e.get("k")
        if k == "return":
            for j in range(len(st) - 1, -1, -1):
                if st[j] == e.get("call"):
                    del st[j:]
                    break
            continue
        parent[e.get("i")] = e.get("up") if "up" in e else (st[-1] if st else None)
        if k == "call":
            st.append(e.get("i"))

    def act_name(e):
        last = e.get("fn", "").rsplit(".", 1)[-1].rsplit(":", 1)[-1]
        if last.lower() in ACTIVATIONS:
            return last
        if e.get("self") and e["self"].lower() in ACTIVATIONS and not e.get("params"):
            return e["self"]
        return None

    stage = set()
    groups = []
    for e in events:
        k = e.get("k")
        if k not in ("call", "layer"):
            continue
        if k == "call" and not e.get("inst") and not act_name(e):
            continue
        # 이미 층으로 센 호출 안쪽(예: __call__ → forward, ReLU.forward → relu)은 건너뜀
        p, inner = parent.get(e.get("i")), False
        while p is not None:
            if p in stage:
                inner = True
                break
            p = parent.get(p)
        if inner:
            continue
        if k == "layer":
            item = "%s(%s) %s→%s" % (e.get("inst"), e.get("ltype"), _shape(e.get("in")), _shape(e.get("out")))
        elif e.get("inst"):
            stage.add(e["i"])
            args = e.get("args") or {}
            r = rets.get(e["i"])
            rv = (r or {}).get("value") or {}
            failed = e.get("fn") in err_fns and rv.get("type") in (None, "None")
            item = "%s(%s) %s→%s" % (e["inst"], e.get("ltype", ""), _shape(next(iter(args.values()), None)),
                                      "✗오류" if failed else _shape(rv) if r else "?")
        else:
            stage.add(e["i"])
            item = act_name(e)
        p = parent.get(e.get("i"))
        title = _fn_label(calls[p]["fn"]) if p in calls else "(맨 바깥)"
        # PyTorch 층은 바깥 모듈 호출 번호(run)로 묶는다 (모델 안 내 코드 Block.forward 등을 거쳐도 한 줄)
        key = ("run", e["run"]) if k == "layer" and e.get("run") is not None else ("p", p)
        if k == "call" and groups and groups[-1][0][0] == "run" and groups[-1][3] == p:
            key = groups[-1][0]  # torch 층 사이의 F.relu 같은 활성화 함수
        if groups and groups[-1][0] == key:
            groups[-1][2].append(item)
            if k == "layer":
                groups[-1][3] = p
        else:
            groups.append([key, title, [item], p])
    return [(title, items) for _key, title, items, _p in groups]


def summarize(data, max_lines=250):
    """기록 파일(dict)을 AI가 읽기 좋은 짧은 글로 바꾼다."""
    meta = data.get("meta", {})
    events = data.get("events", [])
    sk = data.get("skeleton", {})
    out = []
    kind = meta.get("kind", "run")
    out.append("# 글래스박스 %s 요약 · 프로젝트 %s" % ("실행 기록" if kind == "run" else "뼈대(실행 없음)", meta.get("project", "?")))
    if kind == "run":
        head = "명령: %s · 종료 코드 %s · %s ms · 이벤트 %s개" % (
            meta.get("command"), meta.get("exit_code"), meta.get("duration_ms"), meta.get("events", len(events)))
        out.append(head + (" · --full" if meta.get("full") else ""))
        if meta.get("error"):
            out.append("오류로 끝남: " + str(meta["error"])[:300])
        if meta.get("truncated"):
            out.append("주의: 이벤트 한도에 걸려 뒷부분은 기록되지 않음")
        for n in meta.get("notes") or []:
            out.append("참고: " + str(n))
        frames = meta.get("error_trace") or []
        if frames:
            out.append("")
            out.append("## 오류 위치 (바깥 → 안쪽, 마지막 줄이 오류가 난 내 코드)")
            for fr in frames:
                out.append("%s:%s %s  | %s" % (fr.get("file"), fr.get("line"), fr.get("fn") or fr.get("name"), fr.get("code", "")))
            if meta.get("error_in"):
                out.append("(마지막 줄에서 부른 라이브러리 %s 안에서 오류가 났음)" % meta["error_in"])

    # 1) 실행 흐름: 호출 트리
    if events:
        out.append("")
        out.append("## 실행 흐름 (들여쓰기 = 누가 불렀나, → 반환값, SQL·층은 그 함수 안에서 일어난 일)")
        returns = {e.get("call"): e for e in events if e.get("k") == "return"}
        err_fns = {fr.get("fn") for fr in meta.get("error_trace") or [] if fr.get("fn")}
        raised_known = any(e.get("raised") for e in events)  # 0.3.1 이전 기록에는 예외 표시가 없음
        depth_of = {}
        closed = set()
        tree = []

        def open_depth(fid):
            # fid 함수의 아직 안 끝난 가장 최근 호출 아래 깊이
            if fid is None:
                return 0
            for idx in range(len(tree) - 1, -1, -1):
                c = tree[idx]
                if c[0] == "call" and c[1].get("fn") == fid and c[1].get("i") not in closed:
                    return depth_of[c[1].get("i")] + 1
            return 0

        def up_depth(e):
            # 제너레이터·코루틴처럼 겹친 호출: 기록기가 적어 둔 부모 호출 번호(up)를 따른다
            up = e.get("up")
            return depth_of[up] + 1 if up in depth_of else 0

        for e in events:
            k = e.get("k")
            if k == "call":
                d = up_depth(e) if "up" in e else open_depth(e.get("by"))
                depth_of[e.get("i")] = d
                tree.append(("call", e, d))
            elif k == "return":
                closed.add(e.get("call"))
            elif k in ("sql", "layer"):
                tree.append((k, e, up_depth(e) if "up" in e else open_depth(e.get("fn"))))
        lines = []
        for k, e, d in _collapse_siblings(tree):
            pad = "  " * d
            if k == "more":
                lines.append("%s… %s 같은 호출 %d번 더 (생략)" % (pad, _fn_label(e["fn"]), e["n"]))
                continue
            if k == "call":
                fn = e["fn"]
                if fn.endswith(".<module>"):
                    lines.append(pad + "%s.py 실행" % fn[:-len(".<module>")].replace(".", "/"))
                    continue
                if e.get("lib"):
                    lines.append(pad + _fn_label(fn) + "(…) · 라이브러리")
                    continue
                args = ", ".join("%s=%s" % (a, fmt_val(v, 30)) for a, v in (e.get("args") or {}).items())
                r = returns.get(e.get("i"))
                rv = (r or {}).get("value") or {}
                if e["fn"] in err_fns and rv.get("type") in (None, "None") and (r is None or r.get("raised") or not raised_known):
                    ret = " → ✗ 오류로 멈춤"
                elif r is not None and r.get("raised"):
                    ret = " → ✗ 예외로 빠져나감"
                else:
                    ret = (" → " + fmt_val(rv)) if r is not None and rv.get("type") != "None" else ""
                extra = ""
                if e.get("inst"):
                    ps = " ".join("%s(%s)" % (p, ",".join(str(x) for x in (v.get("shape") or []))) if isinstance(v, dict) else p
                                  for p, v in (e.get("params") or {}).items())
                    extra = "  [층 %s · %s %s]" % (e["inst"], e.get("ltype", ""), ps)
                at = e.get("at") or ["", ""]
                lines.append("%s%s(%s)%s%s  @%s:%s" % (pad, _fn_label(fn), args, ret, extra, at[0], at[1]))
            elif k == "sql":
                verb = SQL_OP_LABEL.get(e.get("op"), "기타")
                lines.append("%sSQL %s %s: %s" % (pad, verb, e.get("db", ""), " ".join(str(e.get("sql", "")).split())[:200]))
            else:
                lines.append("%s[층 %s · %s] %s → %s" % (pad, e.get("inst"), e.get("ltype"), fmt_val(e.get("in")), fmt_val(e.get("out"))))
        # 똑같은 줄이 이어지면 한 줄로
        merged = []
        for ln in lines:
            if merged and merged[-1][0] == ln:
                merged[-1][1] += 1
            else:
                merged.append([ln, 1])
        flow_at = len(out)
        flow = [ln[:240] + ("  (×%d)" % n if n > 1 else "") for ln, n in merged]

        # 걸린 시간 (기록 중 측정: 실제보다 느리므로 서로 비교용)
        t_of = {}
        call_t ={e.get("i"): e for e in events if e.get("k") == "call"}
        for e in events:
            if e.get("k") != "return" or e.get("call") not in call_t:
                continue
            c = call_t[e["call"]]
            if c.get("fn", "").endswith(".<module>") or c.get("t") is None or e.get("t") is None:
                continue
            tot = t_of.setdefault(c["fn"], [0.0, 0])
            tot[0] += e["t"] - c["t"]
            tot[1] += 1
        slow = sorted(t_of.items(), key=lambda kv: -kv[1][0])[:5]
        if slow and slow[0][1][0] >= 1:
            out.append("")
            out.append("## 오래 걸린 함수 (안에서 부른 함수 포함, 기록 중 측정이라 실제보다 느림 · 비교용)")
            for f, (ms, n) in slow:
                out.append("%s  %.1f ms (%d회)" % (_fn_label(f), ms, n))

        counts = meta.get("call_counts") or {}
        many = [(f, c) for f, c in counts.items() if c > PER_PAIR]
        if many:
            out.append("많이 불린 함수(뒷부분은 횟수만 셈): " + ", ".join("%s ×%d" % (_fn_label(f), c) for f, c in many))

    # 2) 모델 층: 모델 실행 1번(같은 함수 안에서 이어진 층들)마다 한 줄
    flow_at = locals().get("flow_at")
    flow = locals().get("flow") or []
    groups = layer_groups(events, meta)
    if groups:
        out.append("")
        out.append("## 모델 층 (실행 순서 · 한 줄 = 모델 실행 1번, 같은 줄 반복은 ×N)")
        merged = []
        for title, items in groups:
            items, pre = _strip_layer_prefix(items)
            if pre:
                title += " [층 이름 앞 %s 생략]" % pre
            # 같은 층이 연달아 반복(RNN 시간 단계 등)되면 'xN'으로 접는다
            packed = []
            for it in items:
                if packed and packed[-1][0] == it:
                    packed[-1][1] += 1
                else:
                    packed.append([it, 1])
            ln = "%s: %s" % (title, _fold_blocks([it + (" ×%d" % n if n > 1 else "") for it, n in packed]))
            if merged and merged[-1][0] == ln:
                merged[-1][1] += 1
            else:
                merged.append([ln, 1])
        folded = _fold_runs(merged)
        for ln, n in folded[:30]:
            out.append((ln if len(ln) <= 900 else ln[:900] + "…") + ("  (×%d)" % n if n > 1 else ""))
        if len(folded) > 30:
            out.append("… 모델 실행 %d줄 더" % (len(folded) - 30))

    # 3) DB
    dbs = data.get("dbs") or []
    if dbs:
        out.append("")
        out.append("## DB (SQLite)")
        sql_count = {}
        for e in events:
            if e.get("k") == "sql":
                for t in ([e.get("table")] if e.get("table") else []) + list(e.get("reads") or []):
                    key = (e.get("db"), t, e.get("op"))
                    sql_count[key] = sql_count.get(key, 0) + 1
        for d in dbs:
            out.append("%s%s" % (d.get("file"), "  (읽기 오류: %s)" % d["error"] if d.get("error") else ""))
            for t in d.get("tables") or []:
                rb, ra = t.get("rows_before"), t.get("rows_after", t.get("rows"))
                rows = ("%s→%s행" % (rb, ra)) if rb is not None and rb != ra else ("%s행" % ra)
                use = []
                r = sql_count.get((d.get("name"), t["name"], "read"))
                w = sql_count.get((d.get("name"), t["name"], "write"))
                if r:
                    use.append("읽기 %d" % r)
                if w:
                    use.append("쓰기 %d" % w)
                cols = ", ".join(c["name"] for c in t.get("columns") or [])
                fks = "; ".join("%s→%s.%s" % (f["from"], f["table"], f["to"]) for f in t.get("fks") or [])
                out.append("  %s(%s) %s%s%s" % (t["name"], cols, rows, " · " + ", ".join(use) if use else "", " · FK " + fks if fks else ""))

    changes = meta.get("file_changes") or []
    if kind == "run" and "file_changes" in meta:
        out.append("")
        out.append("## 실행 중 바뀐 프로젝트 파일 (기록기는 파일을 바꾸지 않으므로 프로그램이 바꾼 것)")
        label = {"added": "새로 생김", "deleted": "지워짐", "modified": "바뀜"}
        for c in changes[:30]:
            out.append("%s · %s" % (c["file"], label.get(c["change"], c["change"])))
        if not changes:
            out.append("없음 (%d개 파일 확인)" % meta.get("files_watched", 0))

    # 4) 구조 점검
    try:
        st = structure_check(data)
        if st["funcs"] or st["deps"]:
            out.append("")
            out.extend(structure_lines(st, sk))
    except Exception as e:  # 요약의 다른 칸은 그대로 보여 준다
        out.append("")
        out.append("(구조 점검 실패: %s)" % type(e).__name__)

    # 5) 실행 안 된 코드 / 뼈대
    funcs = [f for f in sk.get("functions") or [] if f.get("kind") != "module"]
    if funcs:
        out.append("")
        if kind == "run":
            ran = set(meta.get("call_counts") or {}) | {e.get("fn") for e in events if e.get("k") == "call"}
            ran_mods = {f.split(".")[0] for f in ran}
            not_ran = [f for f in funcs if f["id"] not in ran]
            idle_mods = sorted({f["module"] for f in not_ran if f["module"] not in ran_mods})
            out.append("## 이번 실행에서 안 지나간 코드")
            if idle_mods:
                out.append("파일 전체: " + ", ".join(m.replace(".", "/") + ".py" for m in idle_mods))
            rest = [f for f in not_ran if f["module"] in ran_mods]
            if rest:
                out.append("함수: " + ", ".join("%s(%s:%s)" % (f["id"], f["file"], f["line"]) for f in rest))
            if not idle_mods and not rest:
                out.append("없음")
        else:
            out.append("## 함수 (정적 분석: 부르는 함수 / SQL)")
            for f in funcs:
                calls = ", ".join(f.get("calls") or [])
                sqls = " | ".join(" ".join(str(s.get("sql", s) if isinstance(s, dict) else s).split())[:80] for s in f.get("sql") or [])
                out.append("%s  @%s:%s%s%s" % (f["id"], f["file"], f["line"], "  → " + calls if calls else "", "  SQL: " + sqls if sqls else ""))
    if sk.get("errors"):
        out.append("구문 오류로 못 읽은 파일: " + ", ".join(str(x.get("file", x) if isinstance(x, dict) else x) for x in sk["errors"]))

    if flow_at is not None:
        room = max(60, max_lines - len(out))
        if len(flow) > room:
            # 앞(시작)과 끝(마무리·오류 직전)을 남기고 가운데를 줄인다
            head = room * 2 // 3
            tail = room - head - 1
            flow = flow[:head] + ["… 실행 흐름 %d줄 생략 (summary --lines N 으로 늘리기)" % (len(flow) - head - tail)] + flow[len(flow) - tail:]
        out[flow_at:flow_at] = flow
    if len(out) > max_lines + 60:
        cut = len(out) - max_lines
        out = out[:max_lines] + ["… %d줄 생략 (summary --lines N 으로 늘리기)" % cut]
    return "\n".join(out)


def _fold_runs(merged):
    """모델 실행 줄이 입력 모양만 다르게 반복되면(예측 때 글자를 하나씩 늘려 가며 실행) 첫 묶음만 남기고 접는다."""
    # 모양 숫자·반복 횟수(×N)·묶음 괄호를 지우고 비교: 시간 단계 수만 다른 RNN 실행도 같은 구조로 본다
    norm = [re.sub(r"\[|\]| ×\d+", "", re.sub(r"\(\d[\d,]*\)", "()", ln)) for ln, _ in merged]
    out, i, n = [], 0, len(merged)
    while i < n:
        best = (1, 1)
        for p in range(1, 6):
            r = 1
            while i + (r + 1) * p <= n and norm[i + r * p:i + (r + 1) * p] == norm[i:i + p]:
                r += 1
            if r >= 3 and p * r > best[0] * best[1]:
                best = (p, r)
        p, r = best
        if r >= 3:
            out.extend(merged[i:i + p])
            same = all(merged[i + k] == merged[i + k % p] for k in range(p, p * r))
            out.append(["  ↑ 위 %d줄과 %s 실행이 %d번 더" % (p, "똑같은" if same else "구조가 같고 입력 모양만 다른", r - 1), 1])
            i += p * r
        else:
            out.append(merged[i])
            i += 1
    return out


def _strip_layer_prefix(items):
    """층 이름에 공통으로 붙은 앞부분(예: 'Transformer.transformer.')을 떼어 줄을 짧게."""
    names = [it.split("(", 1)[0] for it in items if "." in it.split("(", 1)[0]]
    if len(names) < 2:
        return items, ""
    parts = [n.split(".") for n in names]
    common = []
    for segs in zip(*[p[:-1] for p in parts]):
        if all(x == segs[0] for x in segs):
            common.append(segs[0])
        else:
            break
    if not common:
        return items, ""
    pre = ".".join(common) + "."
    return [it[len(pre):] if it.startswith(pre) else it for it in items], pre


def _collapse_siblings(tree, keep=2, min_run=4):
    """한 함수 실행 안에서 같은 함수를 연달아 여러 번 부르면(데이터 32개 읽기 등) 앞 keep 번만 펼치고 나머지는 한 줄로."""
    n = len(tree)
    end = [n] * n  # 호출마다 그 안쪽(더 깊은 줄)이 끝나는 위치
    st = []
    for i, (k, e, d) in enumerate(tree):
        while st and st[-1][0] >= d:
            end[st.pop()[1]] = i
        if k == "call":
            st.append((d, i))
    out = []

    def walk(lo, hi):
        i = lo
        while i < hi:
            k, e, d = tree[i]
            if k != "call":
                out.append(tree[i])
                i += 1
                continue
            fn = e.get("fn")
            sibs, j = [i], min(end[i], hi)
            while j < hi and tree[j][0] == "call" and tree[j][2] == d and tree[j][1].get("fn") == fn:
                sibs.append(j)
                j = min(end[j], hi)
            if len(sibs) < min_run:
                out.append(tree[i])
                walk(i + 1, min(end[i], hi))
                i = min(end[i], hi)
                continue
            for s in sibs[:keep]:
                out.append(tree[s])
                walk(s + 1, min(end[s], hi))
            out.append(("more", {"fn": fn, "n": len(sibs) - keep}, d))
            i = j

    walk(0, n)
    return out


def _fold_blocks(items):
    """Transformer 블록처럼 같은 모양의 층 묶음이 반복되면 [묶음] ×N 으로 접는다 (이름 속 번호만 다른 것)."""
    norm = [re.sub(r"\.\d+\.", ".#.", it) for it in items]
    out, i, n = [], 0, len(items)
    while i < n:
        best = (1, 1)  # (주기, 반복 수)
        for p in range(2, (n - i) // 2 + 1):
            r = 1
            while i + (r + 1) * p <= n and norm[i + r * p:i + (r + 1) * p] == norm[i:i + p]:
                r += 1
            if r >= 2 and p * r > best[0] * best[1]:
                best = (p, r)
        p, r = best
        if r >= 2:
            out.append("[%s] ×%d" % (" → ".join(items[i:i + p]), r))
            i += p * r
        else:
            out.append(items[i])
            i += 1
    return " → ".join(out)


# ---------------------------------------------------------------- 구조 점검 (누가 누구를 부르고, 누가 DB·모델을 직접 다루나)
# 학습·예측을 하는 라이브러리 (NumPy·pandas 같은 계산·표 라이브러리는 모델로 보지 않음)
MODEL_LIBS = ("sklearn", "xgboost", "lightgbm", "catboost", "keras", "tensorflow")
BUSY_CALLEES = 8  # 서로 다른 내 함수를 이만큼 넘게 부르면 '여러 일을 조율하는 함수'로 본다


def _module_index(sk):
    mods = sorted((m.get("id") for m in sk.get("modules") or [] if m.get("id")), key=len, reverse=True)
    fmod = {f["id"]: f.get("module") for f in sk.get("functions") or [] if f.get("id")}

    def mod_of(fid):
        if not fid or ":" in fid:  # 'torch:manual_seed' 같은 라이브러리 함수
            return None
        if fid in fmod:
            return fmod[fid]
        for m in mods:
            if fid == m or fid.startswith(m + "."):
                return m
        return None
    return mod_of


def _cycles(dep):
    """모듈 의존 그래프에서 서로 부르는 묶음(강한 연결 요소, 2개 이상)을 찾는다."""
    graph = {}
    for a, b in dep:
        graph.setdefault(a, []).append(b)
        graph.setdefault(b, [])
    index, low, stack, on, out = {}, {}, [], set(), []
    counter = [0]

    def visit(v):
        index[v] = low[v] = counter[0]
        counter[0] += 1
        stack.append(v)
        on.add(v)
        for w in graph[v]:
            if w not in index:
                visit(w)
                low[v] = min(low[v], low[w])
            elif w in on:
                low[v] = min(low[v], index[w])
        if low[v] == index[v]:
            comp = []
            while True:
                w = stack.pop()
                on.discard(w)
                comp.append(w)
                if w == v:
                    break
            if len(comp) > 1:
                out.append(sorted(comp))

    for v in sorted(graph):
        if v not in index:
            visit(v)
    return sorted(out)


def structure_check(data):
    """구조 문제 '후보'를 찾는다. 실행 기록이면 실제로 일어난 호출, 뼈대(scan)면 코드에 적힌 호출을 쓴다."""
    meta = data.get("meta", {})
    sk = data.get("skeleton", {})
    events = data.get("events") or []
    mod_of = _module_index(sk)
    funcs = {f["id"]: f for f in sk.get("functions") or [] if f.get("id")}
    edges = {}  # (부른 함수, 불린 함수) → 횟수
    sql = []  # (함수, op, [표])
    numeric = set()  # 모델(층·학습·예측)을 직접 돌리는 함수
    run = bool(meta.get("kind", "run") == "run" and events)
    if run:
        # 안에서 층을 부르는 함수(모델의 forward) → 이 함수를 부르는 쪽이 '모델을 돌리는' 함수
        forwards = {e.get("fn") for e in events if e.get("k") == "layer" and e.get("fn")}
        forwards |= {e.get("by") for e in events if e.get("k") == "call" and e.get("params") and e.get("by")}
        for e in events:
            k = e.get("k")
            if k == "call":
                by = e.get("by")
                if not by:
                    continue
                if e.get("lib"):
                    if str(e["lib"]).split(".")[0] in MODEL_LIBS:
                        numeric.add(by)
                    continue
                if e.get("params") or e.get("fn") in forwards:  # 직접 만든 NumPy 층이나 모델 forward 를 부름
                    numeric.add(by)
                if mod_of(e.get("fn")):
                    key = (by, e["fn"])
                    edges[key] = edges.get(key, 0) + 1
            elif k == "layer" and e.get("fn"):
                numeric.add(e["fn"])
            elif k == "sql" and e.get("fn"):
                sql.append((e["fn"], e.get("op"), [e["table"]] if e.get("table") else list(e.get("reads") or [])))
    else:
        for fid, f in funcs.items():
            for c in f.get("calls") or []:
                if mod_of(c):
                    edges[(fid, c)] = edges.get((fid, c), 0) + 1
            for s in f.get("sql") or []:
                if isinstance(s, dict):
                    sql.append((fid, s.get("op"), [s["table"]] if s.get("table") else list(s.get("reads") or [])))
    # 모듈 의존과 순환
    dep = {}
    for (a, b), n in edges.items():
        ma, mb = mod_of(a), mod_of(b)
        if ma and mb and ma != mb:
            dep[(ma, mb)] = dep.get((ma, mb), 0) + n
    # DB: 어느 모듈이 SQL 을 직접 실행하나
    per_mod, tables = {}, {}
    for fid, op, tbs in sql:
        m = mod_of(fid) or fid
        per_mod[m] = per_mod.get(m, 0) + 1
        for t in tbs or ["?"]:
            tables.setdefault(t, {}).setdefault(op, set()).add(m)
    owner = max(sorted(per_mod), key=lambda m: per_mod[m]) if per_mod else None
    bypass = {}
    if len(per_mod) > 1:
        for fid, op, tbs in sql:
            if (mod_of(fid) or fid) != owner:
                bypass.setdefault(fid, set()).update((op, t) for t in tbs or ["?"])
    spread = {t: {op: sorted(ms) for op, ms in ops.items()} for t, ops in tables.items() if len(set().union(*ops.values())) > 1}
    # 일이 몰린 함수 / 여러 모듈이 쓰는 함수
    callees, callers = {}, {}
    for a, b in edges:
        if a != b:
            callees.setdefault(a, set()).add(b)
            callers.setdefault(b, set()).add(a)
    sql_fns = {fid for fid, _, _ in sql}
    busy = []
    for fid in sorted(set(callees) | sql_fns | numeric):
        if not mod_of(fid):
            continue
        roles = []
        if fid in sql_fns:
            roles.append("DB")
        if fid in numeric:
            roles.append("모델")
        n = len(callees.get(fid, ()))
        if n >= BUSY_CALLEES:
            roles.append("함수 %d개 조율" % n)
        if len(roles) >= 2:
            busy.append((fid, roles, n))
    busy.sort(key=lambda x: (-len(x[1]), -x[2], x[0]))
    shared = []
    for fid, cs in callers.items():
        ms = sorted({mod_of(c) for c in cs} - {None, mod_of(fid)})  # 자기 모듈 밖에서 부르는 곳
        if len(ms) >= 2:
            shared.append((fid, ms, len(cs)))
    shared.sort(key=lambda x: (-len(x[1]), -x[2], x[0]))
    # 크기
    body = [f for f in funcs.values() if f.get("kind") != "module"]
    longest = max(((f["id"], (f.get("end") or f.get("line") or 0) - (f.get("line") or 0) + 1) for f in body), key=lambda x: (x[1], x[0]), default=None)
    unused = None
    if run:
        ran = set(meta.get("call_counts") or {}) | {e.get("fn") for e in events if e.get("k") == "call"}
        unused = sum(1 for f in body if f["id"] not in ran)
    return {
        "source": "run" if run else "static", "deps": sorted(dep.items(), key=lambda x: (-x[1], x[0])), "cycles": _cycles(dep),
        "db_mods": per_mod, "db_owner": owner, "db_bypass": {f: sorted(v, key=str) for f, v in sorted(bypass.items())},
        "db_spread": spread, "busy": busy, "shared": shared, "unused": unused, "funcs": len(body),
        "lines": sum(m.get("lines") or 0 for m in sk.get("modules") or []), "longest": longest,
    }


def _fn_name(fid):
    if fid.endswith(".<module>"):
        return fid[:-len(".<module>")] + " 파일 최상위 코드"
    return _fn_label(fid)


def _where(funcs, fid):
    f = funcs.get(fid)
    return "  @%s:%s" % (f["file"], f["line"]) if f and f.get("file") else ""


def structure_lines(st, sk):
    funcs = {f["id"]: f for f in sk.get("functions") or [] if f.get("id")}
    op = lambda o: SQL_OP_LABEL.get(o, o or "?")  # noqa: E731
    out = ["## 구조 점검 (%s 기준 · '주의'는 고칠 후보일 뿐, 판단은 직접)" % ("실제로 실행된 호출" if st["source"] == "run" else "코드에 적힌 호출")]
    deps = st["deps"]
    if deps:
        out.append("모듈 의존 (부르는 쪽 → 불리는 쪽): " + " · ".join("%s → %s %d번" % (a, b, n) for (a, b), n in deps[:8])
                   + (" …외 %d개" % (len(deps) - 8) if len(deps) > 8 else ""))
    else:
        out.append("모듈 의존: 없음 (모듈 하나 안에서만 부름)")
    if st["cycles"]:
        out.append("주의 · 순환 의존 (서로 부르는 모듈): " + " / ".join(" ↔ ".join(c) for c in st["cycles"]) + "  ← 한쪽을 고치면 다른 쪽도 깨지기 쉬움")
    else:
        out.append("순환 의존: 없음")
    mods = st["db_mods"]
    if len(mods) == 1:
        out.append("DB: %s 한 곳에서만 SQL 을 실행함" % next(iter(mods)))
    elif mods:
        owner = st["db_owner"]
        out.append("주의 · DB 를 여러 모듈이 직접 다룸: 주로 %s (SQL %d/%d), 그 밖에 직접 실행하는 곳: %s" % (
            owner, mods[owner], sum(mods.values()),
            "; ".join("%s(%s)%s" % (_fn_name(f), ", ".join("%s %s" % (op(o), t) for o, t in v[:4]), _where(funcs, f))
                      for f, v in list(st["db_bypass"].items())[:5])))
        if st["db_spread"]:
            out.append("  여러 모듈이 같이 쓰는 표: " + "; ".join(
                "%s(%s)" % (t, ", ".join("%s %s" % ("·".join(ms), op(o)) for o, ms in sorted(v.items())))
                for t, v in sorted(st["db_spread"].items())[:5]))
    if st["busy"]:
        out.append("주의 · 일이 몰린 함수 (나눌 후보): " + "; ".join(
            "%s — %s%s" % (_fn_name(f), " + ".join(r), _where(funcs, f)) for f, r, _n in st["busy"][:5]))
    if st["shared"]:
        out.append("다른 모듈 여러 곳이 쓰는 함수 (고치면 영향이 큼): " + "; ".join(
            "%s ← %s" % (_fn_label(f), ", ".join(ms)) for f, ms, _n in st["shared"][:5]))
    if st["longest"]:
        out.append("크기: 파일 %d줄 · 함수 %d개 · 가장 긴 함수 %s %d줄" % (st["lines"], st["funcs"], _fn_label(st["longest"][0]), st["longest"][1]))
    if st["unused"]:
        out.append("안 지나간 함수 %d개 (아래 '이번 실행에서 안 지나간 코드')" % st["unused"])
    return out


# ---------------------------------------------------------------- 전후 비교 (구조를 바꾼 뒤 동작이 같은지)
_NUM_RE = re.compile(r"[-+]?\d[\d,]*(?:\.\d+)?(?:[eE][-+]?\d+)?")


def _num_free(s):
    return _NUM_RE.sub("#", s)


def _returns(data):
    """(함수, 인자 글) → [반환값 글...]  (내 코드 함수만, 기록된 호출만)"""
    calls, out = {}, {}
    for e in data.get("events") or []:
        k = e.get("k")
        if k == "call":
            fn = e.get("fn") or ""
            if not e.get("lib") and not fn.endswith("<module>"):
                calls[e.get("i")] = e
        elif k == "return":
            c = calls.pop(e.get("call"), None)
            if c is None:
                continue
            args = ", ".join("%s=%s" % (n, fmt_val(v, 80)) for n, v in sorted((c.get("args") or {}).items()))
            val = "✗ 예외로 빠져나감" if e.get("raised") else fmt_val(e.get("value"), 160)
            out.setdefault((c["fn"], args), []).append((val, e.get("i", 0)))
    return out


def _out_lines(meta):
    o = meta.get("stdout")
    if not isinstance(o, dict):
        return None
    lines = list(o.get("head") or [])
    if o.get("skipped"):
        lines.append("… (가운데 %d줄은 저장 안 됨)" % o["skipped"])
    return lines + list(o.get("tail") or []), o


def _db_writes(data):
    c = collections.Counter()
    for e in data.get("events") or []:
        if e.get("k") == "sql" and e.get("op") in ("write", "schema"):
            c[(e.get("db"), " ".join(str(e.get("sql")).split()))] += 1
    return c


def _rows(data):
    r = {}
    for d in data.get("dbs") or []:
        for t in d.get("tables") or []:
            r[(d.get("file"), t.get("name"))] = (t.get("rows_before"), t.get("rows_after", t.get("rows")))
    return r


def diff_traces(a, b, name_a="전", name_b="후"):
    """두 기록(dict)을 비교한 글과 결과 코드(0 같음, 3 숫자만 다름, 1 다름)를 돌려준다."""
    ma, mb = a.get("meta", {}), b.get("meta", {})
    out = ["# 글래스박스 전후 비교 · 프로젝트 %s" % (mb.get("project") or ma.get("project") or "?")]
    for label, d, path in (("전", a, name_a), ("후", b, name_b)):
        m = d.get("meta", {})
        out.append("%s: %s · %s · 종료 코드 %s · 이벤트 %s개 · %s" % (
            label, path, m.get("command"), m.get("exit_code"), m.get("events", len(d.get("events") or [])), m.get("recorded_at", "")))
    notes, diffs, numeric, compared = [], [], [], []

    def add(title, lines, only_numbers=False):
        (numeric if only_numbers else diffs).append((title, lines))

    if ma.get("kind") != "run" or mb.get("kind") != "run":
        out.append("판정: 비교할 수 없어요 — 둘 다 실행 기록(run)이어야 해요 (scan 기록은 실행이 없음)")
        return "\n".join(out), 2
    if ma.get("command") != mb.get("command"):
        notes.append("두 기록의 명령이 달라요 — 같은 입력으로 실행해야 정확히 비교돼요")
    if ma.get("truncated") or mb.get("truncated"):
        notes.append("이벤트 한도에서 잘린 기록이 있어요 — 기록된 부분만 비교했어요")
    if bool(ma.get("full")) != bool(mb.get("full")):
        notes.append("한쪽만 --full 기록이라 값 표기가 달라 반환값이 달라 보일 수 있어요")
    # 1) 종료 코드·오류
    compared.append("종료 코드·오류")
    if ma.get("exit_code") != mb.get("exit_code"):
        add("종료 코드", ["%s → %s" % (ma.get("exit_code"), mb.get("exit_code"))])
    ea, eb = (str(m.get("error") or "").strip().splitlines() for m in (ma, mb))
    ea, eb = (ea[-1] if ea else "없음"), (eb[-1] if eb else "없음")
    if ea != eb:
        add("오류", ["%s → %s" % (ea, eb)], _num_free(ea) == _num_free(eb))
    # 2) 프로그램 출력
    oa, ob = _out_lines(ma), _out_lines(mb)
    if oa and ob:
        la, lb = oa[0], ob[0]
        compared.append("출력 %d줄" % ob[1].get("lines", len(lb)))
        if oa[1].get("hash") != ob[1].get("hash") or la != lb:
            rows, only_num = [], True
            sm = difflib.SequenceMatcher(None, la, lb, autojunk=False)
            for tag, i1, i2, j1, j2 in sm.get_opcodes():
                if tag == "equal":
                    continue
                xs, ys = la[i1:i2], lb[j1:j2]
                if len(xs) != len(ys) or any(_num_free(x) != _num_free(y) for x, y in zip(xs, ys)):
                    only_num = False
                for k in range(max(len(xs), len(ys))):
                    x = xs[k] if k < len(xs) else None
                    y = ys[k] if k < len(ys) else None
                    rows.append("%d줄: %s → %s" % ((i1 if x is None else i1 + k) + 1, repr(x) if x is not None else "(없음)", repr(y) if y is not None else "(없음)"))
            if not rows:  # 저장 안 된 가운데 부분만 다름
                rows = ["저장된 앞뒤 줄은 같고, 저장 안 된 가운데 부분이 달라요 (전체 %s줄 → %s줄)" % (oa[1].get("lines"), ob[1].get("lines"))]
                only_num = False
            add("출력", rows[:8] + (["…외 %d줄" % (len(rows) - 8)] if len(rows) > 8 else []), only_num)
    else:
        notes.append("출력 사본이 없는 기록이 있어요 (0.5.0 이전 버전이거나 --no-stdout) — 출력은 비교하지 않았어요")
    # 3) DB 쓰기와 행 수
    wa, wb = _db_writes(a), _db_writes(b)
    compared.append("DB 쓰기 %d개" % sum(wb.values()))
    if wa != wb:
        gone, new = list((wa - wb).elements()), list((wb - wa).elements())
        rows = ["전에만: %s: %s" % (db, s[:160]) for db, s in gone[:5]] + ["후에만: %s: %s" % (db, s[:160]) for db, s in new[:5]]
        more = len(gone) + len(new) - len(rows)
        only_num = len(gone) == len(new) and sorted(_num_free(s) for _, s in gone) == sorted(_num_free(s) for _, s in new)
        add("DB 쓰기 쿼리", rows + (["…외 %d개" % more] if more > 0 else []), only_num)
    ra, rb = _rows(a), _rows(b)
    start_diff, rows = [], []
    for key in sorted(set(ra) | set(rb), key=str):
        (b0, a0), (b1, a1) = ra.get(key, (None, None)), rb.get(key, (None, None))
        if key in ra and key in rb and b0 != b1:
            start_diff.append("%s %s행 vs %s행" % (key[1], b0, b1))
        d0 = None if a0 is None else a0 - (b0 or 0)
        d1 = None if a1 is None else a1 - (b1 or 0)
        if d0 != d1:
            rows.append("%s 표: 실행 중 행 수 변화 %s → %s" % (key[1], "없음" if d0 is None else "%+d" % d0, "없음" if d1 is None else "%+d" % d1))
    if start_diff:
        notes.append("실행 전 DB 상태가 달라요 (%s) — 행 수는 '늘어난 양'으로 비교했어요" % ", ".join(start_diff[:4]))
    if rows:
        add("DB 행 수", rows[:6])
    # 4) 함수 반환값: 같은 함수가 같은 인자를 받았을 때
    ta, tb = _returns(a), _returns(b)
    common = [k for k in ta if k in tb]
    compared.append("함수 반환값 %d가지" % len(common))
    found, only_num = [], True
    for key in common:
        for (va, _ia), (vb, ib) in zip(ta[key], tb[key]):
            if va != vb:
                if _num_free(va) != _num_free(vb):
                    only_num = False
                found.append((ib, "%s(%s): %s → %s" % (_fn_label(key[0]), key[1][:80], va, vb), key[0]))
                break
    if found:
        found.sort()  # 실행 순서대로: 가장 먼저 달라진 함수가 원인일 가능성이 높다
        rows = [r for _i, r, _f in found]
        rows = rows[:8] + (["…외 %d개" % (len(rows) - 8)] if len(rows) > 8 else [])
        rows.append("→ 실행 순서상 처음 달라진 곳: %s (같은 입력에 다른 값을 돌려준 첫 함수라, 이 함수 안을 먼저 보세요)" % _fn_label(found[0][2]))
        add("함수 반환값 (같은 인자일 때)", rows, only_num)
    # 5) 바뀐 파일
    fa = {(c.get("file"), c.get("change")) for c in ma.get("file_changes") or []}
    fb = {(c.get("file"), c.get("change")) for c in mb.get("file_changes") or []}
    compared.append("바뀐 파일")
    if fa != fb:
        add("실행 중 바뀐 파일", ["전에만: %s (%s)" % x for x in sorted(fa - fb)][:5] + ["후에만: %s (%s)" % x for x in sorted(fb - fa)][:5])
    # 6) 모델 층
    ga = [" → ".join(items) for _t, items in layer_groups(a.get("events") or [], ma)]
    gb = [" → ".join(items) for _t, items in layer_groups(b.get("events") or [], mb)]
    if ga or gb:
        compared.append("모델 실행 %d번" % len(gb))
        if ga != gb:
            first = next((k for k in range(min(len(ga), len(gb))) if ga[k] != gb[k]), None)
            rows = ["모델 실행 %d번 → %d번" % (len(ga), len(gb))] if len(ga) != len(gb) else []
            if first is not None:
                rows.append("%d번째 실행부터 다름: %s → %s" % (first + 1, ga[first][:200], gb[first][:200]))
            add("모델 층", rows)

    # 판정
    if diffs:
        out.append("판정: ✗ 동작이 달라요 — %d곳 (아래 '동작 차이')" % len(diffs))
        code = 1
    elif numeric:
        out.append("판정: △ 숫자만 달라요 — 시간·난수처럼 실행마다 바뀌는 값이 아니라면 계산 결과가 바뀐 거예요 (아래 확인)")
        notes.append("실행마다 바뀌는 값인지 모르겠으면, 같은 코드로 두 번 기록해 diff 해 보세요. 그때도 다르면 매번 바뀌는 값이에요")
        code = 3
    else:
        out.append("판정: ✓ 동작이 같아요")
        code = 0
    out.append("비교한 것: " + " · ".join(compared))
    for n in notes:
        out.append("주의: " + n)
    for title, items in (("## 동작 차이", diffs), ("## 숫자만 다른 곳 (실행마다 바뀌는 값인지 확인)", numeric)):
        if items:
            out.append("")
            out.append(title)
            for t, lines in items:
                out.append("- %s" % t)
                out.extend("    " + ln for ln in lines)
    # 구조 변화
    out.append("")
    out.append("## 구조 변화")
    ska, skb = a.get("skeleton", {}), b.get("skeleton", {})
    fa_ = {f["id"]: f for f in ska.get("functions") or [] if f.get("kind") != "module"}
    fb_ = {f["id"]: f for f in skb.get("functions") or [] if f.get("kind") != "module"}
    gone, new = sorted(set(fa_) - set(fb_)), sorted(set(fb_) - set(fa_))
    moved = []
    for g in list(gone):
        q = fa_[g].get("qualname")
        cand = [n for n in new if fb_[n].get("qualname") == q]
        if len(cand) == 1:
            moved.append("%s (%s → %s)" % (q, fa_[g].get("module"), fb_[cand[0]].get("module")))
            gone.remove(g)
            new.remove(cand[0])
    line = "함수: %d개 → %d개" % (len(fa_), len(fb_))
    if new:
        line += " · 새로: " + ", ".join(_fn_label(x) for x in new[:8]) + (" …" if len(new) > 8 else "")
    if gone:
        line += " · 없어짐: " + ", ".join(_fn_label(x) for x in gone[:8]) + (" …" if len(gone) > 8 else "")
    if moved:
        line += " · 옮김: " + ", ".join(moved[:6])
    out.append(line)
    sa, sb = structure_check(a), structure_check(b)
    lg = lambda s: ("%s %d줄" % (_fn_label(s["longest"][0]), s["longest"][1])) if s["longest"] else "-"  # noqa: E731
    out.append("코드: %d줄 → %d줄 · 가장 긴 함수: %s → %s" % (sa["lines"], sb["lines"], lg(sa), lg(sb)))
    da, db_ = {k for k, _ in sa["deps"]}, {k for k, _ in sb["deps"]}
    if da != db_:
        out.append("모듈 의존: " + " · ".join(
            ["새로 %s → %s" % k for k in sorted(db_ - da)][:6] + ["없어짐 %s → %s" % k for k in sorted(da - db_)][:6]))
    else:
        out.append("모듈 의존: 그대로 (%d개)" % len(db_))

    def trend(x, y):
        return "%s → %s%s" % (x, y, "" if x == y else " (줄어듦)" if y < x else " (늘어남)")
    out.append("구조 점검: 순환 의존 %s · DB 를 직접 다루는 모듈 %s · 일이 몰린 함수 %s · 안 지나간 함수 %s" % (
        trend(len(sa["cycles"]), len(sb["cycles"])), trend(len(sa["db_mods"]), len(sb["db_mods"])),
        trend(len(sa["busy"]), len(sb["busy"])), trend(sa["unused"] or 0, sb["unused"] or 0)))
    ca, cb = ma.get("call_counts") or {}, mb.get("call_counts") or {}
    both = [f for f in fa_ if f in fb_]
    stopped = [f for f in both if ca.get(f) and not cb.get(f)]
    started = [f for f in both if cb.get(f) and not ca.get(f)]
    if stopped or started:
        out.append("호출 여부가 바뀐 함수: " + " · ".join(
            ["%s (전에만 불림)" % _fn_label(f) for f in stopped[:6]] + ["%s (후에만 불림)" % _fn_label(f) for f in started[:6]]))
    ch = sorted(((abs(cb.get(f, 0) - ca.get(f, 0)), f) for f in set(ca) | set(cb) if f in fa_ and f in fb_ and ca.get(f, 0) != cb.get(f, 0)), reverse=True)
    if ch:
        out.append("호출 횟수 변화 (참고): " + " · ".join("%s %d → %d" % (_fn_label(f), ca.get(f, 0), cb.get(f, 0)) for _d, f in ch[:5]))
    out.append("실행 시간 (기록 중 측정 · 참고): %s ms → %s ms" % (ma.get("duration_ms"), mb.get("duration_ms")))
    return "\n".join(out), code


def list_traces(root):
    base = os.path.join(os.path.expanduser("~"), ".glassbox", project_info(root))
    try:
        files = [os.path.join(base, f) for f in os.listdir(base) if f.startswith("trace-") and f.endswith(".json")]
    except OSError:
        return []
    return sorted(files, key=os.path.getmtime)


def load_trace(path):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if data.get("format") != FORMAT:
        raise ValueError("글래스박스 기록 파일이 아니에요: " + path)
    return data


def cmd_diff(opts, rest):
    root = os.path.abspath(opts["root"] or os.getcwd())
    paths = list(rest[:2])
    if len(paths) < 2:
        known = [p for p in list_traces(root) if not paths or os.path.abspath(p) != os.path.abspath(paths[0])]
        need = 2 - len(paths)
        if len(known) < need:
            say("비교할 기록이 모자라요. 구조를 바꾸기 전과 후에 한 번씩 run 으로 기록한 뒤 다시 하세요.")
            return 2
        paths += known[-need:]
    for p in paths:
        if not os.path.isfile(p):
            say("기록 파일이 없어요: " + p)
            return 2
    try:
        a, b = load_trace(paths[0]), load_trace(paths[1])
    except ValueError as e:
        say(str(e))
        return 2
    text, code = diff_traces(a, b, paths[0], paths[1])
    say(text)
    return code


def latest_trace(root):
    base = os.path.join(os.path.expanduser("~"), ".glassbox", project_info(root))
    try:
        files = [os.path.join(base, f) for f in os.listdir(base) if f.startswith("trace-") and f.endswith(".json")]
    except OSError:
        return None
    return max(files, key=os.path.getmtime) if files else None


def cmd_summary(opts, rest):
    root = os.path.abspath(opts["root"] or os.getcwd())
    path = rest[0] if rest else latest_trace(root)
    if not path or not os.path.isfile(path):
        say("기록 파일이 없어요. 먼저: python glassbox.py run -- python 내스크립트.py")
        return 1
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if data.get("format") != FORMAT:
        say("글래스박스 기록 파일이 아니에요: " + path)
        return 1
    say(summarize(data, max_lines=opts.get("lines") or 250))
    say("\n(기록 파일: %s)" % path)
    return 0


def main(argv=None):
    sys.dont_write_bytecode = True  # 어떤 명령이든 프로젝트·키트 폴더에 __pycache__ 를 만들지 않음
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] in ("-h", "--help", "help"):
        say(__doc__)
        return 0
    if argv[0] in ("--version", "version"):
        say("glassbox " + VERSION)
        return 0
    cmd, rest = argv[0], argv[1:]
    opts, prog = parse_args(rest, anywhere=cmd in ("summary", "scan", "diff"))
    if cmd == "run":
        return cmd_run(opts, prog)
    if cmd == "scan":
        return cmd_scan(opts, prog)
    if cmd == "summary":
        return cmd_summary(opts, prog)
    if cmd == "diff":
        return cmd_diff(opts, prog)
    say("알 수 없는 명령: %s (run / scan / summary / diff)" % cmd)
    return 2


if __name__ == "__main__":
    sys.exit(main())
