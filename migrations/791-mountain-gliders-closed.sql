-- 791: both Mountain Gliders at Ripley's are permanently closed (Carter, 2026-12-31, who was there in October). No closing date known.
-- Opened: 2018 on the manufacturer's page (Rollglider); fall 2017 was the target before it opened.
UPDATE coasters SET opened = '2018', openedPrec = 'year', yr = 2018, closed = '?', closedPrec = 'unknown' WHERE id IN (1824, 1825) AND name LIKE 'Mountain Glider (%' AND opened IS NULL AND closed IS NULL;
