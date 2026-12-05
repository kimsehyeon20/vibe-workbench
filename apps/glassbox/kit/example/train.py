"""TinyNet 학습: 지난 12초(6시점 × 4태그) → 다음 온도. 결과는 weights.json 에 저장.

실행: python train.py   (make_db.py 다음에 한 번)
"""
import json
import os

import numpy as np

import db
import prep
from model import TinyNet, relu, sigmoid

HERE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(HERE, "plant.db")
WEIGHTS = os.path.join(HERE, "weights.json")
WINDOW = 6
TARGET_TAG = 1


def make_dataset(conn):
    ranges = db.load_tag_ranges(conn)
    rows = conn.execute("SELECT ts, tag_id, value FROM sensor ORDER BY ts, tag_id").fetchall()
    times, tags, table = prep.pivot(rows)
    scaled = prep.scale(table, tags, ranges)
    t_col = tags.index(TARGET_TAG)
    xs, ys = [], []
    for start in range(len(times) - WINDOW):
        xs.append(scaled[start:start + WINDOW].reshape(-1))
        ys.append([scaled[start + WINDOW, t_col]])
    return np.array(xs, dtype=np.float32), np.array(ys, dtype=np.float32)


def train(net, x, y, steps=4000, lr=0.01):
    layers = [net.fc1, net.fc2, net.out]
    m = [np.zeros_like(p) for L in layers for p in (L.W, L.b)]
    v = [np.zeros_like(p) for L in layers for p in (L.W, L.b)]
    b1, b2, eps = 0.9, 0.999, 1e-8
    n = len(x)
    for step in range(1, steps + 1):
        z1 = x @ net.fc1.W + net.fc1.b
        h1 = relu(z1)
        z2 = h1 @ net.fc2.W + net.fc2.b
        h2 = relu(z2)
        out = sigmoid(h2 @ net.out.W + net.out.b)
        err = out - y
        d3 = 2 * err / n * out * (1 - out)
        d2 = (d3 @ net.out.W.T) * (z2 > 0)
        d1 = (d2 @ net.fc2.W.T) * (z1 > 0)
        grads = [x.T @ d1, d1.sum(0), h1.T @ d2, d2.sum(0), h2.T @ d3, d3.sum(0)]
        params = [net.fc1.W, net.fc1.b, net.fc2.W, net.fc2.b, net.out.W, net.out.b]
        for i, (p, g) in enumerate(zip(params, grads)):
            m[i] = b1 * m[i] + (1 - b1) * g
            v[i] = b2 * v[i] + (1 - b2) * g * g
            p -= lr * (m[i] / (1 - b1 ** step)) / (np.sqrt(v[i] / (1 - b2 ** step)) + eps)
        if step % 1000 == 0:
            print(f"학습 {step}회: 오차(MSE) {float((err ** 2).mean()):.6f}")


def main():
    conn = db.connect(DB_PATH)
    x, y = make_dataset(conn)
    conn.close()
    net = TinyNet(seed=19)
    train(net, x, y)
    data = {name: {"W": layer.W.tolist(), "b": layer.b.tolist()}
            for name, layer in (("fc1", net.fc1), ("fc2", net.fc2), ("out", net.out))}
    with open(WEIGHTS, "w", encoding="utf-8") as f:
        json.dump(data, f)
    print(f"weights.json 저장 (학습 데이터 {len(x)}개)")


if __name__ == "__main__":
    main()
