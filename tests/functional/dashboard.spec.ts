import { expect, test, type Page } from "@playwright/test";
import type { ProjectDataWithDivision } from "@/types";
import { fixturePdf } from "../../scripts/lib/fixture-pdf.mjs";
import { archiveInput, authState, json, origin } from "./fixtures";

type ArchiveResponse = { project: ProjectDataWithDivision };
type Input = ReturnType<typeof archiveInput>;

function projectRequest(page: Page, method: string, pathname = "/api/projects", query?: Record<string, string>) {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === pathname && response.request().method() === method
      && Object.entries(query ?? {}).every(([key, value]) => url.searchParams.get(key) === value);
  });
}

async function showAllFixtureRows(page: Page) {
  const refreshed = projectRequest(page, "GET", "/api/projects", { limit: "50" });
  await page.locator('select:has(option[value="50"])').selectOption("50");
  expect((await refreshed).status()).toBe(200);
}

async function fillArchiveForm(page: Page, input: Input, staff = false) {
  await page.goto("/dashboard/tambah");
  await expect(page.getByLabel(/Nomor Registrasi Arsip/i)).toHaveCount(0);
  const division = page.getByLabel(/Bidang \/ Unit Kerja/);
  if (staff) {
    await expect(division).toBeDisabled();
    await expect(division).toHaveValue(String(input.division_id));
  } else {
    await expect(division).toBeEnabled();
    await division.selectOption(String(input.division_id));
  }
  await page.getByRole("textbox", { name: "Tahun Anggaran" }).fill(String(input.tahun));
  await page.getByRole("searchbox", { name: "Cari kode atau uraian klasifikasi" }).fill(input.kode_klasifikasi_arsip);
  await page.getByLabel(/^Kode Klasifikasi Arsip/).selectOption(input.kode_klasifikasi_arsip);
  for (const [label, value] of [
    [/Nama Pekerjaan/, input.nama_proyek],
    [/Lokasi Pelaksanaan/, input.lokasi], [/Nilai Proyek/, String(input.nilai_proyek)],
    [/^Program/, input.program], [/^Kegiatan/, input.kegiatan], [/Sub Kegiatan/, input.sub_kegiatan],
    [/Deskripsi Singkat/, input.deskripsi_singkat],
  ] as const) {
    await page.getByLabel(label).fill(value);
  }
}

async function attachPdf(page: Page, type: string) {
  await page.getByLabel(`Pilih Berkas ${type}`, { exact: true }).setInputFiles({
    name: `fixture-${type}.pdf`, mimeType: "application/pdf", buffer: fixturePdf(),
  });
}

async function addArchive(page: Page, input: Input, staff = false) {
  await fillArchiveForm(page, input, staff);
  if (staff) {
    for (const type of ["SPK", "SPMK", "BA"]) await attachPdf(page, type);
  }
  const saved = projectRequest(page, "POST");
  await page.getByRole("button", { name: "Simpan Arsip Proyek" }).click();
  const { project } = await json<ArchiveResponse>(await saved, 201);
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(project).toMatchObject({
    kode_klasifikasi_arsip: input.kode_klasifikasi_arsip, division_id: input.division_id, tahun: input.tahun,
  });
  return project;
}

async function createArchiveViaApi(page: Page, input: Input) {
  const result = await page.request.post("/api/projects", { headers: origin(), data: input });
  return (await json<ArchiveResponse>(result, 201)).project;
}

async function editArchive(page: Page, id: number, name: string, tahun: number) {
  await page.goto(`/dashboard/${id}/edit`);
  await expect(page.getByLabel(/Nomor Registrasi Arsip/i)).toHaveCount(0);
  const classification = page.getByLabel(/^Kode Klasifikasi Arsip/);
  const search = page.getByRole("searchbox", { name: "Cari kode atau uraian klasifikasi" });
  const selectedCode = await classification.inputValue();
  await expect(search).toHaveValue(selectedCode);
  await classification.selectOption({ label: "Kosongkan pilihan kode" });
  await expect(classification).toHaveValue("");
  await expect(search).toHaveValue("");
  await expect(classification).toHaveJSProperty("required", true);
  await search.fill(selectedCode);
  await classification.selectOption(selectedCode);
  await page.getByLabel(/Nama Pekerjaan/).fill(name);
  await page.getByRole("textbox", { name: "Tahun Anggaran" }).fill(String(tahun));
  const saved = projectRequest(page, "PUT", `/api/projects/${id}`);
  await page.getByRole("button", { name: "Simpan Perubahan" }).click();
  expect((await saved).status()).toBe(200);
  await expect(page).toHaveURL(new RegExp(`/dashboard/${id}$`));
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  const project = await json<ProjectDataWithDivision>(await page.request.get(`/api/projects/${id}`));
  expect(project.tahun).toBe(tahun);
}

test.describe("dashboard Super Admin", () => {
  test.use({ storageState: authState("admin") });

  test("FT-09 ringkasan Super Admin muncul di atas daftar arsip", async ({ page }) => {
    await page.goto("/dashboard");
    const summary = page.getByRole("region", { name: "Ringkasan Arsip Proyek" });
    await expect(summary.getByText("Total arsip", { exact: true })).toBeVisible();
    await expect(summary.getByText("Arsip belum lengkap", { exact: true })).toBeVisible();
    const summaryBox = await summary.boundingBox();
    const tableBox = await page.getByRole("heading", { name: "Daftar Arsip" }).boundingBox();
    expect(summaryBox!.y).toBeLessThan(tableBox!.y);
  });

  test("FT-12 sampai FT-17 pencarian, filter gabungan, dan reset", async ({ page }) => {
    await page.goto("/dashboard");
    const rows = page.getByRole("table").locator("tbody tr");
    const year = page.getByLabel("Filter tahun anggaran");
    const division = page.getByLabel("Filter bidang atau UPT");
    const status = page.getByLabel("Filter status berkas");
    const search = page.getByLabel("Cari arsip dashboard");
    const reset = page.getByRole("button", { name: "Reset filter" });
    const malioboro = rows.filter({ hasText: "Peningkatan Struktur Aspal dan Trotoar Jalan Malioboro" });
    await showAllFixtureRows(page);
    await expect(malioboro).toBeVisible();
    const initialCount = await rows.count();

    await test.step("FT-12 cari arsip berdasarkan kode", async () => {
      await search.fill("600.1.8.3");
      await expect(rows).toHaveCount(1);
      await expect(malioboro).toBeVisible();
      await reset.click();
    });
    await test.step("FT-13 filter tahun", async () => {
      await year.selectOption("2025");
      await expect(rows.filter({ hasText: "Konservasi Bangunan Warisan Budaya Balai Pertemuan" })).toBeVisible();
      await expect(malioboro).toHaveCount(0);
      await reset.click();
    });
    await test.step("FT-14 filter bidang", async () => {
      await division.selectOption("2");
      await expect(rows.filter({ hasText: "Pembangunan Saluran Drainase U-Ditch Tertutup Kotabaru" })).toBeVisible();
      await expect(malioboro).toHaveCount(0);
      await reset.click();
    });
    await test.step("FT-15 tampilkan arsip dengan enam lampiran", async () => {
      const response = projectRequest(page, "GET", "/api/projects", { status: "lengkap" });
      await status.selectOption("lengkap");
      const data = await json<{ data: ProjectDataWithDivision[] }>(await response);
      expect(data.data.length).toBeGreaterThan(0);
      await expect(rows).toHaveCount(data.data.length);
      await expect(rows.getByText("Lengkap", { exact: true }).filter({ visible: true })).toHaveCount(data.data.length);
      await reset.click();
    });
    await test.step("FT-16 gabungkan tahun dengan Bina Marga", async () => {
      await year.selectOption("2026");
      await division.selectOption("1");
      await expect(malioboro).toBeVisible();
      await expect(rows.filter({ hasText: "Pembangunan Saluran Drainase U-Ditch Tertutup Kotabaru" })).toHaveCount(0);
      await expect(rows.filter({ hasText: "Pemeliharaan Struktur Gelagar Baja Jembatan Sayidan" })).toHaveCount(0);
    });
    await test.step("FT-17 reset mengembalikan tabel ke semua arsip", async () => {
      await reset.click();
      await expect(year).toHaveValue("");
      await expect(division).toHaveValue("");
      await expect(status).toHaveValue("");
      await expect(search).toHaveValue("");
      await expect(rows).toHaveCount(initialCount);
    });
  });

  test("FT-23 dan FT-52 tambah arsip lintas bidang dan temukan catatannya di log", async ({ page }) => {
    const input = { ...archiveInput(2, "Peningkatan Saluran Air Percontohan"), tahun: 2100 };
    const project = await addArchive(page, input);
    const response = await page.request.get("/api/activity-logs", { params: { action: "CREATE_PROJECT", search: project.nama_proyek } });
    const { logs } = await json<{ logs: { description: string }[] }>(response);
    expect(logs).toEqual([expect.objectContaining({ description: expect.stringContaining(project.nama_proyek) })]);
    expect(logs[0].description).toContain(input.kode_klasifikasi_arsip);
  });

  test("kolom Tahun Anggaran menolak huruf dan tahun di luar rentang", async ({ page }) => {
    await fillArchiveForm(page, archiveInput(2));
    const year = page.getByRole("textbox", { name: "Tahun Anggaran" });
    await year.fill("20");
    await year.press("a");
    await expect(year).toHaveValue("20");

    await year.fill("2101");
    await page.getByRole("button", { name: "Simpan Arsip Proyek" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("2000–2100");
    await expect(page).toHaveURL(/\/dashboard\/tambah$/);
  });

  test("pilihan klasifikasi otomatis mengisi kode dan form dapat dibersihkan", async ({ page }) => {
    await page.goto("/dashboard/tambah");
    const search = page.getByRole("searchbox", { name: "Cari kode atau uraian klasifikasi" });
    const classification = page.getByLabel(/^Kode Klasifikasi Arsip/);
    const year = page.getByRole("textbox", { name: "Tahun Anggaran" });
    const originalYear = await year.inputValue();
    const division = page.getByLabel(/Bidang \/ Unit Kerja/);
    const name = page.getByLabel(/Nama Pekerjaan/);
    const description = page.getByLabel(/Deskripsi Singkat/);
    const clear = page.getByRole("button", { name: "Bersihkan Form" });
    const dialog = page.getByRole("dialog", { name: "Bersihkan isian arsip?" });

    await expect(search).toHaveValue("");
    await classification.selectOption("600.1.2");
    await expect(search).toHaveValue("600.1.2");
    await search.fill("Pengelolaan Jembatan");
    await classification.selectOption("600.1.10");
    await expect(search).toHaveValue("600.1.10");

    await name.fill("Perbaikan Jalan Lingkungan");
    await classification.selectOption({ label: "Kosongkan pilihan kode" });
    await expect(classification).toHaveValue("");
    await expect(search).toHaveValue("");
    await expect(name).toHaveValue("Perbaikan Jalan Lingkungan");
    await classification.selectOption("600.1.2");

    await search.fill("pencarian lain");
    await year.fill("2100");
    await division.selectOption("2");
    await description.fill("Rencana pekerjaan tahap pertama.");
    await attachPdf(page, "SPK");
    await attachPdf(page, "RAB");
    await clear.click();
    await dialog.getByRole("button", { name: "Kembali ke Form" }).click();
    await expect(name).toHaveValue("Perbaikan Jalan Lingkungan");
    await expect(page.getByText("fixture-SPK.pdf")).toBeVisible();

    await clear.click();
    await dialog.getByRole("button", { name: "Ya, bersihkan" }).click();
    for (const field of [search, classification, division, name, description]) {
      await expect(field).toHaveValue("");
    }
    await expect(year).toHaveValue(originalYear);
    await expect(page.getByText("fixture-SPK.pdf")).toHaveCount(0);
    await expect(page.getByText("fixture-RAB.pdf")).toHaveCount(0);
    await attachPdf(page, "SPK");
    await expect(page.getByText("fixture-SPK.pdf")).toBeVisible();
  });

  test("FT-29 Super Admin mengubah proyek bidang lain", async ({ page }) => {
    const project = await createArchiveViaApi(page, archiveInput(2));
    await editArchive(page, project.id, "Perbaikan Saluran Lingkungan", 2000);
  });

  test("FT-33 dan FT-53 pindahkan arsip ke kotak sampah lalu pulihkan", async ({ page }) => {
    const project = await createArchiveViaApi(page, archiveInput(1, "Perawatan Jalan Uji Pulihkan Arsip"));
    await page.goto("/dashboard");
    const row = page.getByRole("row").filter({ hasText: project.nama_proyek });
    await page.getByLabel("Cari arsip dashboard").fill(project.nama_proyek);
    await row.getByRole("button", { name: /Hapus Data/ }).click();
    const remove = page.getByRole("dialog", { name: "Pindahkan Arsip ke Kotak Sampah" });
    await remove.getByLabel(/Alasan Pemindahan/).fill("Pemeriksaan pemulihan arsip fixture");
    await remove.getByRole("button", { name: "Pindahkan ke Kotak Sampah" }).click();
    await expect(row).toHaveCount(0);
    await page.getByRole("button", { name: "Sampah", exact: true }).click();
    await expect(row).toBeVisible();
    const trashed = await json<ProjectDataWithDivision>(await page.request.get(`/api/projects/${project.id}?trash=true`));
    expect(trashed).toMatchObject({ is_deleted: true, deleted_at: expect.any(String) });
    await row.getByRole("button", { name: "Pulihkan", exact: true }).click();
    await page.getByRole("button", { name: "Ya, Pulihkan Arsip" }).click();
    await expect(row).toHaveCount(0);
    await page.getByRole("button", { name: "Aktif", exact: true }).click();
    await expect(row).toBeVisible();
    await expect(row.getByRole("button", { name: "Hapus Permanen" })).toHaveCount(0);
  });

  test("hapus dari detail bisa dipulihkan, hapus permanen hanya dari Sampah setelah konfirmasi", async ({ page }) => {
    const project = await createArchiveViaApi(page, archiveInput(1, "Perawatan Jalan Uji Hapus Permanen"));
    const endpoint = `/api/projects/${project.id}`;
    await page.goto(`/dashboard/${project.id}`);
    await expect(page.getByRole("button", { name: "Hapus Permanen" })).toHaveCount(0);
    const move = page.getByRole("button", { name: "Pindahkan ke Sampah", exact: true });
    await move.click();
    const soft = page.getByRole("dialog", { name: "Pindahkan Arsip ke Kotak Sampah" });
    await expect(soft).toContainText(project.nama_proyek);
    await expect(soft).toContainText("Super Admin dapat memulihkan arsip");
    await expect(soft).not.toContainText("tidak dapat dibatalkan");
    await soft.getByRole("button", { name: "Batal" }).click();
    await move.click();
    const removed = projectRequest(page, "DELETE", endpoint);
    await soft.getByRole("button", { name: "Pindahkan ke Kotak Sampah" }).click();
    const response = await removed;
    expect(response.status()).toBe(200);
    expect(new URL(response.url()).searchParams.has("permanent")).toBe(false);
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole("button", { name: "Sampah", exact: true }).click();
    const row = page.getByRole("row").filter({ hasText: project.nama_proyek });
    await row.getByRole("button", { name: project.nama_proyek }).click();
    const purge = { name: "Hapus Permanen", exact: true };
    await page.getByRole("dialog").getByRole("button", purge).click();
    const confirm = page.getByRole("dialog", { name: "Hapus Arsip Secara Permanen?" });
    await expect(confirm).toContainText(project.nama_proyek);
    await expect(confirm).toContainText("Tindakan ini tidak dapat dibatalkan");
    await expect(confirm.getByRole("button", { name: "Batal" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(confirm).toHaveCount(0);
    const trash = await json<ProjectDataWithDivision>(await page.request.get(`${endpoint}?trash=true`));
    expect(trash.is_deleted).toBe(true);
    await row.getByRole("button", purge).click();
    const deleted = projectRequest(page, "DELETE", endpoint, { permanent: "true" });
    await confirm.getByRole("button", { name: "Ya, Hapus Permanen" }).click();
    const result = await deleted;
    expect(result.status()).toBe(200);
    expect(result.request().postDataJSON()).toEqual({ version: trash.version });
    await expect(row).toHaveCount(0);
    expect((await page.request.get(`${endpoint}?trash=true`)).status()).toBe(404);
  });
});

test.describe("dashboard staf", () => {
  test.use({ storageState: authState("staff") });

  test("FT-10 dan FT-11 staf melihat identitas bidang dan metadata lintas bidang", async ({ page }) => {
    await page.goto("/dashboard");
    await showAllFixtureRows(page);
    await expect(page.getByText(/Arsip pekerjaan · Bidang Bina Marga/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ringkasan Arsip Proyek" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sampah", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Hapus Permanen" })).toHaveCount(0);
    await expect(page.getByRole("row").filter({ hasText: "Peningkatan Struktur Aspal dan Trotoar Jalan Malioboro" })).toBeVisible();
    const other = page.getByRole("row").filter({ hasText: "Pembangunan Saluran Drainase U-Ditch Tertutup Kotabaru" });
    await expect(other.getByText("Akses terbatas")).toBeVisible();
    await expect(other.getByRole("link", { name: "Ubah Data Proyek" })).toHaveCount(0);
  });

  test("FT-24, FT-36 dan FT-40 staf membuat arsip, mengunggah, dan mengunduh PDF", async ({ page }) => {
    const project = await addArchive(page, archiveInput(1, "Perawatan Jalan dan Jembatan Lingkungan"), true);
    expect(project.file_spk).toMatch(/^\/docs\/.+\.pdf$/);
    const download = await page.request.get(project.file_spk!);
    expect(download.status()).toBe(200);
    expect(download.headers()["content-disposition"]).toMatch(/^attachment/);
    expect(download.headers()["x-content-type-options"]).toBe("nosniff");
    expect(await download.body()).toEqual(fixturePdf());
  });

  test("FT-30 staf mengubah proyek milik bidang sendiri", async ({ page }) => {
    const project = await addArchive(page, archiveInput(1), true);
    await editArchive(page, project.id, "Pemeliharaan Jembatan Lingkungan", 2100);
  });

  test("FT-56 formulir staf meminta SPK, SPMK, dan Berita Acara sebelum menyimpan", async ({ page }) => {
    await fillArchiveForm(page, archiveInput(1), true);
    await attachPdf(page, "SPK");
    await page.getByRole("button", { name: "Simpan Arsip Proyek" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("SPMK, Berita Acara");
    await expect(page).toHaveURL(/\/dashboard\/tambah$/);

    await page.getByRole("button", { name: "Bersihkan Form" }).click();
    await page.getByRole("dialog", { name: "Bersihkan isian arsip?" })
      .getByRole("button", { name: "Ya, bersihkan" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    const division = page.getByLabel(/Bidang \/ Unit Kerja/);
    await expect(division).toBeDisabled();
    await expect(division).toHaveValue("1");
  });
});
