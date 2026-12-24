-- Carter, 2026-12-24: "Add rides index". Every coaster page, park page and opened
-- row looked for a coaster's riders by reading all ~63,000 rides, and D1 said it
-- was overloaded several times that day. Changes no rows. Holds user_slug too, so
-- "who has ridden this" never touches the table itself.
CREATE INDEX IF NOT EXISTS idx_rides_coaster ON rides(coaster_id, user_slug);
