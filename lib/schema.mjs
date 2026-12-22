export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS voters (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  session_token TEXT,
  session_started_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE voters ADD COLUMN IF NOT EXISTS session_token TEXT;
ALTER TABLE voters ADD COLUMN IF NOT EXISTS session_started_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS rounds (
  id SERIAL PRIMARY KEY,
  number INTEGER NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS round_candidates (
  round_id INTEGER NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  voter_id INTEGER NOT NULL REFERENCES voters(id) ON DELETE CASCADE,
  PRIMARY KEY (round_id, voter_id)
);

CREATE TABLE IF NOT EXISTS ballots (
  round_id INTEGER NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  voter_id INTEGER NOT NULL REFERENCES voters(id) ON DELETE CASCADE,
  candidate_id INTEGER NOT NULL REFERENCES voters(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (round_id, voter_id)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS ballots_round_candidate_idx ON ballots (round_id, candidate_id);
CREATE UNIQUE INDEX IF NOT EXISTS voters_session_token_idx ON voters (session_token) WHERE session_token IS NOT NULL;
`;
