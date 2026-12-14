-- 475: the SLC / Zierer Tivoli / TOGO Ultra Twister model sweep (missing-parks.md
-- to-do since 2026-11-06; Carter, 2026-12-14: "5 yes please"), done from the
-- database: every Vekoma, Zierer and TOGO row with no model was checked
-- against the model's known layout.
--   * SLCs: no Vekoma row is missing the model. The Chinese suspended loopers
--     (Hebei Zhongye, Jinma) are copies, not Vekoma, so they stay out.
--   * Zierer Tivolis: none missing either.
--   * TOGO Ultra Twisters: all nine carry the model; they get a category,
--     like the other one-model lines ('TOGO Ultra Twisters', also in 216).
-- Found on the way (same maker, same layout as rows already on the model):
--   * Zierer "Flitzer" rows with no model, and Jolly Roger Amusement Park's
--     "Racing" (Zierer's Flitzer is sold as Racing; Bakken's and Plopsaland's
--     are already on it) -> 'Zierer Flitzer'.
--   * Vekoma corkscrews: Walibi Belgium's Tornado (75 ft, 2,400 ft, 2
--     inversions, the Alton Towers Corkscrew layout), Spanish City's Corkscrew,
--     and Hellendoorn's Balagos / Tornado (1,509 ft, 2 inversions, Tusenfryd's
--     Loopen layout) -> 'Vekoma Looper'.
--   * Six Flags Over Texas's Flashback (Vekoma, 1989) is a Boomerang.
UPDATE coasters SET model = 'Zierer Flitzer' WHERE manu = 'Zierer' AND model IS NULL AND (name = 'Flitzer' OR (name = 'Racing' AND park = 'Jolly Roger Amusement Park'));
UPDATE coasters SET model = 'Vekoma Looper' WHERE manu = 'Vekoma' AND model IS NULL AND ((park = 'Walibi Belgium' AND name = 'Tornado') OR (park = 'Spanish City Amusement Park' AND name = 'Corkscrew') OR (park = 'Avonturenpark Hellendoorn' AND name IN ('Tornado', 'Balagos - Flying Flame')));
UPDATE coasters SET model = 'Vekoma Boomerang', inv = 3 WHERE manu = 'Vekoma' AND model IS NULL AND park = 'Six Flags Over Texas' AND name = 'Flashback';
INSERT INTO clone_groups (name, note, created) SELECT 'TOGO Ultra Twisters', 'TOGO Ultra Twister (2026-12-14)', date('now') WHERE NOT EXISTS (SELECT 1 FROM clone_groups WHERE name = 'TOGO Ultra Twisters');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'TOGO Ultra Twisters', (SELECT COUNT(*) FROM coasters c WHERE c.model = 'TOGO Ultra Twister' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id)), json_object('made', 1, 'via', '475') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'clone_set' AND detail LIKE '%"via":"475"%');
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'TOGO Ultra Twisters' AND c.model = 'TOGO Ultra Twister' AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
-- Then 216's two statements, for Flashback joining Vekoma Boomerangs.
