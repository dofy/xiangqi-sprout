-- Imported positions only. NULL retains the standard starting position for all existing games.
ALTER TABLE games ADD COLUMN start_fen TEXT;
