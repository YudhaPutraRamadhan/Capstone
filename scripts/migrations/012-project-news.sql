CREATE TABLE project_news (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL CHECK (char_length(btrim(title)) > 0),
    summary VARCHAR(1200) NOT NULL CHECK (char_length(btrim(summary)) > 0),
    source VARCHAR(100) NOT NULL CHECK (char_length(btrim(source)) > 0),
    url VARCHAR(2048) NOT NULL CHECK (url ~* '^https?://'),
    published BOOLEAN NOT NULL DEFAULT FALSE,
    version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0)
);

CREATE INDEX project_news_published_idx ON project_news (id DESC) WHERE published;
ALTER TABLE project_news ENABLE ROW LEVEL SECURITY;

-- Insert in reverse display order to preserve the existing landing page order.
INSERT INTO project_news (title, summary, source, url, published) VALUES
    ('Pemkot Jogja Menata Kawasan Kumuh di Terban dengan Konsep Mahanani',
     'Penataan permukiman kumuh Terban dengan pendekatan partisipatif warga yang inklusif dan berorientasi pada lingkungan yang layak huni.',
     'Jogjapolitan', 'https://jogjapolitan.harianjogja.com/read/2025/01/15/510/118874', TRUE),
    ('Telan Anggaran Rp 26,2 Miliar, Pemkot Jogja Target Proyek Graha Budaya',
     'Paket strategis pembangunan Taman Budaya Embung Giwangan dengan pagu Rp 26,2 miliar ditargetkan selesai awal 2025.',
     'Radar Jogja', 'https://radarjogja.jawapos.com/jogja/655326123/telan-anggaran-rp-262-miliar/', TRUE),
    ('Portal Berita Pemerintah Kota Yogyakarta — Dukung Efisiensi Anggaran, Renja Penataan Paket Strategis 2025',
     'Evaluasi pelaksanaan paket strategis sebagai dukungan terhadap efisiensi pengelolaan anggaran daerah.',
     'warta.jogjakota.go.id', 'https://warta.jogjakota.go.id/detail/index/38345', TRUE),
    ('Portal Berita Pemerintah Kota Yogyakarta — Pemeliharaan Berkala Jalan Gedongkuning',
     'Laporan kegiatan pemeliharaan berkala Jalan Gedongkuning sebagai bagian dari program perbaikan jaringan jalan perkotaan.',
     'warta.jogjakota.go.id', 'https://warta.jogjakota.go.id/detail/index/34350', TRUE);
