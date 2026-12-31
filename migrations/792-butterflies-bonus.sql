-- Carter, 2026-12-31: "make butterflies bonus". The 95 Heege and Sunkid Butterflies, and Mindidorf's
-- "Butterfly", which has no manufacturer on file. They still count for everyone who has them; no ride or ranking is touched.
UPDATE coasters SET optional = 1 WHERE (model IN ('Heege Butterfly', 'Sunkid Butterfly') OR (name = 'Butterfly' AND park = 'Mindidorf')) AND optional IS NOT 1;
