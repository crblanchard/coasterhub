-- 280: Intamin's half-pipe coaster under one model name (Carter's standing ask,
-- 2026-11-30: keep models consistent). The site had it twice: "Intamin
-- Surfrider" (11: RC Racer x2, Rex's Racer, Flash: Speed Force, Avatar
-- Airbender, the Half Pipes at Elitch, Don Quijote, Särkänniemi, Chimelong,
-- Baghdad Island, Timmy's Half-Pipe Havoc) and "Intamin Half Pipe" (2: Ipanema
-- Skate Ride, Tivoli's Unknown). It is one product; Coasterpedia calls nearly
-- all of them "Half Pipe" ("Surfrider" is the Disney RC Racer version), so
-- they all become Intamin Half Pipe, and 224's map now sends "Surfrider" there
-- too. A model change on an existing ride gets no activity row. Safe to run twice.
UPDATE coasters SET model = 'Intamin Half Pipe' WHERE model = 'Intamin Surfrider';
