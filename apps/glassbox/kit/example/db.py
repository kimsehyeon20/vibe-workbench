"""DB 읽기·쓰기."""
import sqlite3


def connect(path):
    return sqlite3.connect(path)


def load_tag_ranges(conn):
    rows = conn.execute("SELECT id, name, lo, hi FROM tags ORDER BY id").fetchall()
    return {r[0]: (r[2], r[3]) for r in rows}


def load_recent(conn, steps):
    """최근 steps개 시각의 측정값을 (시각, 태그, 값) 행으로 읽는다."""
    rows = conn.execute(
        """
        SELECT s.ts, s.tag_id, s.value
        FROM sensor s JOIN tags t ON t.id = s.tag_id
        WHERE s.ts >= (SELECT MAX(ts) FROM sensor) - ?
        ORDER BY s.ts, s.tag_id
        """,
        ((steps - 1) * 2,),
    ).fetchall()
    return rows


def save_prediction(conn, ts, tag_id, value, model_name):
    conn.execute(
        "INSERT INTO predictions (ts, tag_id, value, model) VALUES (?, ?, ?, ?)",
        (ts, tag_id, float(value), model_name),
    )
    conn.commit()


def save_alarm(conn, ts, tag_id, value, message):
    conn.execute(
        "INSERT INTO alarms (ts, tag_id, value, message) VALUES (?, ?, ?, ?)",
        (ts, tag_id, float(value), message),
    )
    conn.commit()
