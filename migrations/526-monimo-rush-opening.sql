-- 526: Monimo RUSH (Everland, was T Express) opened 2008-03-14, not 03-24.
-- 121 and 177 had the 14th; the row later read the 24th, which only Wikidata
-- says. Coasterpedia and the English, German and Korean Wikipedias say the
-- 14th. Carter, 2026-12-22: "Fix the date". Safe to run twice.
UPDATE coasters SET opened = '2008-03-14', openedPrec = 'day' WHERE name = 'Monimo RUSH' AND park = 'Everland' AND opened = '2008-03-24';
