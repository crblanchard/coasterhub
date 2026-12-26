-- 650: Carter, 2026-12-26: "can you save an import as soon as it is uploaded so if something
-- fails we still have the data and it can try to upload again?" Mason's 743-line list was
-- lost when its save stopped partway (648): nothing had kept the text.
-- One row per list a rider reads on /import. text is the list, picks the rides matched by
-- hand (import.html FIXES), state: 'read' (looked at, not added), 'saving' (Add pressed; still
-- 'saving' later means it never finished), 'failed' (error says why), 'done'.
-- The Worker drops 'done' rows after 30 days and the rest after 90; deleting an account
-- deletes them. Private: the rider and the admins.
CREATE TABLE IF NOT EXISTS import_lists (id INTEGER PRIMARY KEY AUTOINCREMENT, user_slug TEXT NOT NULL, at TEXT NOT NULL, text TEXT NOT NULL, picks TEXT, lines INTEGER, chosen INTEGER, state TEXT NOT NULL DEFAULT 'read', error TEXT, added INTEGER);
CREATE INDEX IF NOT EXISTS import_lists_user ON import_lists (user_slug, id);
