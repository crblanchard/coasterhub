-- Geauga Lake: drop two former "names" that are slogans off coasterpedia, not
-- names the park went by (Carter, 2026-12-11: "remove the two long geauga
-- lake names"). Six Flags Ohio and Six Flags Worlds of Adventure stay.
DELETE FROM park_aliases WHERE park = 'Geauga Lake' AND former_name IN ('Geauga Lake - An American Classic', 'Geauga Lake - The Great Escape');
