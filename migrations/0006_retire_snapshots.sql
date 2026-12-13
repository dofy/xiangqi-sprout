-- Both chess Workers must use record sync before applying this migration.
-- Retire only the pre-release snapshots and their links. Keep auth sessions
-- and records already written by the new clients.
DROP TABLE links;
DROP TABLE saves;
