-- 743: the four current Shenzhou Surfing tracks (Bradley Edholm's), from Carter's screenshots (2026-12-29): two Wave
-- Shuttles that replaced the park's older pair in 2017 or 2018 (a range takes its last year). Names stay as they are:
-- in the western unit the west track is the outside one, in the eastern unit the east.
UPDATE coasters SET manu = 'Chengdu Xindu Xin''an Playingment', model = 'Wave Shuttle', inv = 0, yr = 2018, opened = '2018', openedPrec = 'year' WHERE park = 'Chuanlord Holiday Manor' AND name IN ('Shenzhou Surfing (east, inside)', 'Shenzhou Surfing (east, outside)', 'Shenzhou Surfing (west, inside)', 'Shenzhou Surfing (west, outside)') AND opened IS NULL;
