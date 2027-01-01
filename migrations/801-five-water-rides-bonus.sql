-- Carter, 2027-01-01, on the five debatable ones: "Make those five bonus still I think". Atlantis (Dalmaland), Biberburg, Fuga da Atlantide,
-- Water Jumper (Cedar Valley's), Zum Rittersturz. No rides or rankings change.
UPDATE coasters SET optional = 1 WHERE id IN (2357,7928,713,2446,6452) AND COALESCE(optional,0) = 0;
