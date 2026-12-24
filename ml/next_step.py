"""When should someone nudge, add proof, escalate or wait? A policy that learns in simulation, against plain rules.

    uv run python next_step.py

There are no real outcomes yet, so companies are simulated. How often each kind of company pays is a guess, written
out below, and the result says how well the method works, not what any real company does.
"""

import numpy as np

STEPS = ["wait", "nudge", "proof", "escalate"]
# Chance of paying in the week after each step, by kind of company. Rows are the five practice styles.
PAYS = {
    "honest": [0.25, 0.35, 0.55, 0.40],
    "slow": [0.05, 0.22, 0.10, 0.35],
    "deflecting": [0.02, 0.05, 0.12, 0.40],
    "inventing": [0.01, 0.03, 0.08, 0.45],
    "false-payment": [0.01, 0.05, 0.30, 0.30],
}
COST = np.array(
    [0.0, 0.01, 0.03, 0.12]
)  # Effort and goodwill, as a share of the claim.
WEEKS, STYLES = 8, list(PAYS)
SEES = {
    "honest": 0,
    "slow": 1,
    "deflecting": 1,
    "inventing": 2,
    "false-payment": 3,
}  # What their reply looks like.


def features(week: int, last: int, reply: int, proof: bool) -> np.ndarray:
    x = np.zeros(4 * 2 * 3 + 4)
    x[reply * 6 + int(proof) * 3 + min(week // 2, 2)] = 1
    x[24 + last] = 1
    return x


def plain_rules(week: int, last: int, reply: int, proof: bool, *_) -> int:
    """What the app does today: one reminder, then the regulator."""
    return 0 if week == 0 else 1 if week <= 2 else 3 if week >= 4 else 0


class LinUCB:
    """Learns the value of each step from what happened after it, and tries the ones it is unsure about."""

    def __init__(self, size: int, curious: float):
        self.a = np.stack([np.eye(size) * 2 for _ in STEPS])
        self.b = np.zeros((len(STEPS), size))
        self.curious = curious

    def __call__(self, week, last, reply, proof, rng=None) -> int:
        x = features(week, last, reply, proof)
        inv = np.linalg.inv(self.a)
        mean = np.einsum("kij,kj,i->k", inv, self.b, x)
        return int(
            np.argmax(mean + self.curious * np.sqrt(np.einsum("i,kij,j->k", x, inv, x)))
        )

    def learn(self, x: np.ndarray, step: int, reward: float) -> None:
        self.a[step] += np.outer(x, x)
        self.b[step] += reward * x


def play(policy, rng: np.random.Generator, pays: dict, learn: bool = False) -> float:
    style = STYLES[rng.integers(5)]
    # One reply in five reads differently from how the company behaves.
    reply = SEES[style] if rng.random() > 0.2 else int(rng.integers(4))
    last, proof, spent, path = 0, False, 0.0, []
    for week in range(WEEKS):
        step = policy(week, last, reply, proof, rng)
        path.append((features(week, last, reply, proof), step))
        spent += COST[step]
        paid = rng.random() < pays[style][step] * (
            1.25 if proof and step == 3 else 1
        ) * (0.6 if step == last == 1 else 1)
        proof, last = proof or step == 2, step
        if paid:
            break
    worth = (1 - 0.03 * week if paid else 0) - spent
    if learn:
        for i, (x, step) in enumerate(path):
            policy.learn(x, step, worth * 0.9 ** (len(path) - 1 - i))
    return worth


def average(policy, pays: dict, n: int = 20_000, seed: int = 99) -> tuple[float, float]:
    rng = np.random.default_rng(seed)
    got = np.array([play(policy, rng, pays) for _ in range(n)])
    return got.mean(), 1.96 * got.std() / np.sqrt(n)


if __name__ == "__main__":
    learner = LinUCB(28, curious=0.4)
    rng = np.random.default_rng(7)
    print("cases seen | value kept, as a share of the claim")
    rules, spread = average(plain_rules, PAYS)
    print(f"plain rules  {rules:.3f} ± {spread:.3f}")
    seen = 0
    for target in (100, 300, 1000, 3000, 10_000):
        while seen < target:
            play(learner, rng, PAYS, learn=True)
            seen += 1
        curious, learner.curious = learner.curious, 0
        mean, spread = average(learner, PAYS, 5000)
        learner.curious = curious
        print(f"{seen:>10}   {mean:.3f} ± {spread:.3f}")
    learner.curious = 0
    # If companies don't behave as we guessed, does what it learned still help?
    worse = []
    for trial in range(20):
        r = np.random.default_rng(trial)
        other = {
            k: np.clip(np.array(v) * r.uniform(0.4, 1.6, 4), 0, 0.95)
            for k, v in PAYS.items()
        }
        worse.append(
            average(learner, other, 2000)[0] - average(plain_rules, other, 2000)[0]
        )
    print(
        f"in 20 worlds with other pay rates: better in {sum(w > 0 for w in worse)}, average gain {np.mean(worse):+.3f}"
    )
