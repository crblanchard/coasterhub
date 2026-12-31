-- Carter, 2026-12-31: "yes make hong kong's frozen bonus too". Paris's Frozen Ever After (7759) already was. No rides or rankings change.
UPDATE coasters SET optional = 1 WHERE id = 7808 AND name = 'Frozen Ever After' AND park = 'Hong Kong Disneyland' AND COALESCE(optional,0) = 0;
