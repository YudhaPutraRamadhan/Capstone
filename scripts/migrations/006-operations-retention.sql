ALTER TABLE guest_books ADD COLUMN anonymized_at TIMESTAMPTZ;
ALTER TABLE guest_books ADD COLUMN retention_hold BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE activity_logs ADD COLUMN retention_hold BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX activity_logs_created_id_idx ON activity_logs (created_at DESC, id DESC);
CREATE INDEX activity_logs_action_created_id_idx ON activity_logs (action, created_at DESC, id DESC);
CREATE INDEX guest_books_created_id_idx ON guest_books (created_at DESC, id DESC);

CREATE TABLE audit_archive_receipts (
    id UUID PRIMARY KEY,
    folder TEXT NOT NULL UNIQUE,
    sha256 TEXT NOT NULL,
    row_count INTEGER NOT NULL CHECK (row_count > 0),
    first_id BIGINT NOT NULL,
    last_id BIGINT NOT NULL,
    policy_reference TEXT NOT NULL,
    archived_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    retention_hold BOOLEAN NOT NULL DEFAULT FALSE,
    purge_started_at TIMESTAMPTZ,
    purged_at TIMESTAMPTZ
);

-- New writes never store contact numbers, raw IPs or browser fingerprints.
-- Existing records are preserved for the approved retention job/legal holds.
CREATE FUNCTION minimize_new_guest() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.no_telp := '';
    NEW.ip_address := NULL;
    NEW.user_agent := NULL;
    IF NEW.alamat NOT IN ('Kota Yogyakarta','Sleman','Bantul','Kulon Progo','Gunungkidul','Luar DIY','Tidak dicatat') THEN
        NEW.alamat := 'Tidak dicatat';
    END IF;
    IF NEW.keperluan NOT IN ('Melihat katalog','Informasi proyek','Penelitian','Lainnya') THEN
        NEW.keperluan := NULL;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER guest_minimization BEFORE INSERT ON guest_books
    FOR EACH ROW EXECUTE FUNCTION minimize_new_guest();
