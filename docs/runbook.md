# Runbook

**Deploys.** Pushing to `main` deploys. The production build runs migrations first, so each one must work with the version already live. Preview builds never migrate.

**After a deploy.** GitHub runs the browser tests against the live site once CI passes. To run them yourself: `LIVE_URL=https://owed-eta.vercel.app pnpm e2e --project=desktop`. To undo a bad release, use Instant Rollback in Vercel.

**Limits.** At 70% of any free limit, the Status page says so and admins with alerts on get one a day. Admin shows the exact figures.

**Screens changed on purpose.** Run the "Update pictures" workflow, download what it made and look at it before you commit.

**Load.** `load/app.js` runs with k6 against your own machine and refuses any other address. Vercel forbids unapproved load tests.

**A source changed.** The Rules page shows "Being rechecked" and Admin lists it. Compare the page with the stored copy. If the law changed, add a new dated version. If only the page moved, update the address.

**Parked jobs.** Admin shows the error. Fix the cause, then set the row's `status` to `waiting` and `attempts` to 0.

**Keys.** Production values live in Vercel. `OWED_MASTER_KEY` can't be replaced: without it, saved cases can't be read. Keep an offline copy. Changing `BETTER_AUTH_SECRET` signs everyone out.
