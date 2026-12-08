-- Thirteen rides dated a bare "2026" (which the site counts as open from
-- June 2026) that their sources still call under construction (Carter,
-- 2026-12-08: "keep those 13 as under construction"). They become 'soon' with
-- no date, which shows as Under construction / Opening soon, like 351's.
-- Caïcos Expédition (Walygator, "under refurbishment") is not one of them.
-- The rebuilt rides (Wilde Beast, Vilda Musen, Motocoaster) stay the same ride:
-- nothing changes for them here (Carter: "keep as the same ride").
UPDATE coasters SET opened = NULL, openedPrec = 'soon', yr = NULL
WHERE opened = '2026' AND closed IS NULL AND (
  (name = 'Ashara: Goddess of Fire' AND park = 'BON Luxury Theme Park') OR
  (name = 'Delia''s Adventure' AND park = 'BON Luxury Theme Park') OR
  (name = 'Izari''s Flight' AND park = 'BON Luxury Theme Park') OR
  (name = 'Tecuani Beast' AND park = 'BON Luxury Theme Park') OR
  (name = 'Ch''ti Turbo' AND park = 'Ch''ti Parc') OR
  (name = 'Legend of the Peaks' AND park = 'Dream Island') OR
  (name = 'Heart of Moscow' AND park = 'Family Park Skazka') OR
  (name = 'Mad Ramp Peak' AND park = 'Genting SkyWorlds') OR
  (name = 'Montana Russa Parque Rodo' AND park = 'Parque Rodó') OR
  (name = 'Gozimba' AND park = 'Serengeti-Park') OR
  (name = 'Unknown' AND park = 'Sun World Hon Thom Nature Park') OR
  (name = 'Dragon' AND park = 'Tivoli Mokia Finland') OR
  (name = 'Unknown' AND park = 'Toverland'));
