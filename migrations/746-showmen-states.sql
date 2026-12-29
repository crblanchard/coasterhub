-- 746: home states for travelling shows that only said "US" (Carter, 2026-12-29, from chasingairtime's message: a bare
-- US counts as a country of its own beside United States). Each from the show's own site, or company and carrier records:
-- Arnold: Traverse City MI. Belle City: Longwood FL. Big Rock: Saginaw County MI. Cole: Covington VA. Frazier:
-- Scottsdale AZ. Maurer: Huntington Beach CA. Prime Pacific: Cleburne TX. Rainbow Valley: Almond WI. Shamrock: Milton NY.
-- TC's: Rock Hill SC. Tropical: Scottdale PA (one paper says Florida). Peachtree: Atlanta GA. Crabtree: Staples TX.
-- Moore's: Lyford TX. Heart of America: Texas (Brenham / Harlingen).
-- Left as US, home not found: Butch Van Hull, Jeepers (a chain), Track Family Fun Park.
WITH v(n, r) AS (VALUES ('Arnold Amusements','Michigan, US'), ('Belle City Amusements','Florida, US'), ('Big Rock Amusements','Michigan, US'), ('Cole Shows','Virginia, US'), ('Frazier Shows','Arizona, US'), ('Paul Maurer Shows','California, US'), ('Prime Pacific Entertainment','Texas, US'), ('Rainbow Valley Amusements','Wisconsin, US'), ('Shamrock Shows and Amusements','New York, US'), ('TC''s Amusements','South Carolina, US'), ('Tropical Amusements','Pennsylvania, US'), ('Peachtree Rides','Georgia, US'), ('Crabtree Amusements','Texas, US'), ('Moore''s Greater Shows','Texas, US'), ('Heart of America Shows','Texas, US')) UPDATE parks SET region = v.r FROM v WHERE parks.name = v.n AND parks.region = 'US';
