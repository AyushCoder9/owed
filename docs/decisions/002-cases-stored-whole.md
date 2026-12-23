# 2. A case is one encrypted record

The plan had separate tables for facts, drafts, messages and decisions. We store the case as one encrypted record and keep only the columns needed to list and schedule.

**Why.** Encrypted fields can't be searched anyway, the pure case machine needs the whole case at once, and one row makes saves atomic and deletion certain.

**Cost.** We can't report across cases in SQL. Shared results have their own table for that.
