-- Not coasters sweep (Carter, 2026-12-08: "Or for more flat rides like gulliver
-- had? Or alpine slides again or log flumes"). Checked names, models and every
-- linked source's type/product field. Flumes and "Water Coaster" rows are real
-- water coasters; "Flume Ride" (E-DA) and "Mini Flume" (Heritage Park) are
-- coasters per their Coasterpedia pages. One clear non-coaster:
--   Splash City Adventures "Unknown (2)": Coasterpedia type "Junior Drop
--   Tower" (S&S). No riders. Deleted; its review row set to reject. Its
--   open_links row stays (that delete is refused here) and blocks a re-import.
DELETE FROM open_matches WHERE coaster_id = 5289;
DELETE FROM coaster_sources WHERE coaster_id = 5289;
UPDATE open_reviews SET decision = 'reject', note = coalesce(note,'') || ' — a drop tower, not a coaster; removed 2026-12-08', at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE coaster_id = 5289 AND decision = 'approve';
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 5289;
DELETE FROM coasters WHERE id = 5289 AND park = 'Splash City Adventures' AND id NOT IN (SELECT coaster_id FROM rides);
