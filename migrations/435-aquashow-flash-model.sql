-- Flash Coaster at Aquashow Family Park had no model. Carter, 2026-12-13: call
-- it "MACK Launch", the model the site already uses for MACK's launched rides,
-- even though it is a little different. A second run changes nothing.

UPDATE coasters SET model = 'MACK Launch'
WHERE name = 'Flash Coaster' AND park = 'Aquashow Family Park' AND IFNULL(model, '') <> 'MACK Launch';
