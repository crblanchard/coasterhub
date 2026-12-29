-- 777: Axis Prototype opened 2019, 800 ft (Carter, 2026-12-29: "Yeah those are good"; Wikipedia and Coasterpedia).
UPDATE coasters SET yr = COALESCE(yr, 2019), opened = COALESCE(opened, '2019'), openedPrec = COALESCE(openedPrec, 'year'), l = COALESCE(l, 800) WHERE id = 8027 AND name = 'Axis Prototype';
