-- 616: Carter, 2026-12-25: "yes please". Disneyland's GADGETcoaster carried Tokyo's opening date
-- (1996-04-15). It opened with Mickey's Toontown on January 24, 1993 (D23). Tokyo's row (3992) is right.
-- STATUS: run on D1 2026-12-25.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_edited', c.name, NULL, json_object('id', c.id, 'fields', json_array('opened'), 'via', '616') FROM coasters c WHERE c.id = 5 AND c.park = 'Disneyland' AND c.opened = '1996-04-15';
UPDATE coasters SET yr = 1993, opened = '1993-01-24', openedPrec = 'day' WHERE id = 5 AND park = 'Disneyland' AND opened = '1996-04-15';
