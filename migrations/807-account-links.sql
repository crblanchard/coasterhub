-- Linked accounts (Carter, 2027-01-01: "she can log into any of the three and switch between all three. Build the same for me/test account"). Accounts sharing a
-- grp can switch into each other without a password (worker /api/auth/switch). sessions.via is the account the sign-in began as: an ADMIN account is only ever
-- entered from a session that began as it ("only for me to test account not test account to me"), and changing that account's password ends the sessions.
CREATE TABLE IF NOT EXISTS account_links (account INTEGER PRIMARY KEY, grp INTEGER NOT NULL, added TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS account_links_grp ON account_links (grp);
-- Once only (no IF NOT EXISTS for a column):
ALTER TABLE sessions ADD COLUMN via INTEGER;
-- Group 1 (crblanchard + coasterhubofficial) was the trial; Carter had it removed the same day ("disable the switch for me and test account").
DELETE FROM account_links WHERE grp = 1;
INSERT OR IGNORE INTO account_links (account, grp, added) SELECT id, 2, '2027-01-01' FROM accounts WHERE slug IN ('kidcoasterreviews', 'kidcoasterreviewskids', 'kidcoasterreviewsthing2');
