-- 2027-01-02, Carter's RCDB screenshots of Parque Los Valentinos: Gusanito is a Wacky Worm (no manufacturer given), Montaña
-- Loca a Zamperla Twister Coaster 420m, stored as 'Zamperla Spinner' like the others. Only its accent changes: no activity row.
UPDATE coasters SET model = COALESCE(model, 'Wacky Worm'), inv = COALESCE(inv, 0), yr = 2018, opened = '2018', openedPrec = 'year' WHERE id = 7712 AND park = 'Parque Los Valentinos' AND opened IS NULL;
UPDATE coasters SET name = 'Montaña Loca', manu = COALESCE(manu, 'Zamperla'), model = COALESCE(model, 'Zamperla Spinner'), l = COALESCE(l, 1377.9), inv = COALESCE(inv, 0), yr = 2018, opened = '2018', openedPrec = 'year' WHERE id = 7713 AND park = 'Parque Los Valentinos' AND opened IS NULL;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', g.name, 1, json_object('made', 0, 'via', '216') FROM clone_groups g WHERE g.name = 'Wacky Worms' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = 7712);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT 7712, id FROM clone_groups WHERE name = 'Wacky Worms';
