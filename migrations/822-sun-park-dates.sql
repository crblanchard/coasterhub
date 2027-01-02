-- 2027-01-02, Carter's RCDB screenshot of Sun Park's lists with the dates showing. In the SBNO list "Since" is the opening
-- date (Happy Journey Cars reads 2017 there, its opening year). Jungle Mouse and Mine Coaster stopped on dates not shown.
-- Left alone: Roller Coaster closes 2020 here, "2020 - 2021" there.
UPDATE coasters SET yr = 2014, opened = '2014-10-01', openedPrec = 'day' WHERE id = 7718 AND park = 'Sun Park' AND opened IS NULL;
UPDATE coasters SET yr = 2025, opened = '2025', openedPrec = 'year' WHERE name = 'Crazy Skateboard' AND park = 'Sun Park' AND opened IS NULL;
UPDATE coasters SET opened = '1999-08-28', openedPrec = 'day' WHERE id = 6741 AND park = 'Sun Park' AND opened = '1999';
UPDATE coasters SET closed = CASE id WHEN 6747 THEN '2015' WHEN 6745 THEN '2009' ELSE '2018' END, closedPrec = 'year' WHERE id IN (6747, 6745, 6742) AND park = 'Sun Park' AND closed = '?';
