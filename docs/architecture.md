# Architecture

## One case, start to finish

1. **Read.** `apps/web/lib/client/read-file.ts` turns a file into text with the position of every word. Photos go through PaddleOCR in a worker, PDFs through pdf.js.
2. **Extract.** `packages/core/src/read.ts` finds facts with patterns. Each keeps the character range it came from. A model may add more, and `groundFacts` drops any whose quote isn't in the document.
3. **Mask.** `redact` hides card, account, ID, phone and email details. The mask has the same length, so highlights stay in place.
4. **Decide.** `decide` picks the rule version in force that day, proves each condition as yes, no or unknown, and returns a proof tree, an amount and the next question.
5. **Act.** `apply` is the case machine. It takes a case and an action and returns a new case, or refuses. Nothing else can change a case.
6. **Save.** The browser sends actions, not a case. The server replays them through the same machine, then stores the result encrypted.
7. **Follow up.** Sending arms one job. QStash wakes the job endpoint on time, and a daily cron catches anything missed.

## What the database can see

| Encrypted | Plain, because the service needs it |
|---|---|
| Documents, facts, letters, messages, forwarded email, your model key | Case type, stage, dates of jobs, settings, counts of model calls |

Each user has a data key, wrapped by `OWED_MASTER_KEY`. The user's ID is bound into the encryption, so a row copied to another account won't open. User queries run as the `owed_app` role, which row-level security limits to that user's rows.

## Growing past the free plans

| First limit | Sign | Change |
|---|---|---|
| Model calls | Writing help stops before the evening | Raise `DAILY_ALL`, or move to a paid key |
| Vercel Hobby | It's for non-commercial use | Move to Pro before charging anyone |
| Neon free storage and compute | Admin page nears 1,024 MB | Paid plan, no code change |
| Reminders | More than about 900 distinct wake-ups a day | Paid QStash, no code change |

Reading runs on the visitor's device, so the heaviest work costs nothing on the server.
