-- Short-lived, browser-bound authorization attempts shared by the two chess Workers.
CREATE TABLE IF NOT EXISTS oidc_transactions (
  browser_hash TEXT PRIMARY KEY NOT NULL,
  client TEXT NOT NULL,
  state_hash TEXT NOT NULL,
  nonce TEXT NOT NULL,
  verifier TEXT NOT NULL,
  expires INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS oidc_expiry ON oidc_transactions(expires);
