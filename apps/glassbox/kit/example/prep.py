"""전처리: 행 → 표(시간 × 태그) → 0~1 정규화 → 모델 입력 묶음."""
import numpy as np


def pivot(rows):
    """(시각, 태그, 값) 행을 (시간, 태그) 표로 바꾼다."""
    times = sorted({r[0] for r in rows})
    tags = sorted({r[1] for r in rows})
    t_index = {t: i for i, t in enumerate(times)}
    g_index = {g: j for j, g in enumerate(tags)}
    table = np.zeros((len(times), len(tags)), dtype=np.float32)
    for ts, tag_id, value in rows:
        table[t_index[ts], g_index[tag_id]] = value
    return times, tags, table


def scale(table, tags, ranges):
    """태그마다 정상 범위(lo~hi)로 0~1 정규화."""
    lo = np.array([ranges[g][0] for g in tags], dtype=np.float32)
    hi = np.array([ranges[g][1] for g in tags], dtype=np.float32)
    return (table - lo) / (hi - lo)


def make_batch(scaled):
    """(시간, 태그) → (묶음 1, 시간, 태그)."""
    return scaled[np.newaxis, :, :]


def unscale(value, lo, hi):
    return lo + value * (hi - lo)
