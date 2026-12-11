-- Pins for the fixed parks that had none (Carter, 2026-12-11: "look up pins for
-- all parks missing pins"). Overpass was unreachable from the sandbox that day,
-- so pins come from Wikidata / Coasterpedia / published GPS where marked
-- [exact], and from the street address otherwise [est] (those are listed in
-- missing-parks.md as estimated).
--
-- Vitinho Park is a travelling park (it moves between Bauru, Campo Grande,
-- Campinas and São José do Rio Preto), so it becomes a fair operator
-- instead of getting a pin.
-- Parque Bicentenario is left unpinned: there is one in Mexico City (a fair,
-- Espectaculares García, sets up there) and one in Querétaro (its own
-- Montaña Rusa). Waiting on Carter to say which.
-- Safe to run twice (only touches rows that still have no pin).

UPDATE parks SET travel = 1 WHERE name = 'Vitinho Park' AND lat IS NULL;

UPDATE parks SET lat = CASE name
  WHEN 'Orange Hub' THEN 24.410908                                  -- [exact] Coasterpedia, Forsan Central Mall
  WHEN 'Trans Studio Mini Balikpapan' THEN -1.23847                 -- [exact] Wikidata Transmart Balikpapan
  WHEN 'Sesquicentennial Exposition' THEN 39.90872                  -- [exact] Wikidata
  WHEN 'Ostdeutsche Austellung 1911' THEN 52.40358                  -- [exact] Wikidata, Poznań
  WHEN 'Denain Évasion' THEN 50.322517                              -- [exact] Parc Zola, Denain
  WHEN 'Royaume des Enfants (Jablines)' THEN 48.913                 -- [exact] Île de loisirs Jablines-Annet
  WHEN 'Magic Planet (Riyadh)' THEN 24.75678                        -- [exact] Wikidata Riyadh Park mall
  WHEN 'LennyPark' THEN 48.8195                                     -- [est] Parc du Tremblay, Champigny
  WHEN 'LandErlebnis Janßen' THEN 53.2290                           -- [est] Seghorner Weg 6, Westerstede
  WHEN 'Karls Erlebnis-Dorf Loxstedt' THEN 53.4950                  -- [est] Zur Siedewurt 9, Loxstedt
  WHEN 'Go Bananas' THEN 41.9625                                    -- [est] 4516 N Harlem Ave, Norridge
  WHEN 'Scene75 Romeoville' THEN 41.6375                            -- [est] 460 S Weber Rd, Romeoville
  WHEN 'Frankie''s (Raleigh)' THEN 35.9050                          -- [est] 11190 Fun Park Dr, Raleigh
  WHEN 'The Branson Coaster' THEN 36.6395                           -- [est] 2115 W 76 Country Blvd
  WHEN 'Jacko''s Coaster' THEN -40.4533                             -- [est] Pahiatua (backyard coaster)
  WHEN 'GAST Conference & Wellness City Resort' THEN 13.4978        -- [est] Mekelle, Tigray
  WHEN 'Fantawild Oriental Legend (Ziyang)' THEN 30.1256            -- [est] Ziyang, Sichuan
  WHEN 'Trans Studio Mini Mataram' THEN -8.5880                     -- [est] Transmart, Jl. Selaparang
  WHEN 'Trans Studio Mini Palembang' THEN -2.9810                   -- [est] Palembang City Center
  WHEN 'Trans Studio Mini Semarang' THEN -7.0580                    -- [est] Transmart Setiabudi
  WHEN 'RM Roma Land (Riyadh)' THEN 24.7000                         -- [est] Riyadh, mall unknown
  WHEN 'Sale City (Riyadh)' THEN 24.7100                            -- [est] Riyadh, mall unknown
  WHEN 'Sparky’s (Riyadh)' THEN 24.7200                             -- [est] Riyadh, mall unknown
END, lon = CASE name
  WHEN 'Orange Hub' THEN 54.564733
  WHEN 'Trans Studio Mini Balikpapan' THEN 116.87647
  WHEN 'Sesquicentennial Exposition' THEN -75.17326
  WHEN 'Ostdeutsche Austellung 1911' THEN 16.90989
  WHEN 'Denain Évasion' THEN 3.394366
  WHEN 'Royaume des Enfants (Jablines)' THEN 2.730
  WHEN 'Magic Planet (Riyadh)' THEN 46.63003
  WHEN 'LennyPark' THEN 2.4975
  WHEN 'LandErlebnis Janßen' THEN 7.9600
  WHEN 'Karls Erlebnis-Dorf Loxstedt' THEN 8.6150
  WHEN 'Go Bananas' THEN -87.8070
  WHEN 'Scene75 Romeoville' THEN -88.0880
  WHEN 'Frankie''s (Raleigh)' THEN -78.7590
  WHEN 'The Branson Coaster' THEN -93.2650
  WHEN 'Jacko''s Coaster' THEN 175.8408
  WHEN 'GAST Conference & Wellness City Resort' THEN 39.5439
  WHEN 'Fantawild Oriental Legend (Ziyang)' THEN 104.6397
  WHEN 'Trans Studio Mini Mataram' THEN 116.1300
  WHEN 'Trans Studio Mini Palembang' THEN 104.7520
  WHEN 'Trans Studio Mini Semarang' THEN 110.4180
  WHEN 'RM Roma Land (Riyadh)' THEN 46.6500
  WHEN 'Sale City (Riyadh)' THEN 46.6800
  WHEN 'Sparky’s (Riyadh)' THEN 46.7100
END
WHERE lat IS NULL AND name IN ('Orange Hub','Trans Studio Mini Balikpapan','Sesquicentennial Exposition',
  'Ostdeutsche Austellung 1911','Denain Évasion','Royaume des Enfants (Jablines)','Magic Planet (Riyadh)',
  'LennyPark','LandErlebnis Janßen','Karls Erlebnis-Dorf Loxstedt','Go Bananas','Scene75 Romeoville',
  'Frankie''s (Raleigh)','The Branson Coaster','Jacko''s Coaster','GAST Conference & Wellness City Resort',
  'Fantawild Oriental Legend (Ziyang)','Trans Studio Mini Mataram','Trans Studio Mini Palembang',
  'Trans Studio Mini Semarang','RM Roma Land (Riyadh)','Sale City (Riyadh)','Sparky’s (Riyadh)');
