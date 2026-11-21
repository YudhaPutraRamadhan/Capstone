-- Preserve institutional archive identifiers. Resolve legacy case/space-only
-- duplicates explicitly before retrying this migration.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM project_data
        GROUP BY upper(btrim(kode_arsip)) HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Kode arsip lama duplikat setelah normalisasi huruf/spasi. Periksa project_data sebelum menjalankan migrasi kembali.';
    END IF;
END;
$$;
CREATE UNIQUE INDEX project_data_kode_arsip_normalized_key
    ON project_data (upper(btrim(kode_arsip)));

-- Reserve attempts before password verification to bound concurrent requests.
CREATE TABLE auth_rate_limits (
    key_hash TEXT PRIMARY KEY CHECK (key_hash ~ '^[a-f0-9]{64}$'),
    attempts SMALLINT NOT NULL CHECK (attempts BETWEEN 1 AND 5),
    blocked_until TIMESTAMPTZ NOT NULL DEFAULT '-infinity',
    expires_at TIMESTAMPTZ NOT NULL,
    attempt_token UUID NOT NULL
);
CREATE INDEX auth_rate_limits_expires_at_idx ON auth_rate_limits (expires_at);
