-- 479: Brandauer as maker on the alpine coasters already on the site, from Carter's
-- RCDB "Make = Brandauer" list (42 rides, 2026-12-14). Carter: fill in the maker on
-- ones we have, create none from the list yet. Four matched by park + name and had
-- no maker; model goes to the existing 'Brandauer Alpine' string.
-- Not changed, asked instead: Grünbergflitzer (we have it at Grünbergalm as Sunkid;
-- RCDB lists a Brandauer one at Grünbergflitzer Gmunden) and Erlebnis-Arena Ruhla's
-- Alexanderturmbahn (2009; RCDB's is Erlebnis-Rodelbahn Ruhla, 2008).
UPDATE coasters SET manu = 'Brandauer', model = 'Brandauer Alpine' WHERE manu IS NULL AND model = 'Alpine' AND ((park = 'Montgenèvre' AND name = 'Luge Monty Express') OR (park = 'La Colmiane' AND name = 'Luge D''été') OR (park = 'Heimwehfluh' AND name = 'Rodelbahn Berg bis Tal') OR (park = 'Kaisereggbahnen Schwarzsee' AND name = 'Sommer-Rodelbahn'));
