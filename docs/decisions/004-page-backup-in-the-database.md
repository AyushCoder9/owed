# 4. Page backup lives in the database

Backup is optional and off by default. Pages are encrypted with the user's own key and kept in Postgres, not in file storage.

**Why.** Row-level security and cascading deletes already cover that table, so nobody can reach another person's pages and deleting a case leaves nothing behind. File storage would need a second access check and a second clean-up, and its free plan locks for a month when a limit is passed.

**Cost.** Space. One person gets 25 MB, and backup closes to new pages at 400 MB in all. Move it to file storage when that fills.
