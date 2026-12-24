-- Carter, 2026-12-24: "I'll call primeval whirl left/chester and right/hester" (a rider's
-- ask), and a rider's fix: Morey's Katapult and RC-48 are defunct. Closing years: Katapult
-- 1988 (Coasterpedia, German Wikipedia), RC-48 2004 (Coasterpedia).
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', CASE name WHEN 'Primeval Whirl (Left)' THEN 'Primeval Whirl (Left/Chester)' ELSE 'Primeval Whirl (Right/Hester)' END, NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE name IN ('Primeval Whirl (Left)','Primeval Whirl (Right)') AND park='Disney''s Animal Kingdom';
UPDATE coasters SET name = CASE name WHEN 'Primeval Whirl (Left)' THEN 'Primeval Whirl (Left/Chester)' ELSE 'Primeval Whirl (Right/Hester)' END WHERE name IN ('Primeval Whirl (Left)','Primeval Whirl (Right)') AND park='Disney''s Animal Kingdom';
UPDATE coasters SET closed = CASE name WHEN 'Katapult' THEN '1988' ELSE '2004' END, closedPrec='year' WHERE park='Morey''s Piers' AND name IN ('Katapult','RC-48') AND closed IS NULL;
