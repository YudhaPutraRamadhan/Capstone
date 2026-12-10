import { expect, request as apiRequest, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { authState, json, origin } from "./fixtures";

test("FT-41 pengunjung anonim tidak dapat mengunduh kontrak internal", async ({ request }) => {
  const response = await request.get("/docs/SPK_Malioboro_2026.pdf", { maxRedirects: 0 });
  if (response.status() === 401) return;
  expect([302, 303, 307, 308]).toContain(response.status());
  expect(response.headers().location).toMatch(/\/login(?:\?|$)/);
});

test("FT-48 dan FT-50 beranda publik menampilkan judul, login, dan aset", async ({ page }) => {
  expect((await page.goto("/"))?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Sistem Digitalisasi Arsip Pekerjaan" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Login Pegawai/ }).first()).toHaveAttribute("href", "/login");
  const image = await page.request.get("/landing/gambar_landingpage.jpg");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toMatch(/^image\/jpeg/);
});

test("FT-49 statistik publik memuat agregat yang konsisten", async ({ request }) => {
  const stats = await json<{
    total_arsip: number;
    total_divisi: number;
    dokumen_lengkap: number;
    dokumen_belum_lengkap: number;
    arsip_per_bidang: { division_name: string; code: string; count: number }[];
  }>(await request.get("/api/public/stats"));
  expect(stats.total_arsip).toBeGreaterThan(0);
  expect(stats.total_divisi).toBe(stats.arsip_per_bidang.length);
  expect(stats.total_arsip).toBe(stats.dokumen_lengkap + stats.dokumen_belum_lengkap);
  expect(stats.arsip_per_bidang[0]).toEqual({ division_name: expect.any(String), code: expect.any(String), count: expect.any(Number) });
  expect(stats).not.toHaveProperty("users");
});

test("buku tamu menerima pengisian ulang dengan batas dan menghitung satu kunjungan per jendela", async ({ request, baseURL }) => {
  type Visits = { total_kunjungan_tahunan: number; tren_kunjungan_tahunan: { total_akses: number }[] };
  const before = await json<Visits>(await request.get("/api/public/stats"));
  const admin = await apiRequest.newContext({ baseURL, storageState: authState("admin") });
  const first = await apiRequest.newContext({ baseURL });
  const second = await apiRequest.newContext({ baseURL });
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  // Emulates the connection header supplied by the office reverse proxy.
  const headers = { ...origin(), "X-Real-IP": "192.0.2.17" };
  const data = { nama: "Tamu Pengujian Kunjungan", domisili: "Tidak dicatat" };
  try {
    await db.connect();
    await db.query("INSERT INTO guest_books (nama, alamat, no_telp) VALUES ('Buku Tamu Lama', 'Tidak dicatat', '')");

    const responses = await Promise.all([first, second].map((visitor) => visitor.post("/api/public/guest-book", { headers, data })));
    for (const response of responses) {
      expect(response.status()).toBe(200);
      expect(response.headers()["set-cookie"]).toContain("HttpOnly");
    }
    expect((await first.post("/api/public/guest-book", { headers, data })).status()).toBe(200);
    expect(await json(await first.get("/api/public/guest-session"))).toEqual({ active: true });
    expect((await db.query("SELECT id FROM guest_books WHERE nama = $1", [data.nama])).rowCount).toBe(2);

    for (let count = 2; count < 10; count++) {
      expect((await first.delete("/api/public/guest-session", { headers })).status()).toBe(200);
      expect((await first.post("/api/public/guest-book", { headers, data })).status()).toBe(200);
    }
    await first.delete("/api/public/guest-session", { headers });
    const rateLimited = await first.post("/api/public/guest-book", { headers, data });
    expect(rateLimited.status()).toBe(429);
    expect(Number(rateLimited.headers()["retry-after"])).toBeGreaterThan(0);

    const { rows: [book] } = await db.query(
      `SELECT count(*)::int AS submissions, count(*) FILTER (WHERE counted_visit)::int AS visits
         FROM guest_books WHERE nama = $1 AND ip_address IS NULL AND user_agent IS NULL`, [data.nama],
    );
    expect(book).toEqual({ submissions: 10, visits: 1 });
    const publicStats = await json<Visits>(await request.get("/api/public/stats"));
    const dashboard = await json<Visits>(await admin.get("/api/stats"));
    expect(publicStats.total_kunjungan_tahunan).toBe(before.total_kunjungan_tahunan + 1);
    expect(dashboard.total_kunjungan_tahunan).toBe(publicStats.total_kunjungan_tahunan);
    expect(dashboard.tren_kunjungan_tahunan).toEqual(publicStats.tren_kunjungan_tahunan);
    expect(publicStats.tren_kunjungan_tahunan.reduce((sum, month) => sum + month.total_akses, 0))
      .toBe(publicStats.total_kunjungan_tahunan);

    const expired = await db.query("UPDATE guest_visit_windows SET expires_at = now() - interval '1 second' WHERE submissions = 10");
    expect(expired.rowCount).toBe(1);
    expect((await first.post("/api/public/guest-book", { headers, data })).status()).toBe(200);
    const next = await json<Visits>(await request.get("/api/public/stats"));
    expect(next.total_kunjungan_tahunan).toBe(publicStats.total_kunjungan_tahunan + 1);
  } finally {
    await Promise.all([first.dispose(), second.dispose(), admin.dispose(), db.end()]);
  }
});

test("FT-54 pengunjung membuka katalog, melihat rincian, dan mengunduh CSV hasil pencarian", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Lihat Arsip Publik", exact: true }).first().click();
  await expect(page).toHaveURL(/\/arsip(?:\?|$)/);
  const guestBook = page.getByRole("dialog", { name: "Buku Tamu Katalog" });
  await expect(guestBook).toBeVisible();
  await guestBook.getByRole("button", { name: "Buka katalog" }).click();
  await expect(guestBook).toHaveCount(0);
  await page.getByRole("textbox", { name: "Cari arsip publik" }).fill("600.1.8.3");
  await expect(page).toHaveURL((url) => url.searchParams.get("search") === "600.1.8.3");
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
  const match = page.getByRole("button", { name: /Peningkatan Struktur Aspal dan Trotoar Jalan Malioboro Tahap III/ });
  await match.click();
  const detail = page.getByRole("dialog");
  await expect(detail).toContainText("600.1.8.3");
  await expect(detail.getByText("Nomor registrasi arsip")).toHaveCount(0);
  await expect(detail.getByText(/Surat Perintah Kerja/).first()).toBeVisible();
  await expect(detail.locator('a[href^="/docs/"]')).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(detail).toHaveCount(0);
  await page.getByRole("button", { name: "Ekspor daftar" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Unduh CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.csv$/);
  const contents = await readFile(await file.path(), "utf8");
  expect(contents).toContain("600.1.8.3");
  expect(contents).not.toContain("Pembangunan Saluran Drainase U-Ditch Tertutup Kotabaru");
  expect(contents).not.toContain("SPK_Malioboro_2026.pdf");
});

test("FT-55 aspirasi dari beranda masuk ke Kotak Aspirasi", async ({ page, browser, baseURL }) => {
  const message = "Mohon perawatan trotoar di sekitar taman kota untuk pengujian fungsional.";
  await page.goto("/");
  await page.locator('#aspirasi-warga textarea[name="pesan"]').fill(message);
  await page.getByRole("button", { name: "Kirimkan Aspirasi" }).click();
  await expect(page.getByRole("heading", { name: "Aspirasi Berhasil Terkirim!" })).toBeVisible();

  const admin = await browser.newContext({ baseURL, storageState: authState("admin") });
  try {
    const inbox = await admin.newPage();
    await inbox.goto("/dashboard/aspirasi");
    await expect(inbox.getByText(message, { exact: true })).toBeVisible();
  } finally {
    await admin.close();
  }
});
