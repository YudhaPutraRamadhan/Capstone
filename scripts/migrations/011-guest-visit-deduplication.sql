ALTER TABLE guest_books ADD COLUMN counted_visit BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX guest_books_counted_visit_created_idx
    ON guest_books (created_at) WHERE counted_visit;

CREATE TABLE guest_visit_windows (
    source_key TEXT PRIMARY KEY,
    submissions INTEGER NOT NULL CHECK (submissions BETWEEN 1 AND 10),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX guest_visit_windows_expiry_idx ON guest_visit_windows (expires_at);
ALTER TABLE guest_visit_windows ENABLE ROW LEVEL SECURITY;
