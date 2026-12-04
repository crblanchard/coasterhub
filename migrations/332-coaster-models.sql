-- 332: a ride can have more than one model (Carter, 2026-12-04: "Could we give
-- a ride multiple models? Call it spinner and multi dimension both intamin
-- models", about Objectif Mars at Futuroscope).
-- coasters.model stays the ride's main model; this table holds any others.
-- The API sends them as xmodels; the ride is listed on each model's page and
-- its coaster page has a "More ..." section per model, its own first.
CREATE TABLE IF NOT EXISTS coaster_models (coaster_id INTEGER NOT NULL, model TEXT NOT NULL, PRIMARY KEY (coaster_id, model));
INSERT OR IGNORE INTO coaster_models (coaster_id, model) SELECT c.id, 'Intamin Multi Dimension Coaster' FROM coasters c WHERE c.park = 'Futuroscope' AND c.name = 'Objectif Mars';
