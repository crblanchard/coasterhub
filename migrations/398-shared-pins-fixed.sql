-- Parks that shared one exact pin with other parks: almost all were dropped on a
-- city's (or a country's) centre by the original geocode. Carter, 2026-12-09, after
-- Playland at the Beach (397): "yes please and estimate if you can't locate parks
-- exactly." Placed from Wikipedia / news / the park's own address where one was
-- found (Wikipedia, local press, mall pages; never RCDB), otherwise estimated from
-- the town or street; every estimate is listed in missing-parks.md.
--
-- Left alone on purpose:
--   * the four cruise ships (region 'ship'), which have no fixed place;
--   * Galaxy Park / Galaxy Park (Bolivia): probably one park twice — asked Carter;
--   * ShenZhen Children's Park, Jeddah Promenade, Village Theme Park, Moku Sphere,
--     Helter Skelter Fun Park: no better location found; their twin moved away.
--   * West End Amusement Park and Frontierland (Morecambe), Muskego Beach and
--     DandiLion Park: the same site under two names, so they keep sharing a pin,
--     moved to the site itself.
-- One statement, matched by name; a re-run sets the same numbers.
UPDATE parks SET
  lat = CASE name
    WHEN 'Parc des Dunes' THEN 46.6125            -- Brem-sur-Mer, Vendée, on the D38 (est.)
    WHEN 'Parc de Procé' THEN 47.2225             -- Nantes
    WHEN 'El Mundo de los Niños' THEN 38.3530     -- Avenida de Loring, Alicante (est.)
    WHEN 'Pluton Park' THEN 42.1870               -- Mos, 3 km from Vigo (est.)
    WHEN 'Malibu Jack''s (Louisville)' THEN 38.2470  -- 12101 Sycamore Station Pl (est.)
    WHEN 'Ghost Town on the River' THEN 38.2560   -- the Fontaine Ferry Park site, west Louisville
    WHEN 'White City (Louisville)' THEN 38.2650   -- on the river by Shawnee Park (est.)
    WHEN 'Fair Park' THEN 36.1320                 -- Tennessee State Fairgrounds, Nashville
    WHEN 'Glendale Park' THEN 36.0950             -- Glendale, south Nashville (est.)
    WHEN 'Nashville Valley Amusement Park' THEN 36.2290  -- 2444 Music Valley Dr (est.)
    WHEN 'Sans Souci' THEN 41.7850                -- 60th St & Cottage Grove, Chicago
    WHEN 'House of Kicks' THEN 41.7220            -- 95th St, Chicago (est.)
    WHEN 'Luna Park (Ohio)' THEN 41.4870          -- Woodland Ave & E 110th, Cleveland
    WHEN 'Gordon Gardens' THEN 41.5390            -- Gordon Park, Cleveland (est.)
    WHEN 'Edgewater Park' THEN 42.4300            -- 7 Mile & Grand River, Detroit
    WHEN 'Electric Park' THEN 42.3480             -- by the Belle Isle bridge, Detroit
    WHEN 'Bel-Air Kiddyland' THEN 42.4470         -- 8 Mile & Van Dyke (est.)
    WHEN 'Muskego Beach Amusement Park' THEN 42.9110  -- Little Muskego Lake (est.)
    WHEN 'DandiLion Park' THEN 42.9110
    WHEN 'Olympic Park' THEN 43.1170              -- 1300 Scottsville Rd, Chili, by the airport
    WHEN 'Glen Haven' THEN 43.1830                -- Irondequoit Bay (est.)
    WHEN 'Parque de Atracciones de Montjuic' THEN 41.3685  -- now Jardins de Joan Brossa
    WHEN 'Casino de la Arrabassada' THEN 41.4205  -- Collserola, below Tibidabo (est.)
    WHEN 'Peter Pan''s Playground' THEN 50.7720   -- Eastbourne seafront (est.)
    WHEN 'Brighton Aquarium Amusement Park' THEN 50.8190  -- Brighton seafront by the aquarium
    WHEN 'Funcoast World' THEN 53.1880            -- Butlin's Skegness, Ingoldmells
    WHEN 'North Parade Amusement Park' THEN 53.1470  -- Skegness (est.)
    WHEN 'Butlin''s Grand Parade Amusement Park' THEN 53.1420  -- Skegness (est.)
    WHEN 'West End Amusement Park' THEN 54.0700   -- Morecambe West End
    WHEN 'Frontierland Family Theme Park' THEN 54.0700
    WHEN 'Marvels Amusement Park' THEN 54.2940    -- on the hill above North Bay, Scarborough
    WHEN 'Atlantis Family Amusement Park' THEN 54.2915  -- North Bay, Scarborough (est.)
    WHEN 'Chipperfield''s Amusement Park' THEN 50.6230  -- Weymouth (est.)
    WHEN 'Infunity' THEN 29.2650                  -- 360 Mall, Kuwait
    WHEN 'Fun Tiki' THEN 28.6640                  -- Al Khiran Mall, Sabah Al Ahmad Sea City
    WHEN 'Future Kid Yarmouk Co-Op' THEN 29.3110  -- Yarmouk, Kuwait City (est.)
    WHEN 'Fun Oasis' THEN 24.7810                 -- Granada Mall, Riyadh
    WHEN 'Sparky’s' THEN 24.6920                  -- Panorama Mall, Riyadh
    WHEN 'Moon Toon' THEN 21.5500                 -- Prince Mohammed bin Abdulaziz St, Jeddah (est.)
    WHEN 'MOİ Park' THEN 41.0640                  -- Mall of Istanbul
    WHEN 'Fun Lab' THEN 41.0630                   -- Cevahir Mall, Istanbul
    WHEN 'Shengming Universal City' THEN 29.6520  -- Yubei, by Huanshan Park station (est.)
    WHEN 'Legoland Shenzhen' THEN 22.6000         -- Dapeng (est.)
    WHEN 'Myrtle Beach Grand Prix' THEN 33.8160   -- North Myrtle Beach (est.)
    WHEN 'Sun Fun Park' THEN 33.8250              -- North Myrtle Beach (est.)
    WHEN 'Goldrush Junction' THEN 35.7955         -- the Dollywood site, Pigeon Forge
    WHEN 'Race World' THEN 35.8150                -- the Parkway, Pigeon Forge (est.)
  END,
  lon = CASE name
    WHEN 'Parc des Dunes' THEN -1.8230
    WHEN 'Parc de Procé' THEN -1.5775
    WHEN 'El Mundo de los Niños' THEN -0.4805
    WHEN 'Pluton Park' THEN -8.6600
    WHEN 'Malibu Jack''s (Louisville)' THEN -85.5240
    WHEN 'Ghost Town on the River' THEN -85.8380
    WHEN 'White City (Louisville)' THEN -85.8350
    WHEN 'Fair Park' THEN -86.7600
    WHEN 'Glendale Park' THEN -86.7950
    WHEN 'Nashville Valley Amusement Park' THEN -86.6990
    WHEN 'Sans Souci' THEN -87.6060
    WHEN 'House of Kicks' THEN -87.5850
    WHEN 'Luna Park (Ohio)' THEN -81.6080
    WHEN 'Gordon Gardens' THEN -81.6370
    WHEN 'Edgewater Park' THEN -83.2650
    WHEN 'Electric Park' THEN -82.9930
    WHEN 'Bel-Air Kiddyland' THEN -83.0270
    WHEN 'Muskego Beach Amusement Park' THEN -88.1460
    WHEN 'DandiLion Park' THEN -88.1460
    WHEN 'Olympic Park' THEN -77.6600
    WHEN 'Glen Haven' THEN -77.5280
    WHEN 'Parque de Atracciones de Montjuic' THEN 2.1655
    WHEN 'Casino de la Arrabassada' THEN 2.1220
    WHEN 'Peter Pan''s Playground' THEN 0.2950
    WHEN 'Brighton Aquarium Amusement Park' THEN -0.1340
    WHEN 'Funcoast World' THEN 0.3450
    WHEN 'North Parade Amusement Park' THEN 0.3450
    WHEN 'Butlin''s Grand Parade Amusement Park' THEN 0.3440
    WHEN 'West End Amusement Park' THEN -2.8760
    WHEN 'Frontierland Family Theme Park' THEN -2.8760
    WHEN 'Marvels Amusement Park' THEN -0.4110
    WHEN 'Atlantis Family Amusement Park' THEN -0.4065
    WHEN 'Chipperfield''s Amusement Park' THEN -2.4400
    WHEN 'Infunity' THEN 47.9900
    WHEN 'Fun Tiki' THEN 48.3770
    WHEN 'Future Kid Yarmouk Co-Op' THEN 47.9650
    WHEN 'Fun Oasis' THEN 46.7270
    WHEN 'Sparky’s' THEN 46.6690
    WHEN 'Moon Toon' THEN 39.1650
    WHEN 'MOİ Park' THEN 28.8100
    WHEN 'Fun Lab' THEN 28.9920
    WHEN 'Shengming Universal City' THEN 106.5470
    WHEN 'Legoland Shenzhen' THEN 114.4700
    WHEN 'Myrtle Beach Grand Prix' THEN -78.6880
    WHEN 'Sun Fun Park' THEN -78.6780
    WHEN 'Goldrush Junction' THEN -83.5310
    WHEN 'Race World' THEN -83.5790
  END
WHERE name IN ('Parc des Dunes','Parc de Procé','El Mundo de los Niños','Pluton Park','Malibu Jack''s (Louisville)',
  'Ghost Town on the River','White City (Louisville)','Fair Park','Glendale Park','Nashville Valley Amusement Park',
  'Sans Souci','House of Kicks','Luna Park (Ohio)','Gordon Gardens','Edgewater Park','Electric Park','Bel-Air Kiddyland',
  'Muskego Beach Amusement Park','DandiLion Park','Olympic Park','Glen Haven','Parque de Atracciones de Montjuic',
  'Casino de la Arrabassada','Peter Pan''s Playground','Brighton Aquarium Amusement Park','Funcoast World',
  'North Parade Amusement Park','Butlin''s Grand Parade Amusement Park','West End Amusement Park',
  'Frontierland Family Theme Park','Marvels Amusement Park','Atlantis Family Amusement Park',
  'Chipperfield''s Amusement Park','Infunity','Fun Tiki','Future Kid Yarmouk Co-Op','Fun Oasis','Sparky’s','Moon Toon',
  'MOİ Park','Fun Lab','Shengming Universal City','Legoland Shenzhen','Myrtle Beach Grand Prix','Sun Fun Park',
  'Goldrush Junction','Race World')
  AND travel = 0;
