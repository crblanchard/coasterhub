-- "Log as two credits" becomes a default (Carter, 2026-12-08: "when you check
-- one it defaults as on for all for your personal count").
--
-- users.mobius2 = 1 once a rider ticks any Möbius coaster: every Möbius
-- coaster they have logged, now or later, counts as two credits.
-- double_credits.two holds a per-coaster answer after that: 1 = yes, 0 = this
-- one counts once. Unticking the last one clears the default and the rows,
-- so a mistaken tick undoes cleanly. See worker.js DOUBLE_SQL.
--
-- The three riders 380 ticked automatically (lpw, robbinbob, strawberryyam
-- on Grand National) did not tick anything themselves, so their default is
-- left off: lpw's Racer keeps counting once until lpw says otherwise.
--
-- ALTERs are not repeatable: skip one whose column already exists.

ALTER TABLE users ADD COLUMN mobius2 INTEGER;

ALTER TABLE double_credits ADD COLUMN two INTEGER NOT NULL DEFAULT 1;
