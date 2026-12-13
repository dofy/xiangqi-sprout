-- One opaque owner per verified (issuer, subject) across both sites.
-- Each write takes the next per-owner revision. Rows carry their last revision.
CREATE TABLE player_profiles (
  owner TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0)
) WITHOUT ROWID;

CREATE TABLE player_settings (
  owner TEXT PRIMARY KEY REFERENCES player_profiles(owner) ON DELETE CASCADE,
  board INTEGER NOT NULL,
  pieces INTEGER NOT NULL,
  edited INTEGER NOT NULL,
  rev INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE lesson_progress (
  owner TEXT NOT NULL REFERENCES player_profiles(owner) ON DELETE CASCADE,
  lesson TEXT NOT NULL,
  line TEXT NOT NULL CHECK(json_valid(line)),
  updated INTEGER NOT NULL,
  rev INTEGER NOT NULL,
  PRIMARY KEY(owner, lesson)
) WITHOUT ROWID;
CREATE INDEX lesson_delta ON lesson_progress(owner, rev);

-- One logical change updates a lesson's position and statistics atomically.
CREATE TABLE training_stats (
  owner TEXT NOT NULL,
  lesson TEXT NOT NULL,
  errors INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  PRIMARY KEY(owner, lesson),
  FOREIGN KEY(owner, lesson) REFERENCES lesson_progress(owner, lesson) ON DELETE CASCADE
) WITHOUT ROWID;

CREATE TABLE book_progress (
  owner TEXT NOT NULL REFERENCES player_profiles(owner) ON DELETE CASCADE,
  book TEXT NOT NULL,
  ply INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  rev INTEGER NOT NULL,
  PRIMARY KEY(owner, book)
) WITHOUT ROWID;
CREATE INDEX book_delta ON book_progress(owner, rev);

CREATE TABLE games (
  owner TEXT NOT NULL REFERENCES player_profiles(owner) ON DELETE CASCADE,
  game TEXT NOT NULL,
  variant TEXT NOT NULL CHECK(variant IN ('chess','xiangqi')),
  kind TEXT NOT NULL CHECK(kind IN ('computer','friend','record')),
  side TEXT NOT NULL,
  level INTEGER NOT NULL,
  started INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  moves TEXT NOT NULL CHECK(json_valid(moves)),
  resigned INTEGER NOT NULL,
  winner TEXT,
  room_player TEXT,
  rev INTEGER NOT NULL,
  PRIMARY KEY(owner, game)
) WITHOUT ROWID;
CREATE INDEX game_delta ON games(owner, rev);
