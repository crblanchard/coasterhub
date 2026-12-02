-- STATUS: NOT RUN YET. Only ArieForce One was set by hand (2026-12-02);
-- the bulk statement below waits for Carter's go-ahead.
-- 312: closing dates with no precision (44 rides, ArieForce One among them:
-- closed 2026-08-02, Carter 2026-12-02) get it from how much of the date is
-- there: YYYY-MM-DD day, YYYY-MM month, YYYY year. Idempotent.
UPDATE coasters SET closedPrec = CASE length(closed) WHEN 10 THEN 'day' WHEN 7 THEN 'month' WHEN 4 THEN 'year' END WHERE closed IS NOT NULL AND closed <> '?' AND closedPrec IS NULL AND length(closed) IN (4, 7, 10);
