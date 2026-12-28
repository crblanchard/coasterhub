-- 736: Ghost Train at Pleasure Beach Resort is a powered dark ride, so Bonus. Carter: "Pleasure beach add it as
-- bonus" (2026-12-28). Its three riders keep the credit.
UPDATE coasters SET optional = 1 WHERE id = 7981 AND name = 'Ghost Train' AND park = 'Pleasure Beach Resort' AND optional IS NULL;
