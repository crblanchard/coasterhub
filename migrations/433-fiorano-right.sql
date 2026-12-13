-- Ferrari World: "FioranoGT (right)" (id 6622) was a bare row with no stats.
-- Carter, 2026-12-13: make it match Fiorano GT Challenge (Left). Same name
-- pattern, and the Left track's maker, model and stats (the two tracks are a
-- duelling pair). Matched by name + park; a second run changes nothing.

INSERT INTO activity (at, kind, subject, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'coaster_renamed', 'Fiorano GT Challenge (Right)',
       json_object('id', c.id, 'from', c.name, 'park', c.park)
FROM coasters c WHERE c.name = 'FioranoGT (right)' AND c.park = 'Ferrari World';

UPDATE coasters SET
  name = 'Fiorano GT Challenge (Right)',
  type = l.type, manu = l.manu, model = l.model, h = l.h, s = l.s, l = l.l,
  inv = l.inv, dur = l.dur, yr = l.yr, opened = l.opened, openedPrec = l.openedPrec
FROM (SELECT * FROM coasters WHERE name = 'Fiorano GT Challenge (Left)' AND park = 'Ferrari World') l
WHERE coasters.name = 'FioranoGT (right)' AND coasters.park = 'Ferrari World';
