CREATE TABLE auth_session_revocations (
    token_hash TEXT PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX auth_session_revocations_expiry_idx ON auth_session_revocations (expires_at);

ALTER TABLE auth_session_revocations ENABLE ROW LEVEL SECURITY;
