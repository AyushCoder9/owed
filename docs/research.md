# Research

Experiments behind Owed. The code is in [`ml/`](../ml) and [`evals/`](../evals). A method ships only if it beats the simple version.

## Reading company replies

Seven labels, from "they agree to pay" to "we cannot find this policy". Scored on 56 replies written after the checker was finished, and never used for training or tuning.

| Method | Right of 56 | Size | Used |
|---|---|---|---|
| Exact rules | 18 | none | Yes, first |
| Letter groups | 43 | 40 KB | |
| Word vectors | 40 | 90 KB | |
| Both together | 48 | 130 KB | Yes, second |
| Qwen3 0.6B, asked only | 8 | 335 MB | |
| Qwen3 0.6B, fine-tuned with LoRA | 49 | 335 MB | No. Free hosting can't serve it |

In the app the small model answers only when it's at least 50% sure. Together with the rules it gets 36 right and 4 wrong, and says it isn't sure of 16.

The exact rules look far better on the replies they were written against: 67 of 70. That gap is why the fresh set exists.

## Naming the kind of case

72 short messages in English, Hindi and Hinglish, eight kinds.

| Method | Right | Wrong | Asks the person |
|---|---|---|---|
| Word list | 7 | 2 | 63 |
| Word list, then the small model | 23 | 2 | 47 |

Asking costs one tap and a wrong guess costs trust, so the limit is set high.

## Finding the right paragraph

30 everyday questions over 19 official texts. A hit means the right clause is in the first three.

| Search | Hits |
|---|---|
| Shared words | 77% |
| Meaning, by word vectors | 83% |
| Both, merged by rank | 93% |

The questions and the list of legal synonyms have the same author, so strangers will do a little worse.

## Reading photos

30 documents as PDFs, tilted photos in poor light, and text. The first run read 174 of 183 facts. It also read €250 as €25, because a nought looked like the letter o. We now repair digits inside numbers, and drop an amount that runs into a letter instead of taking the half we can read. The same set now gives 183 of 183. It shaped the fix, so expect less on new photos.

## When to follow up

Nudge, add proof, escalate or wait? A contextual bandit learned from simulated companies. How often each kind pays is our guess, written out in [`next_step.py`](../ml/next_step.py).

| Policy | Share of the claim kept |
|---|---|
| Plain rules | 0.573 |
| Learned, after 1,000 cases | 0.654 |

It stayed ahead in all 20 simulated worlds with other pay rates. **It isn't in the app.** Beating our own simulation says the method works, not that the advice is right. That needs real outcomes.

## What gets money back

639,345 closed complaints to the US Consumer Financial Protection Bureau about cards, accounts and transfers, from January 2024 to December 2026.

- 11.7% ended with money back.
- The problem matters. Fees and interest on cards: 31.6%. Fraud and scams on transfers: 6.3%.
- The company matters more. For the same problem, a disputed card purchase, the share ran from 8% to 57% across companies with at least 1,000 complaints.
- Knowing only the company predicts payment better than knowing only the problem (0.73 against 0.66, where 0.5 is a coin toss). Learned on 2024 and 2025, scored on 2026.

This is why Owed collects results by company. The data covers US finance only. It shows what happened, not why: companies serve different customers and sort complaints differently.

## Run it

```sh
cd ml && uv sync
uv run python classify.py          # add --write to update the app's models
uv run python next_step.py
uv run python complaints_study.py  # download the data first, see complaints_load.py
uv run --group tune python tune.py # Apple Silicon only
```
