-- 700: review of the 32 rider adds approved 2026-12-28 (Carter: "Splash mountain should be Tiana's. AAAAAND log flumes and diskos should be not
-- standard credits but smaller additional rides only if people want to add them. Like Dudley"). optional = 1 is Bonus (590). No rides touched.
-- Flumes: Tiana's, Rio Bravo, Catapult Falls. Disk'Os / Skater Coasters: Kobra, De Grote Golf, Edge, Thor, Pipe Scream, Surf Dog.
-- Neither, but no more a coaster than those, so Bonus too until Carter says otherwise: Pirates (Shanghai), Frozen Ever After, both Seuss Trolleys,
-- Dreamflight (Droomvlucht), Calico Mine Ride. Facts: Coasterpedia, Wikipedia, intamin.com, visitsanantonio.com.
UPDATE coasters SET optional = 1 WHERE id IN (7736,7744,7765,7738,7739,7740,7741,7742,7760,7737,7759,7743,7745,7764,7768) AND optional IS NULL;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Tiana''s Bayou Adventure', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE id = 7736 AND name = 'Splash Mountain';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Splash Mountain', 'rcdb', '2026-12-28' FROM coasters WHERE id = 7736;
UPDATE coasters SET name = 'Tiana''s Bayou Adventure', opened = '1992-10-02', openedPrec = 'day', yr = 1992 WHERE id = 7736 AND name = 'Splash Mountain';
UPDATE coasters SET manu = 'Zamperla', model = 'Zamperla Disk''O', opened = CASE id WHEN 7738 THEN '2010' WHEN 7739 THEN '2013' WHEN 7740 THEN '2009' WHEN 7741 THEN '2022' WHEN 7742 THEN '2014' WHEN 7760 THEN '2006' END, openedPrec = 'year', yr = CASE id WHEN 7738 THEN 2010 WHEN 7739 THEN 2013 WHEN 7740 THEN 2009 WHEN 7741 THEN 2022 WHEN 7742 THEN 2014 WHEN 7760 THEN 2006 END WHERE id IN (7738,7739,7740,7741,7742,7760) AND manu IS NULL;
UPDATE coasters SET manu = 'Intamin', opened = CASE id WHEN 7744 THEN '2002-07' ELSE '2024-03-02' END, openedPrec = CASE id WHEN 7744 THEN 'month' ELSE 'day' END, yr = CASE id WHEN 7744 THEN 2002 ELSE 2024 END WHERE id IN (7744,7765) AND manu IS NULL;
-- "Funland" was matched to the one in Indonesia, and Magic Mouse took Hayling Island's 1998-2003 dates. The rider was at Fun Land Towyn that same
-- day (Runaway Train, 2026-03-22), and Coasterpedia has Magic Mouse there since 2022. The coasters move park; the rides stay on them.
UPDATE coasters SET park = 'Fun Land Towyn' WHERE id IN (7756,7757) AND park = 'Funland';
UPDATE coasters SET opened = '2022', openedPrec = 'year', yr = 2022, closed = NULL, closedPrec = NULL, model = 'Reverchon Spinner' WHERE id = 7757 AND closed = '2003';
