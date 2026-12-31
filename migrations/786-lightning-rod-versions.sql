-- 786: Lightning Rod (Dollywood) is one page with an Old/New switch like the others in 785 (Carter, 2026-12-31: "Lightning Rod will show
-- the same way right"). Two credits, two rankings, two on Global, as now. No ride or ranking is touched.
UPDATE coasters SET ver = 611 WHERE park = 'Dollywood' AND ver IS NULL AND ((id = 611 AND name = 'Lightning Rod') OR (id = 1823 AND name = 'Lightning Rod (Wood, 2016-2020)'));
