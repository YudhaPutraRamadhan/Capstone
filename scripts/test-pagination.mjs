#!/usr/bin/env node
/**
 * Uji paginasi server-side dan filtering pada /api/projects.
 *
 * Cara pakai: node scripts/test-pagination.mjs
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

async function main() {
  console.log(`\n=== Uji paginasi @ ${BASE} ===\n`);

  const login = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "superadmin", password: "admin123" }),
  });
  const cookie = (login.headers.getSetCookie?.() ?? [])
    .find((c) => c.startsWith("dpupkp_session="))
    ?.split(";")[0];

  if (!cookie) {
    console.error("Gagal login — server mungkin belum berjalan.");
    process.exit(1);
  }

  console.log("[1] Paginasi dasar");
  const page1 = await (
    await fetch(`${BASE}/api/projects?page=1&limit=5`, { headers: { Cookie: cookie } })
  ).json();

  check("respons berbentuk objek dengan `data`", Array.isArray(page1.data));
  check("page 1 mengembalikan tepat 5 baris", page1.data?.length === 5, `len=${page1.data?.length}`);
  check("metadata paginasi tersedia", !!page1.pagination, JSON.stringify(page1.pagination));
  check(
    "total = jumlah seluruh data",
    page1.pagination?.total >= 12,
    `total=${page1.pagination?.total}`
  );
  check(
    "total_pages dihitung dengan benar",
    page1.pagination?.total_pages === Math.ceil(page1.pagination.total / 5),
    `total_pages=${page1.pagination?.total_pages}`
  );

  const page2 = await (
    await fetch(`${BASE}/api/projects?page=2&limit=5`, { headers: { Cookie: cookie } })
  ).json();

  check("page 2 mengembalikan tepat 5 baris", page2.data?.length === 5, `len=${page2.data?.length}`);

  const ids1 = page1.data.map((p) => p.id);
  const ids2 = page2.data.map((p) => p.id);
  const overlap = ids1.filter((id) => ids2.includes(id));
  check("halaman 1 dan 2 tidak beririsan", overlap.length === 0, `irisan: ${overlap}`);

  console.log("\n[2] Halaman terakhir & di luar jangkauan");
  const last = await (
    await fetch(`${BASE}/api/projects?page=3&limit=5`, { headers: { Cookie: cookie } })
  ).json();
  check(
    "halaman terakhir berisi sisa data",
    last.data?.length === (last.pagination.total % 5 || 5),
    `len=${last.data?.length}`
  );

  const beyond = await (
    await fetch(`${BASE}/api/projects?page=99&limit=5`, { headers: { Cookie: cookie } })
  ).json();
  check("halaman di luar jangkauan diklem ke halaman terakhir", beyond.pagination?.page === beyond.pagination?.total_pages, `page=${beyond.pagination?.page}`);
  check("halaman di luar jangkauan tidak error", Array.isArray(beyond.data));

  console.log("\n[3] Filter tetap bekerja bersama paginasi");
  const filtered = await (
    await fetch(`${BASE}/api/projects?division_id=1&page=1&limit=50`, {
      headers: { Cookie: cookie },
    })
  ).json();
  check(
    "filter division_id honoured",
    filtered.data?.every((p) => p.division_id === 1),
    `divisi unik: ${[...new Set(filtered.data.map((p) => p.division_id))].join(",")}`
  );

  const searched = await (
    await fetch(`${BASE}/api/projects?search=Malioboro&page=1&limit=50`, {
      headers: { Cookie: cookie },
    })
  ).json();
  check(
    "pencarian kata kunci honoured",
    searched.data?.length > 0 &&
      searched.data.every((p) =>
        [
          p.nama_proyek,
          p.kode_arsip,
          p.program,
          p.kegiatan,
          p.sub_kegiatan,
          p.lokasi,
          p.deskripsi_singkat,
        ]
          .filter(Boolean)
          .some((v) => v.toLowerCase().includes("malioboro"))
      ),
    `jumlah=${searched.data?.length}`
  );

  const statusFilter = await (
    await fetch(`${BASE}/api/projects?status=lengkap&page=1&limit=50`, {
      headers: { Cookie: cookie },
    })
  ).json();
  check(
    "filter status 'lengkap' hanya mengembalikan proyek lengkap",
    statusFilter.data?.every(
      (p) =>
        p.file_spk && p.file_spmk && p.file_ba && p.file_spektek && p.file_rab && p.file_asb_drawing
    ),
    `jumlah=${statusFilter.data?.length}`
  );

  console.log("\n[4] Kompatibilitas");
  const noParams = await (
    await fetch(`${BASE}/api/projects`, { headers: { Cookie: cookie } })
  ).json();
  check(
    "tanpa parameter paginasi tetap mengembalikan array (kompatibel)",
    Array.isArray(noParams),
    typeof noParams
  );

  const limitCap = await (
    await fetch(`${BASE}/api/projects?page=1&limit=9999`, { headers: { Cookie: cookie } })
  ).json();
  check("limit dibatasi maksimum 100", limitCap.pagination?.limit === 100, `limit=${limitCap.pagination?.limit}`);

  console.log(`\n=== Ringkasan: ${passed} lulus, ${failed} gagal ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
