-- Carter, 2026-12-24: Elevador (Beto Carrero World) is 430 feet LONG, not tall.
-- 429.8 ft (131 m) sat in the height column. Height goes back to unknown.
UPDATE coasters SET l = 429.8, h = NULL WHERE name = 'Elevador' AND park = 'Beto Carrero World' AND h = 429.8 AND l IS NULL;
-- The source the height came from would offer it again as a gap: skip that value.
INSERT INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) SELECT 'value', f.source, 'h|' || f.value, f.coaster_id, 'skip', 'it is the length', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ', 'now') FROM open_facts f JOIN coasters c ON c.id = f.coaster_id WHERE c.name = 'Elevador' AND c.park = 'Beto Carrero World' AND f.field = 'h' AND CAST(f.value AS REAL) > 400 AND NOT EXISTS (SELECT 1 FROM open_reviews o WHERE o.kind = 'value' AND o.source = f.source AND o.ref = 'h|' || f.value AND o.coaster_id = f.coaster_id);
