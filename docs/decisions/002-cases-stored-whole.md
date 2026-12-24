# 2. A case is one encrypted record

We store a case as one encrypted record and keep only the columns needed to list and schedule it. The usual design would spread facts, drafts, messages and decisions over separate tables.

**Why.** Encrypted fields can't be searched anyway, the pure case machine needs the whole case at once, and one row makes saves atomic and deletion certain.

**Cost.** We can't report across cases in SQL. Shared results have their own table for that.
