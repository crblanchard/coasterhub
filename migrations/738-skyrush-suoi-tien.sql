-- 738: Skyrush (Suoi Tien, added in 735): no inversions, from Carter's screenshot (2026-12-28).
UPDATE coasters SET inv = 0 WHERE name = 'Skyrush' AND park = 'Suối Tiên Theme Park' AND inv IS NULL;
