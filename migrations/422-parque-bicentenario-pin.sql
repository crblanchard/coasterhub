-- Parque Bicentenário is the one in Mexico City (Azcapotzalco), Carter 2026-12-11.
-- Coordinates from Wikidata Q6062023.
UPDATE parks SET lat = 19.4697, lon = -99.1969 WHERE name = 'Parque Bicentenário' AND lat IS NULL;
