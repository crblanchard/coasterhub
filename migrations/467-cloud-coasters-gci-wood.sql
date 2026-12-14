-- 467: Cloud Coasters category, and every GCI on 'GCI Wood'.
-- Carter, 2026-12-14: "make cloud coasters a category ... all four extreme
-- engineering coasters are cloud coasters so should be within same model and
-- category". The four: Rocky Top Glider, Télégraphe (already on the model),
-- Eagle Wingspan and Fly with Flap (model NULL). Fly with Flap had no type.
-- And "make all GCIs fall under the model 'GCI Wood'": only Wadatsumi
-- (Greenland, 2028) was missing it.
UPDATE coasters SET model = 'Extreme Engineering Cloud Coaster' WHERE manu = 'Extreme Engineering' AND model IS NULL;
UPDATE coasters SET type = 'Steel' WHERE manu = 'Extreme Engineering' AND type IS NULL;
UPDATE coasters SET model = 'GCI Wood' WHERE manu = 'Great Coasters International' AND model IS NULL;
INSERT INTO clone_groups (name, note, created) SELECT 'Cloud Coasters', 'Extreme Engineering Cloud Coaster (2026-12-14)', date('now') WHERE NOT EXISTS (SELECT 1 FROM clone_groups WHERE name = 'Cloud Coasters');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'Cloud Coasters', (SELECT COUNT(*) FROM coasters c WHERE c.model = 'Extreme Engineering Cloud Coaster' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id)), json_object('made', 1, 'via', '467') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'clone_set' AND detail LIKE '%"via":"467"%');
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'Cloud Coasters' AND c.model = 'Extreme Engineering Cloud Coaster' AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
