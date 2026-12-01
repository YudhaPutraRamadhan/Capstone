/**
 * Seluruh konten statis halaman landing page.
 *
 * Dipisah dari komponen agar mudah diperbarui tanpa menyentuh struktur
 * tampilan, dan agar isi landing page dapat ditinjau oleh tim non-teknis.
 */

/**
 * Manifest aset gambar.
 *
 * Berkas gambar akan disuplai tim. Selama berkas belum tersedia,
 * komponen `SmartImage` otomatis memunculkan placeholder berjenama sehingga
 * tidak ada gambar rusak. Untuk memasang gambar, letakkan berkas dengan nama
 * yang sama di `public/landing/` (atau ubah nilai di bawah ini — seluruh
 * halaman mengikuti nilai di sini).
 */
export const ASSETS = {
  logo: "/landing/logo_dpupkp.png",
  tiUmyLogo: "/landing/logo-ti-umy-putih.png",
  hero: "/landing/gambar_landingpage.jpg",
  placeholder: "/landing/placeholder.svg",
  paket: [
    "/landing/embung_giwangan.jpg",
    "/landing/jalan_gedongkuning.jpg",
    "/landing/smpn10.jpg",
    "/landing/sah_giwangan.jpg",
    "/landing/pemukiman_terban.jpg",
    "/landing/kemantren_gondomanan.jpg",
  ],
} as const;

/** Navigasi utama pada header. */
export const NAV_ITEMS = [
  { label: "Beranda", href: "#beranda" },
  { label: "Paket Strategis", href: "#paket-strategis" },
  { label: "Berita Proyek", href: "#berita-proyek" },
  { label: "Aspirasi Warga", href: "#aspirasi-warga" },
] as const;

/** Kontak resmi Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman. */
export const KONTAK = {
  alamat:
    "Jl. Kenari No. 56, Kel. Muja Muju, Kec. Umbulharjo, Kota Yogyakarta 55165",
  telepon: "(0274) 515867, 586795, 515866",
  fax: "(0274) 586795",
  email: "puperkim@jogjakota.go.id",
  website: "pu.jogjakota.go.id",
} as const;

/**
 * Enam Paket Strategis yang ditampilkan sebagai sorotan.
 *
 * Data ini diwarisi dari situs lama DPUPKP dan dipertahankan agar
 * kontinuitas informasi bagi pengguna yang sudah terbiasa mengaksesnya.
 */
export interface PaketStrategis {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
}

export const PAKET_STRATEGIS: PaketStrategis[] = [
  {
    title: "Taman Budaya Embung Giwangan",
    description:
      "Pembangunan Taman Budaya Embung Giwangan merupakan salah satu upaya Pemerintah Kota Yogyakarta untuk mengembangkan kawasan wisata di wilayah Giwangan. Tahap berikutnya akan melanjutkan penataan area gedung budaya beserta akses pendukungnya agar lebih baik dan ramah bagi warga.",
    image: ASSETS.paket[0],
    imageAlt: "Gedung Taman Budaya Embung Giwangan pada malam hari",
  },
  {
    title: "Jalan Gedongkuning",
    description:
      "Jalan Gedongkuning merupakan salah satu hasil kegiatan pemeliharaan jalan yang dilakukan DPUPKP Kota Yogyakarta. Telah dilaksanakan pemeliharaan berkala jalan, termasuk pemeliharaan Jalan Gedongkuning yang setiap hari dilalui pengguna jalan lintas kota.",
    image: ASSETS.paket[1],
    imageAlt: "Suasana Jalan Gedongkuning",
  },
  {
    title: "SMP N 10 Yogyakarta",
    description:
      "Dalam rangka meningkatkan kualitas kota dan memenuhi standar sarana pendidikan yang layak, DPUPKP Kota Yogyakarta membangun satu unit bangunan sekolah baru bertingkat tiga yang memadai untuk kebutuhan siswa pada masa mendatang.",
    image: ASSETS.paket[2],
    imageAlt: "Gedung sekolah SMP Negeri 10 Yogyakarta",
  },
  {
    title: "SAH Kelurahan Giwangan RW 13",
    description:
      "Berdasarkan Penetapan Wali Kota Yogyakarta pada tanggal 1 Januari 2025, pembangunan Rumah Siap Huni (SAH) Kelurahan Giwangan RW 13 dilaksanakan sebagai bagian dari program perbaikan permukiman kumuh di wilayah tersebut, dengan fokus pada penataan jaringan jalan dan kelayakan bangunan permukiman.",
    image: ASSETS.paket[3],
    imageAlt: "Lingkungan permukiman Giwangan RW 13",
  },
  {
    title: "Penataan Permukiman Kumuh Terban RT 02 RW 01",
    description:
      "Penataan Permukiman Kumuh Kelurahan Terban RT 02 RW 01 merupakan bagian dari program perbaikan permukiman kumuh di Kota Yogyakarta, khususnya terkait penataan dan perbaikan jalan lingkungan. Kegiatan ini difasilitasi melalui prioritas perbaikan jalan bagi warga penerima manfaat.",
    image: ASSETS.paket[4],
    imageAlt: "Lingkungan permukiman Terban RT 02 RW 01",
  },
  {
    title: "Pembangunan Kemantren Gondomanan",
    description:
      "Pembangunan Kemantren Gondomanan merupakan program peningkatan kapasitas jalan dan saluran air yang datanya berasal dari wilayah tersebut. Kegiatan ini difasilitasi untuk memperbaiki jalan lingkungan serta menjaga kestabilan sumber air di kawasan tersebut.",
    image: ASSETS.paket[5],
    imageAlt: "Suasana kawasan Kemantren Gondomanan",
  },
];

/** Berita terkait proyek yang ditautkan ke sumber resmi. */
export const BERITA = [
  {
    judul:
      "Portal Berita Pemerintah Kota Yogyakarta — Pemeliharaan Berkala Jalan Gedongkuning",
    sumber: "warta.jogjakota.go.id",
    href: "https://warta.jogjakota.go.id/detail/index/34350",
    ringkasan:
      "Laporan kegiatan pemeliharaan berkala Jalan Gedongkuning sebagai bagian dari program perbaikan jaringan jalan perkotaan.",
  },
  {
    judul:
      "Portal Berita Pemerintah Kota Yogyakarta — Dukung Efisiensi Anggaran, Renja Penataan Paket Strategis 2025",
    sumber: "warta.jogjakota.go.id",
    href: "https://warta.jogjakota.go.id/detail/index/38345",
    ringkasan:
      "Evaluasi pelaksanaan paket strategis sebagai dukungan terhadap efisiensi pengelolaan anggaran daerah.",
  },
  {
    judul:
      "Telan Anggaran Rp 26,2 Miliar, Pemkot Jogja Target Proyek Graha Budaya",
    sumber: "Radar Jogja",
    href: "https://radarjogja.jawapos.com/jogja/655326123/telan-anggaran-rp-262-miliar/",
    ringkasan:
      "Paket strategis pembangunan Taman Budaya Embung Giwangan dengan pagu Rp 26,2 miliar ditopsekan selesai awal 2025.",
  },
  {
    judul:
      "Pemkot Jogja Menata Kawasan Kumuh di Terban dengan Konsep Mahanani",
    sumber: "Jogjapolitan",
    href: "https://jogjapolitan.harianjogja.com/read/2025/01/15/510/118874",
    ringkasan:
      "Penataan permukiman kumuh Terban dengan pendekatan partisipatif warga yang inklusif dan berorientasi pada lingkungan yang layak huni.",
  },
] as const;
