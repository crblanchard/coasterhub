-- Carter, 2026-12-24: "just pushed georgia mountain coaster please give it its stats", from
-- their RCDB screenshot. Pin from Explore Georgia's listing for the coaster.
UPDATE coasters SET manu='Wiegand', model='Wiegand Alpine', l=2116.1, inv=0, yr=2019, opened='2019-05-18', openedPrec='day' WHERE name='Georgia Mountain Coaster' AND park='Georgia Mountain Coaster' AND opened IS NULL;
UPDATE parks SET lat=34.699024, lon=-83.727634, travel=0, city='Helen' WHERE name='Georgia Mountain Coaster' AND lat IS NULL;
