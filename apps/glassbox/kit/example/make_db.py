"""예제 DB(plant.db)를 만든다. 한 번만 실행하면 된다.

표 4개
- tags        : 센서 태그 (이름, 단위, 정상 범위)
- sensor      : 2초 주기 측정값 (시각, 태그 번호 → tags.id, 값)
- predictions : 모델이 낸 예측값
- alarms      : 예측값이 한계를 넘었을 때 남기는 경보
"""
import math
import os
import random
import sqlite3

HERE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(HERE, "plant.db")

TAGS = [
    (1, "TI-101", "°C", 20.0, 120.0),
    (2, "PI-201", "bar", 0.0, 10.0),
    (3, "FI-301", "m3/h", 0.0, 50.0),
    (4, "LI-401", "%", 0.0, 100.0),
]
STEPS = 60  # 2초 × 60 = 2분


def make_db(path=DB_PATH):
    if os.path.exists(path):
        os.remove(path)
    conn = sqlite3.connect(path)
    conn.executescript(
        """
        CREATE TABLE tags (
            id   INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            unit TEXT,
            lo   REAL,
            hi   REAL
        );
        CREATE TABLE sensor (
            ts     REAL NOT NULL,
            tag_id INTEGER NOT NULL REFERENCES tags(id),
            value  REAL
        );
        CREATE TABLE predictions (
            ts     REAL NOT NULL,
            tag_id INTEGER NOT NULL REFERENCES tags(id),
            value  REAL,
            model  TEXT
        );
        CREATE TABLE alarms (
            ts      REAL NOT NULL,
            tag_id  INTEGER NOT NULL REFERENCES tags(id),
            value   REAL,
            message TEXT
        );
        """
    )
    conn.executemany("INSERT INTO tags VALUES (?, ?, ?, ?, ?)", TAGS)
    rnd = random.Random(42)
    rows = []
    for step in range(STEPS):
        ts = 1_700_000_000 + step * 2
        temp = 70 + 12 * math.sin(step / 9) + rnd.gauss(0, 0.8)
        pres = 5 + 1.5 * math.sin(step / 9 + 0.6) + rnd.gauss(0, 0.05)
        flow = 25 + 6 * math.cos(step / 7) + rnd.gauss(0, 0.4)
        level = 55 + 10 * math.sin(step / 13) + rnd.gauss(0, 0.5)
        for tag_id, value in zip((1, 2, 3, 4), (temp, pres, flow, level)):
            rows.append((ts, tag_id, round(value, 3)))
    conn.executemany("INSERT INTO sensor VALUES (?, ?, ?)", rows)
    conn.commit()
    conn.close()
    print(f"plant.db 생성: 태그 {len(TAGS)}개, 측정값 {len(rows)}행")


if __name__ == "__main__":
    make_db()
