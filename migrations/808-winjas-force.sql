-- Carter, 2027-01-01: "Winjas force 0 inv". The blank filled in, as Winja's (Fear) already has.
UPDATE coasters SET inv = 0 WHERE name = 'Winja''s (Force)' AND park = 'Phantasialand' AND inv IS NULL;
