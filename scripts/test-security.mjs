#!/usr/bin/env node
/**
 * Uji integrasi keamanan: login, penolakan cookie palsuan, kebocoran
 * password, dan perlindungan endpoint dokumen.
 *
 * Cara pakai: node scripts/test-security.mjs
 */

const BASE = process.env.BASE_URL || "http://localhost:3000";

let passed = 0;
let failed = 0;

function check(label, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  [PASS] ${label}`);
  } else {
    failed += 1;
    console.log(`  [FAIL] ${label}${detail ? ` -> ${detail}` : ""}`);
  }
}

function cookieFrom(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  const hit = raw.find((c) => c.startsWith("dpupkp_session="));
  return hit ? hit.split(";")[0] : null;
}

async function main() {
  console.log(`\n=== Uji keamanan @ ${BASE} ===\n`);

  // ------------------------------------------------------------------
  console.log("[1] Autentikasi");
  const badLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "superadmin", password: "salah" }),
  });
  check(
    "login dengan password salah ditolak (401)",
    badLogin.status === 401,
    `status=${badLogin.status}`
  );

  const goodLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "superadmin", password: "admin123" }),
  });
  const adminCookie = cookieFrom(goodLogin);
  check(
    "login Super Admin berhasil (200)",
    goodLogin.status === 200,
    `status=${goodLogin.status}`
  );
  check("cookie sesi diterbitkan", !!adminCookie);

  const rawToken = adminCookie?.split("=")[1] ?? "";
  check(
    "token sesi bertanda tangan (memuat pemisah '.')",
    rawToken.includes("."),
    rawToken.slice(0, 40)
  );

  const meRes = await fetch(`${BASE}/api/auth/me`, {
    headers: { Cookie: adminCookie },
  });
  const meBody = await meRes.json();
  check(
    "sesi valid dikenali oleh /api/auth/me",
    meRes.status === 200 && meBody?.user?.role_id === 1
  );

  // ------------------------------------------------------------------
  console.log("\n[2] Penolakan cookie palsuan (aslasi RBAC)");
  const forgedPayload = Buffer.from(
    JSON.stringify({
      id: 1,
      name: "Hacker",
      username: "hacker",
      role_id: 1,
      role_name: "Super Admin",
      division_id: null,
      division_name: null,
      division_code: null,
      exp: Date.now() + 3600_000,
    })
  ).toString("base64url");
  const forgedCookie = `dpupkp_session=${forgedPayload}.forgedsignature`;

  const forgedMe = await fetch(`${BASE}/api/auth/me`, {
    headers: { Cookie: forgedCookie },
  });
  check(
    "cookie Super Admin palsu ditolak (401)",
    forgedMe.status === 401,
    `status=${forgedMe.status}`
  );

  const forgedUsers = await fetch(`${BASE}/api/users`, {
    headers: { Cookie: forgedCookie },
  });
  check(
    "cookie palsu tidak bisa mengakses /api/users (401/403)",
    forgedUsers.status === 401 || forgedUsers.status === 403,
    `status=${forgedUsers.status}`
  );

  const tampered = `${adminCookie?.split("=")[1].split(".")[0]}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;
  const tamperedMe = await fetch(`${BASE}/api/auth/me`, {
    headers: { Cookie: `dpupkp_session=${tampered}` },
  });
  check(
    "token dengan tanda tangan diubah ditolak (401)",
    tamperedMe.status === 401,
    `status=${tamperedMe.status}`
  );

  // ------------------------------------------------------------------
  console.log("\n[3] Kebocoran kata sandi");
  const usersRes = await fetch(`${BASE}/api/users`, {
    headers: { Cookie: adminCookie },
  });
  const usersBody = await usersRes.json();
  check("GET /api/users berhasil (200)", usersRes.status === 200);
  check(
    "respons /api/users tidak memuat kolom password",
    Array.isArray(usersBody) && !usersBody.some((u) => "password" in u),
    Array.isArray(usersBody) ? Object.keys(usersBody[0] ?? {}).join(",") : "bukan array"
  );
  check(
    "tidak ada hash bcrypt yang bocor di respons",
    !JSON.stringify(usersBody).includes("$2b$"),
    "ditemukan hash bcrypt"
  );

  const userLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "bidang_binamarga", password: "user123" }),
  });
  const userCookie = cookieFrom(userLogin);
  check("login User Biasa berhasil (200)", userLogin.status === 200);

  const userUsers = await fetch(`${BASE}/api/users`, {
    headers: { Cookie: userCookie },
  });
  check(
    "User Biasa tidak bisa accessing /api/users (403)",
    userUsers.status === 403,
    `status=${userUsers.status}`
  );

  // ------------------------------------------------------------------
  console.log("\n[4] Proteksi endpoint dokumen");
  const docAnon = await fetch(`${BASE}/docs/SPK_Malioboro_2026.pdf`, {
    redirect: "manual",
  });
  // Dokumen ditolak baik oleh Proxy (redirect ke login) maupun oleh
  // Route Handler-nya sendiri (401) yang memverifikasi sesi mandiri.
  check(
    "dokumen anonim ditolak (401 dari route handler atau redirect)",
    docAnon.status === 401 || docAnon.status === 307 || docAnon.status === 302,
    `status=${docAnon.status}`
  );
  if (docAnon.status === 401) {
    check(
      "route handler menolak dokumen tanpa sesi",
      true
    );
  } else {
    check(
      "redirect mengarah ke halaman login",
      (docAnon.headers.get("location") ?? "").includes("/login"),
      String(docAnon.headers.get("location"))
    );
  }

  const docAuth = await fetch(`${BASE}/docs/SPK_Malioboro_2026.pdf`, {
    headers: { Cookie: adminCookie },
  });
  check(
    "dokumen dengan sesi valid dilayani (200)",
    docAuth.status === 200,
    `status=${docAuth.status}`
  );
  check(
    "dokumen dilayani dengan header nosniff",
    (docAuth.headers.get("x-content-type-options") ?? "") === "nosniff"
  );

  // ------------------------------------------------------------------
  console.log("\n[5] Proteksi unggahan berkas");
  const form = new FormData();
  form.append("file", new Blob(["<html><script>alert(1)</script></html>"], { type: "text/html" }), "evil.html");
  const uploadHtml = await fetch(`${BASE}/api/upload`, {
    method: "POST",
    headers: { Cookie: adminCookie },
    body: form,
  });
  check(
    "unggahan .html ditolak (400)",
    uploadHtml.status === 400,
    `status=${uploadHtml.status}`
  );

  const form2 = new FormData();
  form2.append("file", new Blob(["%PDF-1.4 test"], { type: "application/pdf" }), "uji.pdf");
  const uploadPdf = await fetch(`${BASE}/api/upload`, {
    method: "POST",
    headers: { Cookie: adminCookie },
    body: form2,
  });
  const uploadBody = await uploadPdf.json();
  check(
    "unggahan .pdf diterima (200)",
    uploadPdf.status === 200,
    `status=${uploadPdf.status} body=${JSON.stringify(uploadBody).slice(0, 120)}`
  );
  check(
    "berkas tidak disimpan di folder public/",
    !uploadBody?.filePath?.includes("public"),
    String(uploadBody?.filePath)
  );

  if (uploadBody?.filePath) {
    const dl = await fetch(`${BASE}${uploadBody.filePath}`, {
      headers: { Cookie: adminCookie },
    });
    check("berkas hasil unggahan dapat diunduh (200)", dl.status === 200, `status=${dl.status}`);
    check(
      "berkas disajikan sebagai lampiran (bukan inline)",
      (dl.headers.get("content-disposition") ?? "").includes("attachment")
    );
  }

  // ------------------------------------------------------------------
  console.log("\n[6] Rate limit login");
  let limited = false;
  for (let i = 0; i < 8; i += 1) {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "bidang_sda", password: "salah" }),
    });
    if (res.status === 429) {
      limited = true;
      break;
    }
  }
  check("percobaan login berulang diblokir (429)", limited);

  // ------------------------------------------------------------------
  console.log("\n[7] Otorisasi berbasis peran");
  const userDelete = await fetch(`${BASE}/api/projects/1`, {
    method: "DELETE",
    headers: { Cookie: userCookie },
  });
  check(
    "User Biasa tidak bisa menghapus proyek (403)",
    userDelete.status === 403,
    `status=${userDelete.status}`
  );

  const userPost = await fetch(`${BASE}/api/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: userCookie },
    body: JSON.stringify({
      kode_arsip: "ARS-TEST-XSS-001",
      tahun: 2026,
      division_id: 2, // division_id milik User Biasa Bina Marga adalah 1
      nama_proyek: "Uji otorisasi lintas divisi",
      program: "Uji",
      kegiatan: "Uji",
      sub_kegiatan: "Uji",
      lokasi: "Uji",
      nilai_proyek: 1,
    }),
  });
  const userPostBody = await userPost.json();
  check(
    "User Biasa tidak bisa membuat proyek untuk divisi lain (403)",
    userPost.status === 403,
    `status=${userPost.status} body=${JSON.stringify(userPostBody).slice(0, 100)}`
  );

  // ------------------------------------------------------------------
  console.log("\n[8] Landing page publik & proteksi halaman");
  const landing = await fetch(`${BASE}/`, { redirect: "manual" });
  check(
    "landing page '/' dapat diakses tanpa sesi (200)",
    landing.status === 200,
    `status=${landing.status}`
  );
  const landingHtml = await landing.text();
  check(
    "landing page memuat judul sistem",
    landingHtml.includes("Sistem Digitalisasi Arsip Pekerjaan") ||
      landingHtml.includes("Sistem Digitalisasi Arsip"),
    "judul tidak ditemukan"
  );
  check(
    "landing page menyediakan tautan masuk ke sistem",
    landingHtml.includes("/login"),
    "tautan /login tidak ditemukan"
  );

  const dash = await fetch(`${BASE}/dashboard`, { redirect: "manual" });
  check(
    "halaman /dashboard tetap dilindungi (redirect ke login)",
    dash.status === 307 || dash.status === 302,
    `status=${dash.status}`
  );
  check(
    "redirect /dashboard menuju /login",
    (dash.headers.get("location") ?? "").includes("/login"),
    String(dash.headers.get("location"))
  );

  const asset = await fetch(`${BASE}/landing/placeholder.svg`, {
    redirect: "manual",
  });
  check(
    "aset statis dapat diakses tanpa sesi (200)",
    asset.status === 200,
    `status=${asset.status}`
  );

  const publicStats = await fetch(`${BASE}/api/public/stats`, {
    redirect: "manual",
  });
  check(
    "endpoint statistik publik dapat diakses (200)",
    publicStats.status === 200,
    `status=${publicStats.status}`
  );
  const publicStatsBody = await publicStats.json();
  check(
    "statistik publik hanya berisi angka agregat (tanpa data pengguna)",
    !("users" in publicStatsBody) && !("username" in publicStatsBody),
    Object.keys(publicStatsBody).join(",")
  );

  console.log(`\n=== Ringkasan: ${passed} lulus, ${failed} gagal ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
