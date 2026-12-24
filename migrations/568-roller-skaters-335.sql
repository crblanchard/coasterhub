-- 568: the 335 m Vekoma Roller Skaters join the category too (Carter, 2026-12-24: "add all roller skaters i dont see why not?").
-- Test: the 335 m variant per Coasterpedia / Wikipedia, or 1,099 ft at 42.7 ft. Four that size were already in.
-- Left out: custom layouts, the 85 m and 247 m versions, and Rioolrat (2347), which sources call both 335 m and custom.
UPDATE coasters SET model = 'Vekoma Roller Skater' WHERE manu = 'Vekoma' AND id IN (633,113,920,965,1641,2237,553,1479,2048,1872,2690,2134,2365,2464,2525,3034,5530,6529);
-- then migrations/216-categories-catch-up.sql, both statements
