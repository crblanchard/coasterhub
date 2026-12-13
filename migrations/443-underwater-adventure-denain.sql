-- 443: details for three name-only rides, from Carter's screenshots (2026-12-13).
-- Underwater Adventure (Children's Carnival, Changzhou): kiddie, 0 inversions,
-- operating since "<= 2025" -> year 2025. Maker unknown.
UPDATE coasters SET model = 'Kiddie', inv = 0, yr = 2025, opened = '2025', openedPrec = 'year'
 WHERE name = 'Underwater Adventure' AND park = 'Children’s Carnival' AND opened IS NULL;
-- Denain Évasion, both SBF Visa, opened 18 July 2026, 0 inversions.
-- Speedy Dog is a kiddie Speedy Coaster (MX600): SBF's kiddie rides here are 'Kiddie'.
UPDATE coasters SET manu = 'SBF Visa', model = 'Kiddie', inv = 0, yr = 2026, opened = '2026-07-18', openedPrec = 'day'
 WHERE name = 'Speedy Dog' AND park = 'Denain Évasion' AND opened IS NULL;
-- Train de la Mine is a Race Coaster (MX611): 'SBF Visa Race Coaster'.
UPDATE coasters SET manu = 'SBF Visa', model = 'SBF Visa Race Coaster', inv = 0, yr = 2026, opened = '2026-07-18', openedPrec = 'day'
 WHERE name = 'Train de la Mine' AND park = 'Denain Évasion' AND opened IS NULL;
