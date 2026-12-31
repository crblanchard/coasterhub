-- Carter, 2026-12-31: "shouldnt splash mountain show in other rides right now bc its bonus". Two Splash Mountains, and eight other flumes and
-- boat chutes, never got the mark the standing rule gives them. Bonus until the 14 come off (handoff). No ride or ranking is touched.
UPDATE coasters SET optional = 1 WHERE id IN (8008,7875,7958,8010,8031,4535,8030,7984,7929,3233) AND optional IS NOT 1;
