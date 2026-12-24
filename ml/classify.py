"""Trains two small text models and compares them with the word lists they back up.

    uv run python classify.py            compare every approach
    uv run python classify.py --write    also save the models the app uses

A model has two parts. One counts letter groups, which copes with typos, Hinglish and Hindi. The other averages
word vectors, which copes with new ways of saying a thing. Averages are linear, so each word shrinks to one number
per answer, and the app needs no vectors at all.
"""

import base64
import json
import re
import sys
import unicodedata
from itertools import pairwise
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold

ROOT = Path(__file__).parent.parent
SLOTS = 1 << 12
WORDS = 9000


def fnv(text: str) -> int:
    h = 2166136261
    for b in text.encode():
        h = ((h ^ b) * 16777619) & 0xFFFFFFFF
    return h


def split(text: str) -> list[str]:
    clean = re.sub(r"\d+", "0", unicodedata.normalize("NFC", text).lower())
    return re.findall(r"[^\s!-/:-@\[-`{-~।“”‘’…–—]+|[?%]", clean)


def groups(words: list[str]) -> set[str]:
    """Letter groups inside words, whole words and word pairs. Must match packages/core/src/model.ts."""
    out = {f"w:{w}" for w in words} | {f"p:{a} {b}" for a, b in pairwise(words)}
    for w in words:
        chars = f"<{w}>"
        out |= {chars[i : i + n] for n in (3, 4) for i in range(len(chars) - n + 1)}
    return out


def letters(texts: list[str]) -> np.ndarray:
    x = np.zeros((len(texts), SLOTS), dtype=np.float32)
    for row, text in zip(x, texts, strict=True):
        for g in groups(split(text)):
            row[fnv(g) % SLOTS] = 1
        row /= max(1e-9, np.linalg.norm(row))
    return x


def vectors() -> tuple[list[str], np.ndarray]:
    """The commonest whole words, with the same vectors the app's search uses."""
    folder = ROOT / "packages/search/model"
    vocab = (folder / "vocab.txt").read_text().split("\n")
    scale = np.fromfile(folder / "scale.f32", dtype="<f4")
    table = (
        np.fromfile(folder / "vectors.i8", dtype=np.int8).reshape(len(vocab), -1)
        * scale[:, None]
    )
    keep = [i for i, w in enumerate(vocab) if re.fullmatch(r"[a-z]{2,}", w)][:WORDS]
    return [vocab[i] for i in keep], table[keep] / np.linalg.norm(
        table[keep], axis=1
    ).mean()


VOCAB, VECTORS = vectors()
AT = {w: i for i, w in enumerate(VOCAB)}


def meaning(texts: list[str]) -> np.ndarray:
    out = np.zeros((len(texts), VECTORS.shape[1]), dtype=np.float32)
    for row, text in zip(out, texts, strict=True):
        found = [AT[w] for w in split(text) if w in AT]
        if found:
            row += VECTORS[found].sum(axis=0) / np.sqrt(len(found))
    return out


def both(texts: list[str]) -> np.ndarray:
    return np.hstack([letters(texts), meaning(texts)])


def load(path: Path) -> tuple[list[str], list[str]]:
    data = {k: v for k, v in json.loads(path.read_text()).items() if k != "note"}
    return [t for v in data.values() for t in v], [
        k for k, v in data.items() for _ in v
    ]


def fit(x: np.ndarray, y: list[str], alpha: float) -> LogisticRegression:
    return LogisticRegression(alpha=alpha, max_iter=3000, class_weight="balanced").fit(
        x, y
    )


def cross(
    x: np.ndarray, y: list[str], alpha: float
) -> tuple[float, dict[float, tuple[float, float]]]:
    """Five-fold accuracy, and at each confidence limit the share answered and the share of those right."""
    ya, sure, right = np.array(y), np.zeros(len(y)), np.zeros(len(y), dtype=bool)
    for a, b in StratifiedKFold(5, shuffle=True, random_state=7).split(x, ya):
        model = fit(x[a], list(ya[a]), alpha)
        p = model.predict_proba(x[b])
        sure[b], right[b] = p.max(1), model.classes_[p.argmax(1)] == ya[b]
    at = {
        t: ((sure >= t).mean(), right[sure >= t].mean() if (sure >= t).any() else 1.0)
        for t in np.arange(0.3, 0.9, 0.05)
    }
    return float(right.mean()), at


def best(x: np.ndarray, y: list[str]) -> float:
    return max((1.0, 0.3, 0.1, 0.03, 0.01), key=lambda a: cross(x, y, a)[0])


def pack(table: np.ndarray) -> tuple[float, str]:
    scale = float(np.abs(table).max()) / 127
    return scale, base64.b64encode(
        np.round(table / scale).astype(np.int8).tobytes()
    ).decode()


def main() -> None:
    jobs = [
        ("types", ["ml/training/messages.json"], "evals/data/messages.json", "packages/ai/src/trained/types.ts"),
        ("replies", ["ml/training/replies.json", "evals/data/replies.json"], "evals/data/replies-fresh.json", "packages/ai/src/trained/replies.ts"),
    ]  # fmt: skip
    for name, train, test, target in jobs:
        pairs = [r for p in train for r in zip(*load(ROOT / p), strict=True)]
        texts, y = [t for t, _ in pairs], [k for _, k in pairs]
        fresh, want = load(ROOT / test)
        print(f"\n{name}: {len(texts)} to learn from, {len(fresh)} fresh")
        for make in (letters, meaning, both):
            x = make(texts)
            alpha = best(x, y)
            hit = (fit(x, y, alpha).predict(make(fresh)) == np.array(want)).mean()
            print(
                f"  {make.__name__:8} five-fold {cross(x, y, alpha)[0]:.2f}  fresh {hit:.2f}"
            )
        x = both(texts)
        alpha = best(x, y)
        _, at = cross(x, y, alpha)
        # The lowest limit at which nine answers in ten were right, on replies the model had not seen.
        limit = next((t for t, (_, r) in at.items() if r >= 0.9), 0.85)
        print(
            f"  answers when {limit:.2f} sure: {at[limit][0]:.0%} of the time, right {at[limit][1]:.0%} of those"
        )
        if "--write" not in sys.argv:
            continue
        model = fit(x, y, alpha)
        by_letters, by_words = model.coef_.T[:SLOTS], VECTORS @ model.coef_.T[SLOTS:]
        (ls, lw), (ws, ww) = pack(by_letters), pack(by_words)
        body = {"labels": list(model.classes_), "limit": round(float(limit), 2), "bias": [round(float(b), 5) for b in model.intercept_],
                "letters": {"scale": ls, "weights": lw}, "words": {"scale": ws, "weights": ww}}  # fmt: skip
        out = ROOT / target
        out.write_text(
            f"// Made by ml/classify.py. Don't edit by hand.\nexport default {json.dumps(body)};\n"
        )
        print(f"  saved {out.name}, {out.stat().st_size // 1024} KB")
    if "--write" in sys.argv:
        out = ROOT / "packages/ai/src/trained/words.ts"
        out.write_text(
            f'// Made by ml/classify.py. Don\'t edit by hand.\nexport default "{" ".join(VOCAB)}";\n'
        )
        # Lets the app's tests prove that both languages compute the same thing.
        checks = []
        for _, train, test, _ in jobs:
            texts, y = [], []
            for p in train:
                a, b = load(ROOT / p)
                texts, y = texts + a, y + b
            x = both(texts)
            model, sample = fit(x, y, best(x, y)), load(ROOT / test)[0][::6]
            p = model.predict_proba(both(sample))
            checks.append(
                [
                    {
                        "text": t,
                        "label": str(model.classes_[r.argmax()]),
                        "sure": round(float(r.max()), 4),
                    }
                    for t, r in zip(sample, p, strict=True)
                ]
            )
        (ROOT / "packages/ai/test/model-checks.json").write_text(
            json.dumps(checks, ensure_ascii=False, indent=1) + "\n"
        )


if __name__ == "__main__":
    main()
