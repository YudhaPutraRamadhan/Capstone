ALTER TABLE project_news
    ADD COLUMN cover_asset TEXT,
    ADD COLUMN cover_image BYTEA,
    ADD COLUMN cover_alt VARCHAR(180) NOT NULL DEFAULT '',
    ADD CONSTRAINT project_news_cover_asset CHECK (
        cover_asset IS NULL OR cover_asset ~ '^/landing/[a-z_]+\.jpg$'
    ),
    ADD CONSTRAINT project_news_cover_storage CHECK (
        cover_image IS NULL OR (cover_asset IS NULL AND octet_length(cover_image) BETWEEN 1 AND 2097152)
    );

UPDATE project_news AS news
SET cover_asset = seed.asset, cover_alt = seed.alt
FROM (VALUES
    ('https://warta.jogjakota.go.id/detail/index/34350',
     '/landing/jalan_gedongkuning.jpg', 'Jalan Gedongkuning di Yogyakarta'),
    ('https://warta.jogjakota.go.id/detail/index/38345',
     '/landing/gambar_landingpage.jpg', 'Kolase proyek pembangunan DPUPKP Kota Yogyakarta'),
    ('https://radarjogja.jawapos.com/jogja/655326123/telan-anggaran-rp-262-miliar/',
     '/landing/embung_giwangan.jpg', 'Kawasan Embung Giwangan'),
    ('https://jogjapolitan.harianjogja.com/read/2025/01/15/510/118874',
     '/landing/pemukiman_terban.jpg', 'Lingkungan permukiman di Terban')
) AS seed(url, asset, alt)
WHERE news.url = seed.url;
