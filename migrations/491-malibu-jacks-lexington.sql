-- 491, Carter 2026-12-14: "malibu jack's lexington opened 7/2/18". Its Twist-N-Shout
-- (6613) had no opening date.
UPDATE coasters SET yr = 2018, opened = '2018-07-02', openedPrec = 'day' WHERE name = 'Twist-N-Shout' AND park = 'Malibu Jack''s (Lexington)' AND (opened IS NULL OR opened = '');
