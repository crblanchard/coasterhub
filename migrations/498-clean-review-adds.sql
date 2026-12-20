-- 498: clear the obvious junk out of /sources/review's New coasters (Carter, 2026-12-20:
-- "Clean review list").
--
-- The Wikipedia model-table rows (enwiki/dewiki/frwiki/nlwiki/... "List of Vekoma roller
-- coasters", "Z47", "Liste des montagnes russes en bois" ...) brought ~200 adds. A lot of
-- them are rides the site already has, so each was checked against the park's coasters:
--   * "Unknown" rows from a maker's or a wood-coaster list at a park that already has
--     that maker's / a wooden ride (the table just left the name cell empty);
--   * the same ride under another name: same park, same opening year, same maker
--     (Carolina Cobra at Geauga Lake = Head Spin, Magic City Express at Old Chicago =
--     Chicago Loop, Tidal Wave = Greased Lightnin', ...), or a spelling variant
--     (Serpentikha/Serpentikah, Nopuko/Nopuku, The Bat/Bat);
--   * rides that only sat in storage at the park and never opened (Old Indiana's
--     Opryland rides, Batman: The Escape at Darien Lake, PowerSplash at Real Madrid World);
--   * a broken table cell ("{{N/A|Unknown").
-- Earlier stops of moved rides that are NOT on the site yet stay in the list (Bat Coaster
-- at Antibes Land, Big Bend at Six Flags St. Louis ...): those are real.
--
-- Each gets the same decision the review's "Leave out" button writes (kind 'add',
-- decision 'reject', keyed on the row's first source ref), with the reason in the note.
-- INSERT OR IGNORE: a decision Carter already made is never overwritten; a second run
-- is a no-op.

INSERT OR IGNORE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at)
WITH v(park, name, why) AS (VALUES
  ('Alabama Adventure', 'Unknown', 'park already has Rampage'),
  ('Atlantika', 'Himalaya', 'same ride as Tokaido (Pinfari, 2010)'),
  ('Azadi Park', 'Unknown', 'same ride as Pepsi-Cola Loop (Pinfari, 2011)'),
  ('Aztlán Parque Urbano', 'Serpentikha', 'same park has Serpentikah'),
  ('Bagatelle', 'Unknown', 'same ride as Grand Huit (Pinfari, 1969)'),
  ('Brean Theme Park', 'Crazy Loop', 'same ride as Bulldog Coaster (Pinfari, 2004)'),
  ('Busch Gardens Tampa Bay', 'Unknown', 'park already has Iron Gwazi'),
  ('California''s Great America', 'BORG Assimilator', 'same ride as Stealth (Vekoma, 2000)'),
  ('California''s Great America', 'Tidal Wave', 'same ride as Greased Lightnin'' (Schwarzkopf, 1977)'),
  ('Canada''s Wonderland', 'The Bat', 'same park has Bat'),
  ('Dollywood', 'Unknown', 'same ride as Scamper (?, 1970)'),
  ('Dragon Park', 'Main Train Coaster', 'same park has Mine Train Coaster'),
  ('Dream Island', 'Unknown', 'park already has Legend of the Peaks, Shred The Sewers, Speedblaze'),
  ('Formosan Aboriginal Culture Village', 'Maya Adventure', 'same ride as Mayan Roller Coaster (Vekoma, 1997)'),
  ('Formosan Aboriginal Culture Village', 'Mayan Adventure', 'same ride as Mayan Roller Coaster (Vekoma, 1997)'),
  ('Freestyle Music Park', 'Eagles Life in the Fast Lane', 'same ride as Hang Ten (Vekoma, 2008)'),
  ('Freestyle Music Park', 'Shake, Rattle & Rollercoaster', 'same ride as Hang Ten (Vekoma, 2008)'),
  ('Fuli Ocean Happy World', 'Whale Breaking the Sky Roller Coaster', 'same ride as Barracuda (Intamin, 2023)'),
  ('Geauga Lake', 'Batman: Knight Flight', 'same ride as Dominator (Bolliger & Mabillard, 2000)'),
  ('Geauga Lake', 'Carolina Cobra', 'same ride as Head Spin (Vekoma, 1996)'),
  ('Geauga Lake', 'Serial Thriller', 'same ride as Thunderhawk (its first name)'),
  ('Geauga Lake', 'Voodoo', 'same ride as Steel Venom (Intamin, 2000)'),
  ('Gumbuya World', 'TNT', 'same park has TNT'),
  ('Hansa-Park', 'Seeschlange', 'already on the site at Legoland Sierksdorf (this park''s old name)'),
  ('Happy Valley (Beijing)', 'Golden Wings over the Snowfield', 'same ride as Golden Wings in Snowfield (Vekoma, 2006)'),
  ('Holiday World & Splashin'' Safari', 'Cyclone', 'same ride as Firecracker (Pinfari, 1981)'),
  ('Holiday World & Splashin'' Safari', 'Unknown', 'park already has Voyage, Raven, Legend'),
  ('Hopi Hari', 'Unknown', 'park already has Vurang'),
  ('Indiana Beach', 'Unknown', 'park already has Cornball Express, Hoosier Hurricane, Lost Coaster of Superstition Mountain'),
  ('Indiana Beach', '{{N/A|Unknown', 'broken table cell'),
  ('Jin Jiang Action Park', 'Mountain Peak', 'same ride as Giant Inverted Boomerang (Vekoma, 2011)'),
  ('Kennywood', 'Cascabel', 'same ride as Laser Loop (Schwarzkopf, 1980)'),
  ('Knoebels', 'Unknown', 'park already has Phoenix, Twister, Flying Turns'),
  ('Kure Portopialand', 'Unknown', 'park already has Lady Bird'),
  ('Lakeside Amusement Park', 'Unknown', 'same ride as Coaster (Pinfari, 2023)'),
  ('Legend City', 'Super Italian Bobs', 'same ride as Sidewinder (Pinfari, 1978)'),
  ('Lost Island Theme Park', 'Nopuko Air Coaster', 'same park has Nopuku'),
  ('Magic Harbor', 'Montaña Rusa', 'same ride as Corkscrew (Arrow Dynamics, 1975)'),
  ('Magic Park Verden', 'Die eiserne Schlange', 'same ride as Achterbahn (Zierer, 2003)'),
  ('Majaland Gdańsk', 'Smerfowy Rollercoaster', 'same ride as Smerfowa Kolejka (Zierer, 2024)'),
  ('Mid America Adventure', 'Unknown', 'park already has The Boss, Screamin'' Eagle, American Thunder'),
  ('Morey''s Piers', 'City Jet', 'same ride as Jet 400 (Schwarzkopf, 1975)'),
  ('Movie Park Germany', 'MP Xpress', 'same ride as Iron Claw (Vekoma, 2001)'),
  ('NASCAR SpeedPark', 'Speedway Draft', 'same ride as Speedway Coaster (Zierer, 2004)'),
  ('Niagara Amusement Park & Splash World', 'Unknown', 'in storage since 2022'),
  ('Oasis at Lakeport', 'Unknown', 'park already has Dragon Run'),
  ('Old Chicago', 'Magic City Express', 'same ride as Chicago Loop (Arrow Dynamics, 1975)'),
  ('Old Indiana Fun-n-Water Park', 'Chaos', 'stored here, never opened'),
  ('Old Indiana Fun-n-Water Park', 'Rock n'' Roller Coaster', 'stored here, never opened'),
  ('Old Indiana Fun-n-Water Park', 'Screamin'' Delta Demon', 'stored here, never opened'),
  ('Parc Astérix', 'SOS Numérobis', 'same ride as SOS Tournevis (Zierer, 1990)'),
  ('Park Rozrywki', 'Roller Coaster', 'same ride as Kolejka Górska (SBF Visa, 2011)'),
  ('Parque Warner Madrid', 'Batman: Arkham Asylum', 'same ride as Shadows of Arkham'),
  ('Parque Warner Madrid', 'Unknown', 'park already has Batman Gotham City Escape'),
  ('Pleasure Island Family Theme Park', 'Shock Wave', 'same ride as Crazy Loop (Pinfari, 1996)'),
  ('Rafaela Padilla', 'Escorpión', 'same ride as Boomerang (Vekoma, 1984)'),
  ('Real Madrid World', 'Unknown', 'in storage since 2021, never opened'),
  ('Silverwood Theme Park', 'Unknown', 'park already has Timber Terror, Tremors'),
  ('Six Flags America', 'Unknown', 'the Arrow pipeline coaster is Python, already here'),
  ('Six Flags AstroWorld', 'Dexter Frebish''s Electric Roller Ride', 'same ride as Excalibur (Arrow Dynamics, 1972)'),
  ('Six Flags Darien Lake', 'Batman: The Escape', 'stored here, never built'),
  ('Six Flags Darien Lake', 'Unknown', 'park already has Ride of Steel'),
  ('Six Flags Fiesta Texas', 'Kiddiee Koaster', 'same ride as Batgirl Coaster Chase'),
  ('Six Flags Fiesta Texas', 'Streamliner Coaster', 'same ride as Batgirl Coaster Chase (Vekoma, 1992)'),
  ('Six Flags Great America', 'Apocalypse', 'Iron Wolf''s later name at Six Flags America'),
  ('Six Flags Great America', 'Flashback', 'same ride as Z-Force (Intamin, 1985)'),
  ('Six Flags Magic Mountain', 'Avalanche', 'same ride as Sarajevo Bobsleds (Intamin, 1984)'),
  ('Six Flags Mexico', 'Unknown', 'park already has Batman: The Ride, Superman: Krypton Coaster, Batgirl Batarang'),
  ('Six Flags New England', 'Mind Eraser', 'same ride as Riddler Revenge (Vekoma, 1997)'),
  ('Six Flags New Orleans', 'Goliath', 'same ride as Batman: The Ride (Bolliger & Mabillard, 2003)'),
  ('Six Flags Over Georgia', 'Unknown', 'park already has Great American Scream Machine, Georgia Cyclone'),
  ('South Sabahiya Park', 'Tsunami Coaster', 'same ride as Vekoma Tsunami'),
  ('Spreepark', 'Mega Looping Bahn', 'same ride as EuroLoop (Vekoma, 2001)'),
  ('Star Park', 'Shark Trip', 'same ride as Shark Coaster (SBF Visa, 2012)'),
  ('Steel Pier', 'Unknown', 'same ride as Crazy Crab (Premier Rides, 2025)'),
  ('Tusenfryd', 'Steampunk Hunters', 'same ride as Western Expressen (Vekoma, 2012)'),
  ('Universal Studios Japan', 'Unknown', 'same ride as Flying Dinosaur (Bolliger & Mabillard, 2016)'),
  ('Visionland', 'Light Speed', 'Alabama Visionland ride, never built, this Visionland is a different park'),
  ('Walygator Grand Est', 'Unknown', 'park already has Caïcos Expédition'),
  ('Walygator Sud-Ouest', 'Unknown', 'park already has Titan'),
  ('West Midland Safari Park', 'Wall''s Twister Ride', 'same ride as Monkey Mayhem (Reverchon, 1998)'),
  ('Wicksteed Park', 'Unknown', 'park already has Clown Coaster, Dinosaur Valley, Roller Coaster'),
  ('Wonderla Amusement Park Chennai', 'Unknown', 'same ride as Tanjora (Bolliger & Mabillard, 2025)'),
  ('Yerevan Park', 'Unknown', 'park already has Boomerang, Yan''s Coaster')
)
SELECT 'add', json_extract(a.refs, '$[0].source'), json_extract(a.refs, '$[0].ref'), 0, 'reject',
       a.name || ' @ ' || a.park || ' - ' || v.why, 'claude', strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
FROM open_adds a JOIN v ON v.park = a.park AND v.name = a.name;
