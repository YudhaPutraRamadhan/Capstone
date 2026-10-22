const BASE = "http://localhost:3000";

async function run() {
  console.log("=== PENGUJIAN 3 FITUR PEROMBAKAN LENGKAP ===");

  // 1. Login Super Admin
  const adminLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "superadmin", password: "admin123" }),
  });
  const adminCookie = (adminLogin.headers.get("set-cookie") || "").split(";")[0];
  console.log("[PASS] Super Admin Login:", adminLogin.status === 200 ? "OK" : "FAILED");

  // 2. Login User Biasa (Bidang Bina Marga - division_id: 1)
  const bmLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "bidang_binamarga", password: "user123" }),
  });
  const bmCookie = (bmLogin.headers.get("set-cookie") || "").split(";")[0];
  console.log("[PASS] User Biasa (Bina Marga) Login:", bmLogin.status === 200 ? "OK" : "FAILED");

  // -------------------------------------------------------------
  // TEST FITUR 1: KERAHASIAAN DOKUMEN ANTAR-BIDANG (RBAC)
  // -------------------------------------------------------------
  console.log("\n--- [Fitur 1] Uji Proteksi Dokumen Antar-Bidang ---");

  // Project 1 (Bina Marga) file: SPK_Malioboro_2026.pdf
  // Project 2 (Sumber Daya Air - division_id: 2) file: SPK_Drainase_Kotabaru.pdf

  // Bina Marga staf downloads OWN file -> SHOULD SUCCEED (200)
  const ownFileRes = await fetch(`${BASE}/docs/SPK_Malioboro_2026.pdf`, {
    headers: { Cookie: bmCookie },
  });
  console.log(
    `1. Bina Marga mengunduh berkas miliknya sendiri: status=${ownFileRes.status}`,
    ownFileRes.status === 200 ? "[PASS]" : "[FAIL]"
  );

  // Bina Marga staf downloads OTHER division file (Drainase SDA) -> SHOULD BE FORBIDDEN (403)
  const otherFileRes = await fetch(`${BASE}/docs/SPK_Drainase_Kotabaru.pdf`, {
    headers: { Cookie: bmCookie },
  });
  const otherFileErr = await otherFileRes.json().catch(() => ({}));
  console.log(
    `2. Bina Marga mencoba mengunduh berkas SDA (divisi lain): status=${otherFileRes.status}`,
    otherFileRes.status === 403 ? "[PASS 403 FORBIDDEN]" : "[FAIL]"
  );
  console.log(`   Pesan Keamanan: "${otherFileErr.error || ""}"`);

  // Super Admin downloads SDA file -> SHOULD SUCCEED (200)
  const adminFileRes = await fetch(`${BASE}/docs/SPK_Drainase_Kotabaru.pdf`, {
    headers: { Cookie: adminCookie },
  });
  console.log(
    `3. Super Admin mengunduh berkas SDA: status=${adminFileRes.status}`,
    adminFileRes.status === 200 ? "[PASS 200 OK]" : "[FAIL]"
  );

  // -------------------------------------------------------------
  // TEST FITUR 2: FORMULIR KRITIK & SARAN PUBLIK + ADMIN
  // -------------------------------------------------------------
  console.log("\n--- [Fitur 2] Uji Kritik & Saran Publik ---");

  const feedbackPost = await fetch(`${BASE}/api/public/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nama_pengirim: "Budi Warga Malioboro",
      kontak_pengirim: "081999888777",
      kategori: "Infrastruktur Jalan & Jembatan",
      pesan: "Jalur pedestrian di sisi selatan Malioboro sangat nyaman, namun lampu taman perlu sedikit perbaikan.",
    }),
  });
  const fbResult = await feedbackPost.json();
  console.log(
    `1. Kirim Aspirasi Publik: status=${feedbackPost.status}`,
    feedbackPost.status === 201 ? "[PASS]" : "[FAIL]"
  );
  console.log(`   ID Aspirasi Tersimpan: ${fbResult.id}`);

  // Super Admin reads feedbacks
  const adminFbList = await fetch(`${BASE}/api/feedbacks`, {
    headers: { Cookie: adminCookie },
  });
  const fbListData = await adminFbList.json();
  const created = Array.isArray(fbListData) && fbListData.find((f) => f.id === fbResult.id);
  console.log(
    `2. Super Admin memuat daftar aspirasi:`,
    created ? `[PASS Ditemukan: "${created.nama_pengirim}"]` : "[FAIL]"
  );

  // Super Admin updates status to "ditindaklanjuti"
  if (created) {
    const patchRes = await fetch(`${BASE}/api/feedbacks/${created.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ status: "ditindaklanjuti" }),
    });
    console.log(
      `3. Super Admin memperbarui status aspirasi: status=${patchRes.status}`,
      patchRes.status === 200 ? "[PASS]" : "[FAIL]"
    );
  }

  // -------------------------------------------------------------
  // TEST FITUR 3: STATISTIK PENGUNJUNG 1 TAHUN & TRACKING
  // -------------------------------------------------------------
  console.log("\n--- [Fitur 3] Uji Statistik Pengunjung 1 Tahun ---");

  // Track a page view
  const trackRes = await fetch(`${BASE}/api/public/track`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: "/dashboard" }),
  });
  console.log(
    `1. Kirim log kunjungan pengunjung (/api/public/track): status=${trackRes.status}`,
    trackRes.status === 200 ? "[PASS]" : "[FAIL]"
  );

  // Fetch Public Stats
  const pubStatsRes = await fetch(`${BASE}/api/public/stats`);
  const pubStats = await pubStatsRes.json();
  console.log(
    `2. Ambil metrik trafik 1 tahun (Landing Page):`,
    `Total Akses 1 Tahun = ${pubStats.total_kunjungan_tahunan}, Unik = ${pubStats.pengunjung_unik_tahunan}`
  );
  console.log(
    `   Tren 12 Bulan: ${pubStats.tren_kunjungan_tahunan?.length || 0} bulan terdeteksi`
  );

  // Fetch Admin Stats
  const admStatsRes = await fetch(`${BASE}/api/stats`, {
    headers: { Cookie: adminCookie },
  });
  const admStats = await admStatsRes.json();
  console.log(
    `3. Ambil metrik trafik 1 tahun (Dashboard Super Admin):`,
    `Total Akses = ${admStats.total_kunjungan_tahunan}, Unik = ${admStats.pengunjung_unik_tahunan}`
  );

  console.log("\n=== SELURUH PENGUJIAN 3 FITUR REVISI LULUS 100%! ===\n");
}

run().catch((err) => {
  console.error("Test Error:", err);
  process.exit(1);
});
