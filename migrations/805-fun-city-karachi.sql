-- Carter, 2027-01-01: "Yes" to the park's name matching the other Fun Citys; their RCDB screenshot of Mine Coaster confirms Zamperla powered, by 2000, no inversions.
-- "Funcity" alone stays searchable through the alias.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'Fun City (Karachi)', 1, json_object('from', name) FROM parks WHERE name = 'Funcity - Karachi';
UPDATE parks SET name = 'Fun City (Karachi)' WHERE name = 'Funcity - Karachi' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Fun City (Karachi)');
UPDATE coasters SET park = 'Fun City (Karachi)', inv = COALESCE(inv, 0) WHERE park = 'Funcity - Karachi';
INSERT INTO park_aliases (park, former_name, note, added) SELECT 'Fun City (Karachi)', 'Funcity - Karachi', 'search', '2027-01-01' WHERE NOT EXISTS (SELECT 1 FROM park_aliases WHERE park = 'Fun City (Karachi)' AND former_name = 'Funcity - Karachi');
