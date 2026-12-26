-- 627: "shorten E&F Miler to just E&F Miler" (Carter, 2026-12-26). 117 coasters; undoes the spelling 217, 219 and 327 chose.
-- Coasters added later from an open source take the site's own spelling by themselves (OPEN_MAKER_SAME). Models are unchanged.
UPDATE coasters SET manu = 'E&F Miler' WHERE manu = 'E&F Miler Industries';
