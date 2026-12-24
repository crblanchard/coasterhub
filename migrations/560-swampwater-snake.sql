-- A rider's fix, with Carter's RCDB screenshots (2026-12-24): Swampwater Snake opened 1/1/2003
-- as Fiesta Express and moved within Wild Adventures (that spot closed 2011). Same park, same
-- ride: one row, with the old name on it.
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Fiesta Express', 'rcdb', '2026-12-24' FROM coasters WHERE name='Swampwater Snake' AND park='Wild Adventures' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id=coasters.id AND a.former_name='Fiesta Express');
UPDATE coasters SET opened='2003-01-01', openedPrec='day', inv=0 WHERE name='Swampwater Snake' AND park='Wild Adventures' AND opened='2003';
