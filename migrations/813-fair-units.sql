-- 2027-01-02, Carter on Alameda's unticked Wacky Worm and Dragon Wagon: "just group it to one you think is most likely".
-- A line-up row that named a ride its operator has now points at one of that operator's units: the only one where there is
-- one, else the first or the one on the most riders' lists. A guess at the unit, not at the ride. Undo: coaster_id = NULL.
UPDATE fair_lineups SET coaster_id = 580 WHERE operator = 'Butler Amusements' AND name = 'Dragon Wagon' AND coaster_id IS NULL;
UPDATE fair_lineups SET coaster_id = 587 WHERE operator = 'Butler Amusements' AND name = 'Wacky Worm' AND coaster_id IS NULL;
UPDATE fair_lineups SET coaster_id = 1573 WHERE operator = 'Münch Family' AND name = 'Wilde Maus' AND coaster_id IS NULL;
UPDATE fair_lineups SET coaster_id = 6253 WHERE operator = 'North American Midway Entertainment' AND name = 'Crazy Mouse' AND coaster_id IS NULL;
UPDATE fair_lineups SET coaster_id = 6196 WHERE operator = 'North American Midway Entertainment' AND name = 'Wacky Worm' AND coaster_id IS NULL;
UPDATE fair_lineups SET coaster_id = 8060 WHERE operator = 'Prime Pacific Entertainment' AND name = 'Dragon Wagon' AND coaster_id IS NULL;
UPDATE fair_lineups SET coaster_id = 8061 WHERE operator = 'Prime Pacific Entertainment' AND name = 'Puppy Express' AND coaster_id IS NULL;
UPDATE fair_lineups SET coaster_id = 8242 WHERE operator = 'Ray Cammack Shows' AND name = 'Spinning Coaster' AND coaster_id IS NULL;
UPDATE fair_lineups SET coaster_id = 6297 WHERE operator = 'Wade Shows' AND name = 'Wacky Worm' AND coaster_id IS NULL;
