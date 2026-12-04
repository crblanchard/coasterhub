-- 324: one maker name for Arrow (Carter, 2026-12-04: "Merge all arrow
-- development into arrow dynamics"). The 13 rows filed under "Arrow
-- Development" join the 120-odd under "Arrow Dynamics", so the manufacturer
-- page lists every Arrow ride once. The open-data matcher already treats the
-- two names as one company (worker.js, 2026-11-19). A maker fix on existing
-- rows gets no activity row (Carter, 2026-11-05). A second run changes nothing.
UPDATE coasters SET manu = 'Arrow Dynamics' WHERE manu = 'Arrow Development';
