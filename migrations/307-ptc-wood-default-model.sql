-- 307: every Philadelphia Toboggan coaster with no model gets 'PTC Wood', the
-- string 46 PTC rides already use (Carter, 2026-12-02: "make all PTCs default
-- to model 'PTC Wood'"). Both of the maker's spellings. Rides that already
-- have a model (Racer, Dark Ride) keep it. Filling a model gets no /updates row.
UPDATE coasters SET model = 'PTC Wood' WHERE manu IN ('Philadelphia Toboggan Coasters', 'Philadelphia Toboggan Company') AND model IS NULL;
