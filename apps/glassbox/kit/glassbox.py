#!/usr/bin/env python3
"""glassbox - 내 AI 프로그램 실행 1회를 기록해 '글래스박스' 3D 화면용 파일을 만든다.

사용법 (프로젝트 폴더에서)
  python glassbox.py run -- python predict.py [인자...]    실행을 기록
  python glassbox.py run --full -- python predict.py       입력 1건일 때: 층별 실제 숫자·가중치까지 저장
  python glassbox.py scan                                   실행 없이 뼈대(파일·함수·DB 표)만 읽기
  python glassbox.py summary [기록.json] [--lines 250]      마지막 기록을 글로 요약 (AI에게 보여 주기용)
  --no-source                                               기록에 내 코드 글을 넣지 않음 (기본: 넣음, 비밀값은 *** 로 가림)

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
import datetime as _dt
import functools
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

VERSION = "0.2.0"
FORMAT = "glassbox-trace"
SKIP_DIRS = {
    "venv", ".venv", "env", ".env", "site-packages", "dist-packages", "__pycache__",
    "node_modules", ".git", ".hg", ".svn", ".idea", ".vscode", "build", "dist", ".mypy_cache",
    ".pytest_cache", ".tox", ".ipynb_checkpoints",
}
DB_EXT = (".db", ".sqlite", ".sqlite3")
PARAM_NAMES = ("W", "w", "weight", "weights", "kernel", "b", "bias", "biases", "coef_", "intercept_")
ACTIVATIONS = {"relu", "sigmoid", "tanh", "softmax", "gelu", "leaky_relu", "elu", "selu", "softplus", "swish", "silu"}
SQL_RE = re.compile(r"^\s*(SELECT|INSERT|UPDATE|DELETE|REPLACE|WITH|CREATE|DROP|ALTER)\b", re.I)
SQL_IN_TEXT_RE = re.compile(r"\b(SELECT\b[\s\S]*\bFROM|INSERT\s+(OR\s+\w+\s+)?INTO|UPDATE\s+[\w\"`\[\]]+\s+SET|DELETE\s+FROM|CREATE\s+TABLE)\b", re.I)
IDENT = r"[\"`\[]?([A-Za-z_][\w]*)[\"`\]]?"
# 코드·문자열 속 비밀값(키·토큰·비밀번호) 가리기
SECRET_ASSIGN_RE = re.compile(r"""(?i)((?:api[_-]?key|secret|token|passw(?:or)?d|pwd|access[_-]?key|private[_-]?key|auth[_-]?key|client[_-]?secret)\w*["']?\s*[=:]\s*[rbuf]?)(["'])([^"'\n]{4,})\2""")
TOKEN_RE = re.compile(r"\b(sk-[A-Za-z0-9_\-]{16,}|sk-ant-[A-Za-z0-9_\-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[abposr]-[A-Za-z0-9\-]{10,}|AIza[0-9A-Za-z_\-]{30,}|eyJ[A-Za-z0-9_\-]{20,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,})")
SOURCE_MAX_CHARS = 600_000  # 기록에 넣을 코드 전체 글자 수 한도
SOURCE_FILE_MAX = 4000      # 이보다 긴 파일은 코드를 넣지 않음(줄 수)
CO_OPTIMIZED = 0x0001
CO_VARARGS = 0x0004
CO_VARKEYWORDS = 0x0008

HEAD = 6            # 앞부분 값 개수
FULL_MAX = 4096     # --full 일 때 값 하나에 저장할 최대 숫자 개수
FULL_BUDGET = 3_000_000  # --full 전체 숫자 개수 한도
PER_PAIR = 25       # 같은 (부른 함수, 불린 함수) 조합을 자세히 기록할 최대 횟수
PER_LAYER = 25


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
class Summarizer:
    def __init__(self, full, root=None):
        self.full = full
        self.full_used = 0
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
        out = {"type": tname, "oid": id(v)}
        # NumPy 배열 / 스칼라
        if mod == "numpy" and hasattr(v, "shape") and hasattr(v, "dtype"):
            return self._array(v, out, want_full)
        if mod.startswith("torch") and hasattr(v, "detach") and hasattr(v, "shape"):
            return self._tensor(v, out, want_full)
        if mod.startswith("pandas"):
            return self._pandas(v, out)
        if t in (list, tuple):
            return self._seq(v, out, depth, want_full)
        if t is dict:
            out["len"] = len(v)
            keys = list(v.keys())[:12]
            out["keys"] = [str(k)[:30] for k in keys]
            if depth == 0:
                out["parts"] = [self._summ(v[k], 1, want_full) for k in keys[:6]]
            return out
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
    s = re.sub(r"'(?:[^']|'')*'", "''", s)
    m = SQL_RE.match(s)
    word = m.group(1).upper() if m else (s.strip().split(None, 1)[0].upper() if s.strip() else "")
    reads = re.findall(r"\b(?:FROM|JOIN)\s+" + IDENT, s, re.I)
    target = None
    if word in ("INSERT", "REPLACE"):
        t = re.search(r"\bINTO\s+" + IDENT, s, re.I)
        target = t.group(1) if t else None
        op = "write"
    elif word == "UPDATE":
        t = re.match(r"\s*UPDATE\s+(?:OR\s+\w+\s+)?" + IDENT, s, re.I)
        target = t.group(1) if t else None
        op = "write"
    elif word == "DELETE":
        t = re.search(r"\bFROM\s+" + IDENT, s, re.I)
        target = t.group(1) if t else None
        reads = reads[1:]
        op = "write"
    elif word in ("CREATE", "DROP", "ALTER"):
        t = re.search(r"\b(?:TABLE|INDEX|VIEW)\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?" + IDENT, s, re.I)
        target = t.group(1) if t else None
        op = "schema"
    elif word in ("SELECT", "WITH"):
        op = "read"
    else:
        op = "other"
    reads = [r for r in dict.fromkeys(reads) if r.lower() not in ("select", "(")]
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
                                if isinstance(tg, ast.Attribute) and isinstance(tg.value, ast.Name) and tg.value.id == "self" and tg.attr in PARAM_NAMES:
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
    __slots__ = ("frame", "fid", "index", "mode", "lib")

    def __init__(self, frame, fid, index, mode, lib=False):
        self.frame = frame
        self.fid = fid
        self.index = index
        self.mode = mode  # rec | quiet(세기만) | pass(투명)
        self.lib = lib


class Recorder:
    def __init__(self, root, skeleton, full=False, max_events=5000, main_file=None):
        self.root = os.path.normcase(os.path.abspath(root))
        self.sk = skeleton
        self.summ = Summarizer(full, root)
        self.full = full
        self.max_events = max_events
        self.main_file = os.path.normcase(os.path.abspath(main_file)) if main_file else None
        self.self_file = os.path.normcase(os.path.abspath(__file__))
        self.events = []
        self.stack = []
        self.code_kind = {}
        self.fid_cache = {}
        self.counts = {}
        self.pair_counts = {}
        self.inst_names = {}
        self.inst_seq = {}
        self.layer_counts = {}
        self.sql_counts = {}
        self.models = {}
        self.db_paths = []
        self.conns = []
        self.notes = []
        self.truncated = False
        self.failed = None
        self.t0 = time.perf_counter()
        self.torch_handles = []
        self.torch_names = {}
        self.orig_connect = sqlite3.connect
        self.active = False
        self.thread = threading.get_ident()

    # -- 시작·종료 --------------------------------------------------
    def start(self):
        self._patch_sqlite()
        self.active = True
        sys.setprofile(self._profile)

    def stop(self):
        self.active = False
        sys.setprofile(None)
        for h in self.torch_handles:
            try:
                h.remove()
            except Exception:
                pass
        self.torch_handles = []
        self._unpatch_sqlite()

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
        return ev["i"]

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
        if not self.active:
            return
        try:
            if threading.get_ident() != self.thread:
                return
            if event == "call":
                code = frame.f_code
                k = self._kind(code)
                if k == "proj":
                    self._on_call(frame, code)
                elif k == "lib" and self.stack and self.stack[-1].frame is frame.f_back and not self.stack[-1].lib:
                    self._on_lib_call(frame, code)
                if "torch" in sys.modules and not self.torch_handles and k == "proj":
                    self._attach_torch()
            elif event == "return":
                if self.stack and self.stack[-1].frame is frame:
                    self._on_return(frame, arg)
        except Exception as e:
            self.fail(e)

    def _on_call(self, frame, code):
        name = code.co_name
        parent = self._parent()
        if name == "<module>":
            p = os.path.normcase(os.path.abspath(code.co_filename))
            if p != self.main_file:  # import 중 모듈 코드는 세기만
                self.stack.append(Entry(frame, None, None, "quiet"))
                return
        elif not (code.co_flags & CO_OPTIMIZED):  # class 본문
            self.stack.append(Entry(frame, None, None, "quiet"))
            return
        elif name in ("<genexpr>", "<listcomp>", "<dictcomp>", "<setcomp>", "<lambda>"):
            self.stack.append(Entry(frame, None, None, "pass"))
            return
        fid = self._fid(code)
        self.counts[fid] = self.counts.get(fid, 0) + 1
        if parent is not None and parent.mode == "quiet":
            self.stack.append(Entry(frame, fid, None, "quiet"))
            return
        by = parent.fid if parent else None
        key = (by, fid)
        n = self.pair_counts.get(key, 0)
        if n >= PER_PAIR:
            self.stack.append(Entry(frame, fid, None, "quiet"))
            return
        self.pair_counts[key] = n + 1
        args, self_obj = self._args(frame, code)
        ev = {"k": "call", "fn": fid, "by": by, "args": args}
        caller = frame.f_back
        if caller is not None:
            ev["at"] = [self._rel(caller.f_code.co_filename), caller.f_lineno]
        if self_obj is not None:
            ev["self"] = type(self_obj).__name__
            ev["self_oid"] = id(self_obj)
            params = self._params(self_obj)
            if params:
                ev["params"] = params
                ev["inst"] = self._inst_name(self_obj, caller)
                ev["ltype"] = type(self_obj).__name__
        idx = self.emit(ev)
        self.stack.append(Entry(frame, fid, idx, "rec" if idx is not None else "quiet"))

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
        key = (parent.fid, fid)
        n = self.pair_counts.get(key, 0)
        if n >= PER_PAIR:
            self.stack.append(Entry(frame, fid, None, "quiet", lib=True))
            return
        self.pair_counts[key] = n + 1
        self.counts[fid] = self.counts.get(fid, 0) + 1
        args, _ = self._args(frame, code)
        ev = {"k": "call", "lib": pkg, "fn": fid, "by": parent.fid, "args": args,
              "at": [self._rel(frame.f_back.f_code.co_filename), frame.f_back.f_lineno]}
        if self_obj is not None and tmod.split(".")[0] in ("sklearn", "xgboost", "lightgbm", "catboost"):
            ev["est"] = self._estimator(self_obj)
        idx = self.emit(ev)
        self.stack.append(Entry(frame, fid, idx, "rec" if idx is not None else "quiet", lib=True))

    def _on_return(self, frame, value):
        e = self.stack.pop()
        if e.mode == "rec" and e.index is not None:
            self.emit({"k": "return", "fn": e.fid, "call": e.index, "value": self.summ(value)})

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
        for nm in PARAM_NAMES:
            v = d.get(nm)
            if v is None:
                continue
            tm = type(v).__module__ or ""
            if (tm == "numpy" and hasattr(v, "shape")) or (tm.startswith("torch") and hasattr(v, "detach")):
                params[nm] = self.summ(v)
        return params or None

    def _inst_name(self, obj, caller):
        key = id(obj)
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
                if rec.active and id(module) not in rec.torch_names:
                    rec._name_torch_root(module)
            except Exception as e:
                rec.fail(e)
            return None

        def post(module, inputs, output):
            try:
                if rec.active:
                    rec._on_torch_layer(module, inputs, output)
            except Exception as e:
                rec.fail(e)
            return None

        h1 = tm.register_module_forward_pre_hook(pre)
        h2 = tm.register_module_forward_hook(post)
        self.torch_handles = [h1, h2]

    def _name_torch_root(self, root):
        base = type(root).__name__
        n = sum(1 for m in self.models.values() if m["class"] == base)
        rname = base if n == 0 else "%s#%d" % (base, n + 1)
        layers = []
        for name, m in root.named_modules():
            if id(m) in self.torch_names:
                continue
            full = rname + ("." + name if name else "")
            self.torch_names[id(m)] = full
            leaf = not any(True for _ in m.children())
            if leaf and name:
                pc = sum(int(p.numel()) for p in m.parameters(recurse=False))
                layers.append({"inst": full, "type": type(m).__name__, "params": pc})
        total = sum(int(p.numel()) for p in root.parameters())
        self.models[rname] = {"name": rname, "class": base, "kind": "torch", "layers": layers, "params": total}

    def _on_torch_layer(self, module, inputs, output):
        if any(True for _ in module.children()):
            return
        name = self.torch_names.get(id(module))
        if not name:
            return
        n = self.layer_counts.get(name, 0)
        if n >= PER_LAYER:
            return
        self.layer_counts[name] = n + 1
        e = self._proj_frame()
        x = inputs[0] if isinstance(inputs, tuple) and inputs else inputs
        ev = {"k": "layer", "inst": name, "ltype": type(module).__name__, "fn": e.fid if e else None,
              "in": self.summ(x), "out": self.summ(output)}
        params = {}
        for pn, p in module.named_parameters(recurse=False):
            params[pn] = self.summ(p)
        if params:
            ev["params"] = params
        self.emit(ev)


# ---------------------------------------------------------------- 명령
def parse_args(argv):
    opts = {"full": False, "root": None, "out": None, "max_events": 5000, "open": False}
    rest = []
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == "--":
            rest = argv[i + 1:]
            break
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
        main_file = None
        try:
            import importlib.util
            sys.path.insert(0, os.getcwd())
            spec = importlib.util.find_spec(target)
            sys.path.pop(0)
            if spec is not None and spec.origin and spec.origin.endswith(".py"):
                main_file = spec.origin
        except Exception:
            main_file = None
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
    """값 요약 하나를 짧은 글로: ndarray(1,6,4)[0.43~0.61], 'text', 3, dict{4}."""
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
    if "len" in v:
        return "%s{%d}" % (short, v["len"]) if t == "dict" else "%s[%d]" % (short, v["len"])
    return short


def _fn_label(fid):
    return fid.replace(":", ".")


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

        for e in events:
            k = e.get("k")
            if k == "call":
                d = open_depth(e.get("by"))
                depth_of[e.get("i")] = d
                tree.append(("call", e, d))
            elif k == "return":
                closed.add(e.get("call"))
            elif k in ("sql", "layer"):
                tree.append((k, e, open_depth(e.get("fn"))))
        lines = []
        for k, e, d in tree:
            pad = "  " * d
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
                if e["fn"] in err_fns and rv.get("type") in (None, "None"):
                    ret = " → ✗ 오류로 멈춤"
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
                verb = "쓰기" if e.get("op") == "write" else "읽기"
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
        for ln, n in merged:
            out.append(ln[:240] + ("  (×%d)" % n if n > 1 else ""))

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

    # 2) 모델 층 사슬
    chain = []
    for e in events:
        if e.get("k") == "call" and e.get("inst"):
            sh_in = fmt_val(next(iter((e.get("args") or {}).values()), None))
            r = None
            for x in events:
                if x.get("k") == "return" and x.get("call") == e.get("i"):
                    r = x
                    break
            failed = e.get("fn") in {fr.get("fn") for fr in meta.get("error_trace") or []} and ((r or {}).get("value") or {}).get("type") in (None, "None")
            chain.append("%s(%s) %s→%s" % (e["inst"], e.get("ltype", ""), sh_in.split("[")[0], "✗오류" if failed else fmt_val(r.get("value")).split("[")[0] if r else "?"))
        elif e.get("k") == "layer":
            chain.append("%s(%s) %s→%s" % (e.get("inst"), e.get("ltype"), fmt_val(e.get("in")).split("[")[0], fmt_val(e.get("out")).split("[")[0]))
        elif e.get("k") == "call" and e.get("fn", "").rsplit(".", 1)[-1].lower() in ACTIVATIONS and chain:
            chain.append(e["fn"].rsplit(".", 1)[-1])
    if chain:
        out.append("")
        out.append("## 모델 층 (실행 순서)")
        out.append(" → ".join(chain))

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

    # 4) 실행 안 된 코드 / 뼈대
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

    if len(out) > max_lines:
        cut = len(out) - max_lines
        out = out[:max_lines] + ["… %d줄 생략 (summary --lines N 으로 늘리기)" % cut]
    return "\n".join(out)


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
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] in ("-h", "--help", "help"):
        say(__doc__)
        return 0
    if argv[0] in ("--version", "version"):
        say("glassbox " + VERSION)
        return 0
    cmd, rest = argv[0], argv[1:]
    opts, prog = parse_args(rest)
    if cmd == "run":
        return cmd_run(opts, prog)
    if cmd == "scan":
        return cmd_scan(opts, prog)
    if cmd == "summary":
        return cmd_summary(opts, prog)
    say("알 수 없는 명령: %s (run / scan / summary)" % cmd)
    return 2


if __name__ == "__main__":
    sys.exit(main())
