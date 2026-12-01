-- STATUS: run on D1 2026-12-01 at Carter's ask: "Merge dynamic structures
-- into dynamic attractions".
-- Three coasters carried "Dynamic Structures" (two Indoor, one Mine Train);
-- Dynamic Attractions already had four. The models keep their names, so the
-- two Indoor rides join Dynamic Attractions' Indoor. worker.js
-- OPEN_MAKER_SAME now counts the two names as one company, so the open-data
-- review does not offer the old name back. One model_merged activity row says
-- it on /updates. A second run changes nothing.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'model_merged', 'Dynamic Attractions', COUNT(*), json_object('from', 'Dynamic Structures') FROM coasters WHERE manu = 'Dynamic Structures' HAVING COUNT(*) > 0;
UPDATE coasters SET manu = 'Dynamic Attractions' WHERE manu = 'Dynamic Structures';
