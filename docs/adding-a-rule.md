# Adding a rule

1. **Get the official text.** Save the part you need in `packages/rules/sources/`, with its address and the day you copied it.
2. **Write the rule** in the right pack (`in.ts`, `eu.ts` or `us.ts`).
   - `scope` says whether this law governs the event at all. `when` says whether something is owed.
   - `inForce` holds the dates. If a rule changes, end the old version and add a new one with the same `family`.
   - `quote` must be copied exactly. A test compares it with your stored copy.
   - `slot` groups rules that pay for the same loss, so it's never counted twice.
   - The amount's steps must add up to the amount. A test checks that too.
3. **Test it** in `packages/rules/test/cases.ts`: a clear yes, a clear no, both sides of every limit, and a missing fact. Six rows at least.
4. **Add cases to OwedBench** in `evals/src/cases.ts`. Work out the answer from the text, not from the engine.
5. Run `pnpm test`, then `pnpm bench`.

If the text is unclear, leave the rule out or ask the user for the deciding fact. Never guess.
