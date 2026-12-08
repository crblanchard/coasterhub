-- "Unknown" kept as a former name (The Dragon at Ocean Park, merged from an
-- unnamed row; Masters of Spinjitsu at Legoland Japan, renamed from Unknown).
-- Carter, 2026-12-08: "don't want to show unknown". worker.js recordAlias now
-- skips placeholder names, so this cannot come back.
DELETE FROM coaster_aliases WHERE lower(former_name) IN ('unknown','unnamed','untitled','tba','tbd','n/a','none','?','-') OR lower(former_name) GLOB 'unknown ([0-9]*)';
