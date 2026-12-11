-- Coasters added from Carter's screenshots (418-424) showed in the Sources
-- review's "Added by riders" tab (Carter, 2026-12-11: "don't need them to go
-- into added by riders"). Their coaster_added rows get detail.via = 'sql',
-- which getRiderAdds (worker.js) now skips; future migrations write it too.
UPDATE activity SET detail = json_set(detail, '$.via', 'sql') WHERE kind = 'coaster_added' AND actor IS NULL AND at >= '2026-12-11T00:37' AND json_extract(detail, '$.id') BETWEEN 6610 AND 6621;
