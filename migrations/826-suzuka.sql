-- 2027-01-02: Suzuka Circuit's two that RCDB does not list (Carter checked), from the web instead.
-- Duel GP: opened 2018-03-03, about 90 s, built by Hoei Sangyo with Honda Mobilityland (hoei-sangyo.co.jp/rinen, Car Watch,
-- resemom). The 407 m course length is not split by side, so length stays blank.
-- Den-Den-Mushi: a slow rail ride round Hello Garden, the third of its name, 2008, about 5 minutes (suzuka park pages).
-- Whether it should count as an ordinary credit is a question for Carter.
UPDATE coasters SET manu = COALESCE(manu, 'Hoei Sangyo'), dur = COALESCE(dur, 90), inv = COALESCE(inv, 0), opened = '2018-03-03', openedPrec = 'day' WHERE id IN (7872, 7874) AND park = 'Suzuka Circuit' AND opened = '2018';
UPDATE coasters SET yr = 2008, opened = '2008', openedPrec = 'year', dur = COALESCE(dur, 300), inv = COALESCE(inv, 0) WHERE id = 7871 AND park = 'Suzuka Circuit' AND opened IS NULL;
