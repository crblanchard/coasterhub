-- Carter, 2026-12-24: correct the spelling of the new name; "Gadget's Go Coaster" stays
-- the only former name, so the old misspelling gets no alias.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Chip ''n'' Dale''s GADGETcoaster', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE name='Chip & Dale''s Gadget Coaster' AND park='Disneyland';
UPDATE coasters SET name='Chip ''n'' Dale''s GADGETcoaster' WHERE name='Chip & Dale''s Gadget Coaster' AND park='Disneyland';
