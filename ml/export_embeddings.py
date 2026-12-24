"""Shrinks a static embedding model into three plain files the app can read without any library.

Each word piece has one fixed vector, so turning text into a vector is a lookup and an average.
Vectors are stored as whole numbers with one scale per row, a quarter of the original size.
"""

import json
import sys
from pathlib import Path

import numpy as np
from safetensors.numpy import load_file

source, target = Path(sys.argv[1]), Path(sys.argv[2])
vectors = next(iter(load_file(source / "model.safetensors").values())).astype(
    np.float32
)
vocab = json.loads((source / "tokenizer.json").read_text())["model"]["vocab"]
words = [w for w, _ in sorted(vocab.items(), key=lambda x: x[1])]
assert len(words) == len(vectors), "vocabulary and vectors differ in length"

scale = np.abs(vectors).max(axis=1) / 127
scale[scale == 0] = 1
target.mkdir(parents=True, exist_ok=True)
(target / "vocab.txt").write_text("\n".join(words))
np.round(vectors / scale[:, None]).astype(np.int8).tofile(target / "vectors.i8")
scale.astype("<f4").tofile(target / "scale.f32")
print(f"{len(words)} pieces, {vectors.shape[1]} numbers each")
