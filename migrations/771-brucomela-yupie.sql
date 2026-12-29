-- 771: Bradley's Brucomela (Mar 2, 2025, greater Sao Paulo) goes to Yupie Park (Carter, 2026-12-29: "Just do that for his as long as it doesn't
-- remove a credit"). A best guess: Yupie brought a Brucomela to Barueri in 2023 (webdiario.com.br) and Bradley was in Barueri that day. The
-- coaster row itself moves, so the ride, its date and its rank stay on it.
UPDATE coasters SET park = 'Yupie Park' WHERE id = 8265 AND name = 'Brucomela' AND park = 'Unknown Showmen (São Paulo)' AND NOT EXISTS (SELECT 1 FROM coasters o WHERE o.park = 'Yupie Park' AND o.name = 'Brucomela');
UPDATE activity SET detail = json_set(detail, '$.park', 'Yupie Park') WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 8265 AND json_extract(detail, '$.park') = 'Unknown Showmen (São Paulo)';
DELETE FROM parks WHERE name = 'Unknown Showmen (São Paulo)' AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = parks.name);
