-- Carter, 2026-12-23: Tower of Terror II (Dreamworld) is an Intamin Accelerator,
-- the model its sister Superman: Escape From Krypton already has. It was the
-- only coaster stored as "Intamin Reverse Freefall", so that model goes away.
UPDATE coasters SET model = 'Intamin Accelerator'
WHERE name = 'Tower of Terror II' AND park = 'Dreamworld' AND model = 'Intamin Reverse Freefall';
