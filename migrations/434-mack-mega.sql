-- Alpina Blitz (Nigloland) and Storm (Etnaland) are MACK Megas, not Hypers
-- (Carter, 2026-12-13): model "MACK Mega", written like "MACK Hyper". Neither
-- is in a category. Matched by name + park; a second run changes nothing.

UPDATE coasters SET model = 'MACK Mega'
WHERE ((name = 'Alpina Blitz' AND park = 'Nigloland') OR (name = 'Storm' AND park = 'Etnaland'))
  AND IFNULL(model, '') <> 'MACK Mega';
