-- 2027-01-02, Carter's RCDB screenshots. Anaconda (Walygator Grand Est) is a wooden coaster; we had Steel. Caïcos Expédition
-- is under construction for 2027, and is Oakwood's Treetops moved. Legendia's Cyklon became Dream Hunters Society, moved
-- within the park for 2017. Nobody has a ride on Caïcos or Cyklon, so no counts change. None of the five names a manufacturer
-- we lacked. Left for Carter: Dream Hunters opens 2003 here and 2017 there, Scary Toys Factory 2015 here and 2017 there
-- (it was Himalaya at Legendia and Himalaia at Sommerland Syd before, neither on the site).
UPDATE coasters SET type = 'Wood', model = COALESCE(model, 'Wood') WHERE id = 879 AND name = 'Anaconda' AND park = 'Walygator Grand Est' AND type = 'Steel';
UPDATE coasters SET yr = 2027, opened = '2027', openedPrec = 'year' WHERE id = 4635 AND park = 'Walygator Grand Est' AND opened = '2026';
INSERT OR IGNORE INTO same_ride (coaster, ride) VALUES (4635, 4635), (1493, 4635), (930, 930), (6706, 930);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '829') FROM coasters h WHERE h.id IN (4635, 930) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND json_extract(a.detail, '$.ride') = h.id);
UPDATE coasters SET h = COALESCE(h, (SELECT h FROM coasters WHERE id = 4635)), s = COALESCE(s, (SELECT s FROM coasters WHERE id = 4635)), l = COALESCE(l, (SELECT l FROM coasters WHERE id = 4635)), inv = COALESCE(inv, 0) WHERE id = 1493 AND park = 'Oakwood';
UPDATE coasters SET l = COALESCE(l, 1099.1), inv = COALESCE(inv, 0) WHERE id = 6706 AND park = 'Legendia';
