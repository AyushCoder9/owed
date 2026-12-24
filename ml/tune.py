"""Fine-tunes a small open model to label company replies, and compares it with the same model just asked nicely.

    uv run --group tune python tune.py

Needs an Apple Silicon Mac. It learns from the replies in training/ and evals/data/replies.json, and is scored on
evals/data/replies-fresh.json, which nothing was trained or tuned on.
"""

import json
import random
import subprocess
import sys
from pathlib import Path

from classify import ROOT, load

MODEL = "mlx-community/Qwen3-0.6B-4bit"
RUN = Path(__file__).parent / "runs" / "replies"
MEANING = {
    "accepted": "they agree to pay in full",
    "partial": "they offer less, or something other than money",
    "asks-info": "they ask the customer for something",
    "dodge": "they avoid answering",
    "contradicts": "they refuse",
    "invented": "they quote a policy or rule of their own",
    "unproven-payment": "they say it was already paid",
}
ASK = "Label a company's reply to a claim. Answer with one label only.\n" + "\n".join(
    f"{k}: {v}" for k, v in MEANING.items()
)


def chat(text: str, label: str | None = None) -> dict:
    turns = [
        {"role": "system", "content": ASK},
        {"role": "user", "content": text + " /no_think"},
    ]
    return {
        "messages": turns + ([{"role": "assistant", "content": label}] if label else [])
    }


def score(adapter: str | None) -> tuple[int, list[str]]:
    from mlx_lm import generate
    from mlx_lm import load as open_model

    model, tok = open_model(MODEL, adapter_path=adapter)
    right, misses = 0, []
    for text, label in zip(*load(ROOT / "evals/data/replies-fresh.json")):
        prompt = tok.apply_chat_template(
            chat(text)["messages"], add_generation_prompt=True, enable_thinking=False
        )
        said = generate(model, tok, prompt=prompt, max_tokens=12).strip().lower()
        got = next((k for k in MEANING if said.startswith(k)), "?")
        right += got == label
        if got != label:
            misses.append(f"{label} -> {got}: {text}")
    return right, misses


if __name__ == "__main__":
    rows = [
        r
        for f in ("ml/training/replies.json", "evals/data/replies.json")
        for r in zip(*load(ROOT / f))
    ]
    random.Random(7).shuffle(rows)
    RUN.mkdir(parents=True, exist_ok=True)
    cut = len(rows) // 10
    for name, part in (("valid", rows[:cut]), ("train", rows[cut:])):
        (RUN / f"{name}.jsonl").write_text(
            "\n".join(json.dumps(chat(t, y)) for t, y in part)
        )
    before, _ = score(None)
    print(f"asked only: {before} of 56", flush=True)
    subprocess.run(
        [sys.executable, "-m", "mlx_lm", "lora", "--model", MODEL, "--train", "--data", str(RUN), "--iters", "400",
         "--batch-size", "4", "--num-layers", "12", "--learning-rate", "1e-4", "--mask-prompt", "--adapter-path", str(RUN / "adapter"),
         "--steps-per-report", "100", "--steps-per-eval", "200"],
        check=True,
    )  # fmt: skip
    after, misses = score(str(RUN / "adapter"))
    print(f"fine-tuned: {after} of 56\n" + "\n".join(misses))
