"""작은 신경망 (NumPy만 사용).

입력층 24 (시간 6 × 태그 4) → 은닉층 12 → 은닉층 8 → 출력층 1 (다음 온도, 0~1)
가중치는 train.py 로 학습해 weights.json 에 저장한 것을 읽는다.
"""
import json
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
WEIGHTS = os.path.join(HERE, "weights.json")


class Dense:
    """완전연결층: y = x @ W + b"""

    def __init__(self, n_in, n_out, rng):
        self.W = (rng.standard_normal((n_in, n_out)) * np.sqrt(2.0 / n_in)).astype(np.float32)
        self.b = np.full(n_out, 0.1, dtype=np.float32)

    def forward(self, x):
        return x @ self.W + self.b


def relu(x):
    return np.maximum(x, 0.0)


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))


class TinyNet:
    def __init__(self, seed=19):
        rng = np.random.default_rng(seed)
        self.fc1 = Dense(24, 12, rng)
        self.fc2 = Dense(12, 8, rng)
        self.out = Dense(8, 1, rng)

    def forward(self, batch):
        x = batch.reshape(len(batch), -1)  # (묶음, 시간, 태그) → (묶음, 24)
        h1 = relu(self.fc1.forward(x))
        h2 = relu(self.fc2.forward(h1))
        return sigmoid(self.out.forward(h2))

    def load(self, path):
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        for name in ("fc1", "fc2", "out"):
            layer = getattr(self, name)
            layer.W = np.array(data[name]["W"], dtype=np.float32)
            layer.b = np.array(data[name]["b"], dtype=np.float32)
        return self


def load_model():
    net = TinyNet(seed=19)
    if os.path.exists(WEIGHTS):
        net.load(WEIGHTS)
    return net
