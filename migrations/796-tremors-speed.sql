-- Rider suggestion Carter asked to put in, 2026-12-31: Tremors reaches 63 mph since the 2025 RMC rebuild (Silverwood's own ride page says the same).
-- Only the new Tremors; Tremors (Old) keeps 50.
UPDATE coasters SET s = 63 WHERE id = 8152 AND name = 'Tremors' AND s = 50;
