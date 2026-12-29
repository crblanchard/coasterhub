-- 753: Carter's four Ray Cammack coasters on 2021-07-18 were at the OC Fair (Carter, 2026-12-29: "Yes, OC Fair"): the visit gets
-- its fair and the four get 2021 in the lineup. No ride is touched.
UPDATE fair_lineups SET years = CASE coaster_id WHEN 318 THEN '2006, 2021-2022, 2026' WHEN 319 THEN '2016, 2019, 2021-2022, 2026' WHEN 320 THEN '2007-2008, 2014, 2019, 2021-2023' ELSE '2019, 2021-2023, 2026' END WHERE fair = 'OC Fair' AND operator = 'Ray Cammack Shows' AND coaster_id IN (318, 319, 320, 321) AND years NOT LIKE '%2021%';
INSERT OR IGNORE INTO visit_fairs (user_slug, d, operator, fair, at) VALUES ('crblanchard', '2021-07-18', 'Ray Cammack Shows', 'OC Fair', strftime('%Y-%m-%dT%H:%M:%fZ','now'));
