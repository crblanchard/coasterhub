-- 731: the two Playcenter Family centres, from Carter's RCDB photos (2026-12-28).
-- Fills blanks only; no rides touched. Pin: two directories agree on Grand Plaza Shopping within 70 m.
-- Bradley (bedholm) holds the Aricanduva Dragon (closed 2023) and the Santo Andre one; the rider's list
-- has only Spinning Coaster (opened 2024) at Aricanduva. Left alone until Carter says.
UPDATE coasters SET yr = 2002, opened = '2002', openedPrec = 'year' WHERE id = 7628 AND name = 'Dragon' AND opened IS NULL;
UPDATE coasters SET yr = 2024, opened = '2024', openedPrec = 'year' WHERE id = 8079 AND name = 'Spinning Coaster' AND opened IS NULL;
UPDATE coasters SET yr = 2024, opened = '2024-06-25', openedPrec = 'day' WHERE id = 8250 AND name = 'Dragon' AND opened IS NULL;
UPDATE parks SET city = 'Santo André', lat = -23.64956, lon = -46.53182 WHERE name = 'Playcenter Family (Santo André)' AND lat IS NULL;
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Playcenter Family (Aricanduva)', 'Playland Aricanduva', 'rcdb', '2026-12-28'), ('Playcenter Family (Santo André)', 'Playland Grand Plaza', 'rcdb', '2026-12-28'), ('Playcenter Family (Santo André)', 'Playland ABC Plaza', 'rcdb', '2026-12-28');
