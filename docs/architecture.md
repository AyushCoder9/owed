# Architecture

## One case, start to finish

1. **Read.** `apps/web/lib/client/read-file.ts` turns a file into text with the position of every word. Photos go through PaddleOCR in a worker, PDFs through pdf.js. If a photo defeats the reader, the app asks before sending the picture to a hosted model.
2. **Extract.** `packages/core/src/read.ts` finds facts with patterns. Each keeps the character range it came from. A model may add more, and `groundFacts` drops any whose quote isn't in the document.
3. **Mask.** `redact` hides card, account, ID, phone and email details. The mask has the same length, so highlights stay in place.
4. **Decide.** `decide` picks the rule version in force that day, proves each condition as yes, no or unknown, and returns a proof tree, an amount and the next question.
5. **Act.** `apply` is the case machine. It takes a case and an action and returns a new case, or refuses. Nothing else can change a case.
6. **Save.** The browser sends actions, not a case. The server replays them through the same machine, then stores the result encrypted.
7. **Follow up.** Sending arms one job. QStash wakes the job endpoint on time, and a daily cron catches anything missed.

## Where models are used

| Job | Model | What checks it |
|---|---|---|
| Kind of case | Trained here, runs in the browser | Answers only when sure, or the person picks |
| Labelling a reply | Exact rules, then the small model, then a hosted one | The quote must be in the reply |
| Filling gaps in a document | Hosted | The quote must be in the document and say that value |
| Improving a paragraph | Hosted | No new figures or quotation marks |
| The practice company's wording | Hosted, a different one | Same figures, and the script sets the stance |
| Voice notes, hard photos | Hosted | The person sees the text and confirms the facts |

No model can change what is owed.

## Searching the law

`packages/search` cuts each stored text at its own numbering and keeps the pieces in Postgres. Place and date filter first. Then two rankings are merged: shared words, weighted by how rare they are, and meaning, by word vectors in pgvector. The vectors run in our own process, so a question goes to no outside service. The index rebuilds itself when the stored texts change.

A small graph links companies, promises, rules and regulators. One recursive query answers "who does this company answer to?"

## What the database can see

| Encrypted | Plain, because the service needs it |
|---|---|
| Documents, facts, letters, messages, page backups, forwarded email, your model key | Case type, stage, dates of jobs, settings, counts of model calls |

Each user has a data key, wrapped by `OWED_MASTER_KEY`. The user's ID is bound into the encryption, so a row copied to another account won't open. User queries run as the `owed_app` role, which row-level security limits to that user's rows.

## Growing past the free plans

| First limit | Sign | Change |
|---|---|---|
| Model calls | Writing help stops before the evening | Raise `DAILY_ALL`, or move to a paid key |
| Vercel Hobby | It's for non-commercial use | Move to Pro before charging anyone |
| Neon free storage | Status shows "Close to full" | Paid plan, no code change |
| Page backup | Closes at 400 MB | Raise `BACKUP_ALL`, or move pages to file storage |
| Reminders | More than about 900 distinct wake-ups a day | Paid QStash, no code change |

Reading runs on the visitor's device, so the heaviest work costs nothing on the server. On a laptop, one server handled 55 people at once, 112 requests a second, with no failures.
