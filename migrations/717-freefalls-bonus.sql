-- Carter, 2026-12-28: "Maybe make first gen intamjn freefalls a bonus too I wanna see how they look first", then, shown them, "Yeah".
-- All 21 Intamin FreeFalls become Bonus. They still count for everyone who has them; no ride or ranking is touched.
UPDATE coasters SET optional = 1 WHERE manu = 'Intamin' AND model = 'Intamin FreeFall' AND optional IS NOT 1;
