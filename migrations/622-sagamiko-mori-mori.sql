-- 622: Sagamiko Resort is now Sagamiko Mori Mori. Carter's RCDB screenshots, 2026-12-26. Former names: Sagamiko Picnicland (to 7/2008),
-- Sagamiko Resort Pleasure Forest (7/2008-2024). Our old label "Sagamiko Resort" stays as an alias so old links work.
-- Its coaster was Hikoki Coaster Pelican-kun 2004-2017; stats from the same page. No rider has it. Same steps as the Worker's park rename.
-- STATUS: run on D1 2026-12-26.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'Sagamiko Mori Mori', (SELECT COUNT(*) FROM coasters WHERE park = p.name), json_object('from', p.name) FROM parks p WHERE p.name = 'Sagamiko Resort';
UPDATE parks SET name = 'Sagamiko Mori Mori' WHERE name = 'Sagamiko Resort' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Sagamiko Mori Mori');
UPDATE coasters SET park = 'Sagamiko Mori Mori' WHERE park = 'Sagamiko Resort';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Sagamiko Mori Mori', 'Sagamiko Resort Pleasure Forest', 'rcdb', date('now')), ('Sagamiko Mori Mori', 'Sagamiko Picnicland', 'rcdb', date('now')), ('Sagamiko Mori Mori', 'Sagamiko Resort', NULL, date('now'));
UPDATE coasters SET l = COALESCE(l, 393.7), h = COALESCE(h, 12.5), s = COALESCE(s, 14.3), inv = COALESCE(inv, 0) WHERE name = 'Totsugeki! Paddington Expedition' AND park = 'Sagamiko Mori Mori';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Hikoki Coaster Pelican-kun', 'rcdb', date('now') FROM coasters WHERE name = 'Totsugeki! Paddington Expedition' AND park = 'Sagamiko Mori Mori';
