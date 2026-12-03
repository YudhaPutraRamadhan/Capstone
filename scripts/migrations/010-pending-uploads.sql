CREATE TABLE archive_pending_uploads (
    id UUID PRIMARY KEY,
    uploader_id INTEGER NOT NULL,
    filename TEXT UNIQUE,
    size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 1073741824),
    ready BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMPTZ NOT NULL,
    cleanup_after TIMESTAMPTZ,
    CHECK (NOT ready OR filename IS NOT NULL),
    CHECK (filename IS NULL OR (
        left(filename, 37) = id::text || '_' AND
        filename ~ '^[A-Za-z0-9_-]+\.(pdf|docx|xlsx|dwg)$'
    ))
);

CREATE INDEX archive_pending_uploads_expiry_idx ON archive_pending_uploads (expires_at);

ALTER TABLE archive_pending_uploads ENABLE ROW LEVEL SECURITY;
