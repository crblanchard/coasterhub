-- 327: one name per manufacturer (Carter, 2026-12-04: "Yes" to merging the
-- duplicate spellings), each to the spelling most coasters already use, as 324
-- did for Arrow. Sansei Technologies (the Japanese rides, ex-Sansei Yusoki)
-- stays apart from S&S Sansei (S&S Worldwide's rides); S&S Worldwide's two go
-- into S&S Sansei. No activity rows (a maker fix on existing coasters).
UPDATE coasters SET manu = 'Maurer Rides' WHERE manu IN ('Maurer AG', 'Maurer Söhne');
UPDATE coasters SET manu = 'Philadelphia Toboggan Coasters' WHERE manu = 'Philadelphia Toboggan Company';
UPDATE coasters SET manu = 'E&F Miler Industries' WHERE manu = 'Miler Manufacturing';
UPDATE coasters SET manu = 'Diego Cavazza' WHERE manu = 'Cavazza Diego';
UPDATE coasters SET manu = 'RES Rides' WHERE manu = 'Ride Engineers Switzerland';
UPDATE coasters SET manu = 'S&S Sansei' WHERE manu = 'S&S Worldwide';
