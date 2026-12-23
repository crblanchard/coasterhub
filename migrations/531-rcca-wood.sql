-- "Make RCCA standard acronym" (Carter, 2026-12-23): Roller Coaster Corporation of America reads
-- RCCA on the site (app.js, edit.html), and its six wooden rides get the model "RCCA Wood", like
-- CCI Wood and GCI Wood. The Bandit was plain "Wood", the other five had none. No activity rows.
UPDATE coasters SET model = 'RCCA Wood' WHERE manu = 'Roller Coaster Corporation of America' AND type = 'Wood' AND (model IS NULL OR model = 'Wood');
