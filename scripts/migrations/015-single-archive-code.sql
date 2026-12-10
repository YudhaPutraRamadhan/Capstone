-- Arsip baru memakai klasifikasi Perwal dan primary key id.
-- Nilai registrasi lama tetap tersimpan untuk riwayat.
ALTER TABLE project_data
    ALTER COLUMN kode_arsip DROP NOT NULL,
    DROP CONSTRAINT IF EXISTS project_data_kode_arsip_key;

DROP INDEX IF EXISTS project_data_kode_arsip_normalized_key;
DROP INDEX IF EXISTS idx_project_data_kode_arsip;

COMMENT ON COLUMN project_data.kode_arsip IS 'Nomor registrasi historis. Kolom ini tidak diisi untuk arsip baru.';
