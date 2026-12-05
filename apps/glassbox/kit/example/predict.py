"""최근 12초(6시점 × 4태그)를 보고 다음 온도(TI-101)를 예측해 DB에 저장한다.

실행 전: python make_db.py  (plant.db 생성)
실행    : python predict.py
오류 예제: python predict.py 7  (시점 7개 → 모델 입력 크기 24와 안 맞아 오류)
"""
import os
import sys

import db
import prep
from model import load_model

HERE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(HERE, "plant.db")
TARGET_TAG = 1  # TI-101 온도
WINDOW = int(sys.argv[1]) if len(sys.argv) > 1 else 6  # 시점 6개 = 12초
ALARM_LIMIT = 95.0  # °C


def check_alarm(value, limit):
    return value > limit


def main():
    conn = db.connect(DB_PATH)
    ranges = db.load_tag_ranges(conn)
    rows = db.load_recent(conn, WINDOW)

    times, tags, table = prep.pivot(rows)
    scaled = prep.scale(table, tags, ranges)
    batch = prep.make_batch(scaled)

    net = load_model()
    out = net.forward(batch)

    lo, hi = ranges[TARGET_TAG]
    temp = prep.unscale(out, lo, hi)
    next_ts = times[-1] + 2
    db.save_prediction(conn, next_ts, TARGET_TAG, temp[0, 0], "TinyNet")

    if check_alarm(temp[0, 0], ALARM_LIMIT):
        db.save_alarm(conn, next_ts, TARGET_TAG, temp[0, 0], "온도 상한 초과 예상")

    conn.close()
    print(f"다음 온도 예측: {temp[0, 0]:.2f} °C")


if __name__ == "__main__":
    main()
