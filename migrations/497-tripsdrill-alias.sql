-- Carter, 2026-12-20: "remove 'formerly tripsdrill' from erlebnispark tripsdrill".
-- The former name is only the current name without "Erlebnispark", so the park
-- page's "formerly Tripsdrill" line says nothing. Search still finds the park by
-- "Tripsdrill", which is part of its name. Re-running deletes nothing.
DELETE FROM park_aliases WHERE park = 'Erlebnispark Tripsdrill' AND former_name = 'Tripsdrill';
