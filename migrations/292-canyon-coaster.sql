-- STATUS: run on D1 2026-12-01 at Carter's ask ("add stats for canyon coaster
-- adventure park someone just added it. wiegand alpine coaster").
-- A rider added Canyon Coaster at Canyon Coaster Adventure Park with nothing
-- else: no maker, no stats, and the park's row has no location or region.
-- The park: 700 E Route 66, Williams, Arizona (the town's east end). The pin is
-- estimated from the address, so it is on missing-parks.md's estimated list.
-- The ride: a Wiegand alpine coaster (abc15, the operator), Wiegand's own
-- reference list gives Williams 910 m (2,986 ft); the park soft-opened
-- 2022-04-08 (12news, Apple Maps). Stats on an existing coaster get no activity
-- row (Carter, 2026-11-05). Matched by name + park; a second run changes nothing.
UPDATE parks SET lat = 35.2512, lon = -112.1795, region = 'Arizona, US' WHERE name = 'Canyon Coaster Adventure Park' AND lat IS NULL;
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', l = 2985.6, inv = 0, yr = 2022, opened = '2022-04-08', openedPrec = 'day' WHERE name = 'Canyon Coaster' AND park = 'Canyon Coaster Adventure Park' AND manu IS NULL;
