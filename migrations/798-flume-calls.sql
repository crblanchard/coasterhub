-- The log flume table at the bottom of /how-credits-work (Carter, 2026-12-31: "Put them in a table at the bottom ... where we can select do we
-- include or not? And want to add some justification"). decision: 'yes' / 'no' / NULL = not decided. A decision is only a record: it adds
-- and removes no coaster. The 66 rows (the rides in Carter's screen recording plus Tukkijoki and Splash Chute Ride) were put in on D1, not here:
-- the recording is of another site's list, so it isn't published in this public repo or to riders; riders see an included row once it has a reason.
CREATE TABLE IF NOT EXISTS flume_calls (id INTEGER PRIMARY KEY, name TEXT NOT NULL, park TEXT NOT NULL, coaster_id INTEGER, closed INTEGER NOT NULL DEFAULT 0, decision TEXT, reason TEXT, by TEXT, at TEXT, UNIQUE (name, park));
