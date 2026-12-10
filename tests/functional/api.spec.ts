import { expect, test, type APIRequestContext } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { access, readFile, rename } from "node:fs/promises";
import { basename, join } from "node:path";
import ExcelJS from "exceljs";
import pg from "pg";
import type { ArchiveClassification, ProjectDataWithDivision } from "@/types";
import type { PublicProjectItem } from "@/app/api/public/projects/route";
import { fixturePdf } from "../../scripts/lib/fixture-pdf.mjs";
import { processPendingUploadCleanup } from "../../src/lib/archive-cleanup.mjs";
import { archiveInput, authState, json, origin } from "./fixtures";

type Paginated = { data: ProjectDataWithDivision[]; pagination: { page: number; limit: number; total: number; total_pages: number } };
type UserInput = { name: string; username: string; password: string; division_id: number | null; role_id: number };
const seedSda = 3;
const missingId = 99_999;

function userInput(overrides: Partial<UserInput> = {}): UserInput {
  return { name: "Ayu Pratama", username: `uji_${randomBytes(4).toString("hex")}`, password: "uji845", division_id: 1, role_id: 2, ...overrides };
}

const upload = (request: APIRequestContext, name: string, buffer: Buffer, docType?: string) => request.post("/api/upload", {
  headers: origin(),
  multipart: { file: { name, mimeType: "application/octet-stream", buffer }, ...(docType ? { doc_type: docType } : {}) },
});

test.describe("API Super Admin", () => {
  test.use({ storageState: authState("admin") });

  test("FT-18 sampai FT-22 paginasi, batas halaman, dan respons lama", async ({ request }) => {
    const pageOf = async (page: number, limit: number) => json<Paginated>(await request.get("/api/projects", { params: { page, limit } }));
    const first = await pageOf(1, 5);
    const second = await pageOf(2, 5);
    expect(first.pagination).toMatchObject({ page: 1, limit: 5, total: expect.any(Number), total_pages: expect.any(Number) });
    expect(first.data).toHaveLength(5);
    expect(second.data).toHaveLength(5);
    expect(first.data.map(({ id }) => id).filter((id) => second.data.some((item) => item.id === id))).toEqual([]);
    const beyondEnd = await pageOf(99, 5);
    expect(beyondEnd.pagination.page).toBe(first.pagination.total_pages);
    expect(beyondEnd.data).not.toHaveLength(0);
    expect((await pageOf(1, 9999)).pagination.limit).toBe(100);
    const legacy = await json<ProjectDataWithDivision[]>(await request.get("/api/projects"));
    expect(Array.isArray(legacy)).toBe(true);
    expect(legacy).toHaveLength(first.pagination.total);
  });

  for (const [id, fields, message] of [
    ["FT-26", { nama_proyek: "" }, /Nama proyek wajib diisi/],
    ["FT-27", { kode_klasifikasi_arsip: "" }, /Kode klasifikasi arsip wajib dipilih/],
  ] as const) {
    test(`${id} menolak arsip dengan isian tidak valid`, async ({ request }) => {
      const invalid = await request.post("/api/projects", { headers: origin(), data: { ...archiveInput(2), ...fields } });
      expect((await json<{ error: string }>(invalid, 400)).error).toMatch(message);
    });
  }

  test("FT-28 tambah dan edit arsip hanya menerima tahun anggaran 2000–2100", async ({ request }) => {
    const post = (tahun: unknown) => request.post("/api/projects", {
      headers: origin(), data: { ...archiveInput(2), tahun },
    });
    const { project } = await json<{ project: ProjectDataWithDivision }>(await post(2000), 201);
    expect(project.tahun).toBe(2000);

    const put = (tahun: unknown) => request.put(`/api/projects/${project.id}`, {
      headers: origin(), data: { version: project.version, tahun },
    });
    for (const invalid of [1999, 2101, 2026.5, "2026abc", "2026.0", "2e3", "", null]) {
      for (const response of [await post(invalid), await put(invalid)]) {
        expect((await json<{ error: string }>(response, 400)).error).toContain("2000–2100");
      }
    }
    const { project: updated } = await json<{ project: ProjectDataWithDivision }>(await put("2100"));
    expect(updated.tahun).toBe(2100);

    const { projects } = await json<{ projects: PublicProjectItem[] }>(
      await request.get("/api/public/projects", { params: { tahun: "2100" } }),
    );
    expect(projects).toEqual(expect.arrayContaining([expect.objectContaining({ id: project.id, tahun: 2100 })]));
  });

  test("klasifikasi arsip mengikuti katalog Perwal tanpa membatasi pemakaian ulang", async ({ request }) => {
    const matches = await json<ArchiveClassification[]>(await request.get("/api/archive-classifications", {
      params: { q: "pembangunan jalan" },
    }));
    expect(matches).toContainEqual({ code: "600.1.8", title: "Pembangunan Jalan", source_page: 96 });
    for (const [code, title] of [
      ["600.1.8.3", "Pengelolaan Gedometrik, Perkerasan, dan Drainage"],
      ["600.1.10", "Pengelolaan Jembatan"],
    ]) {
      const exactMatches = await json<ArchiveClassification[]>(await request.get("/api/archive-classifications", {
        params: { q: code },
      }));
      expect(exactMatches[0]).toEqual({ code, title, source_page: 96 });
    }

    const post = (data: ReturnType<typeof archiveInput> | Omit<ReturnType<typeof archiveInput>, "kode_klasifikasi_arsip">) =>
      request.post("/api/projects", { headers: origin(), data });
    const input = archiveInput(1);
    const { kode_klasifikasi_arsip, ...withoutClassification } = input;
    expect((await json<{ error: string }>(await post(withoutClassification), 400)).error).toMatch(/klasifikasi arsip wajib/i);
    expect((await json<{ error: string }>(await post({ ...input, kode_klasifikasi_arsip: "600.9999" }), 400)).error)
      .toMatch(/tidak tercantum/i);
    expect((await json<{ error: string }>(await post({ ...input, kode_klasifikasi_arsip: "600.1.08" }), 400)).error)
      .toMatch(/tidak tercantum/i);
    const { project: first } = await json<{ project: ProjectDataWithDivision }>(await post(input), 201);
    const { project: second } = await json<{ project: ProjectDataWithDivision }>(await post(archiveInput(1)), 201);
    expect(first.kode_klasifikasi_arsip).toBe(kode_klasifikasi_arsip);
    expect(second.kode_klasifikasi_arsip).toBe(kode_klasifikasi_arsip);
    expect(first.id).not.toBe(second.id);
    expect(first).not.toHaveProperty("kode_arsip");

    const route = `/api/projects/${first.id}`;
    const put = (code: string) => request.put(route, {
      headers: origin(), data: { version: first.version, kode_klasifikasi_arsip: code },
    });
    expect((await put("600.9999")).status()).toBe(400);
    const { project: updated } = await json<{ project: ProjectDataWithDivision }>(await put("000.3.2"));
    expect(updated).toMatchObject({ id: first.id, kode_klasifikasi_arsip: "000.3.2" });

    const catalog = await json<{ projects: PublicProjectItem[] }>(
      await request.get("/api/public/projects", { params: { search: "000.3.2" } }),
    );
    expect(catalog.projects).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: first.id, kode_klasifikasi_arsip: "000.3.2" }),
    ]));
    expect(catalog.projects.find(({ id }) => id === first.id)).not.toHaveProperty("kode_arsip");
  });

  test("FT-32 dan FT-35 menolak edit atau hapus proyek yang tidak ditemukan", async ({ request }) => {
    const route = `/api/projects/${missingId}`;
    const update = await request.put(route, { headers: origin(), data: { version: 1, nama_proyek: "Perawatan Jalan Kota" } });
    const remove = await request.delete(route, { headers: origin(), data: { version: 1 } });
    expect((await json<{ error: string }>(update, 404)).error).toMatch(/tidak ditemukan/i);
    expect((await json<{ error: string }>(remove, 404)).error).toMatch(/tidak ditemukan/i);
  });

  test("FT-37 menerima XLSX, DOCX, serta DWG pada jenis dokumen yang tepat", async ({ request }) => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet("RAB Uji").addRow(["Pekerjaan", "Biaya"]);
    const xlsx = Buffer.from(await workbook.xlsx.writeBuffer() as ArrayBuffer);
    const docx = await readFile(join(process.cwd(), "tests", "functional", "files", "fixture.docx"));
    // Upload validation checks the DWG signature. This fixture is for that contract only.
    const dwg = Buffer.from("AC1027\0\0fixture");
    for (const [name, data, docType] of [["anggaran.xlsx", xlsx, "rab"], ["spesifikasi.docx", docx, "spektek"], ["gambar.dwg", dwg, "asb_drawing"]] as const) {
      await test.step(name, async () => {
        const result = await json<{ filePath: string }>(await upload(request, name, data, docType));
        expect(result.filePath).toMatch(/^\/docs\//);
        expect(await readFile(join(process.env.UPLOAD_DIR!, result.filePath.split("/").at(-1)!))).toEqual(data);
      });
    }
  });

  test("FT-38 dan FT-39 menolak ekstensi yang tidak diizinkan serta berkas kosong", async ({ request }) => {
    const unsupported = await upload(request, "fixture.html", Buffer.from("<p>Fixture</p>"));
    const empty = await upload(request, "kosong.pdf", Buffer.alloc(0));
    expect((await json<{ error: string }>(unsupported, 400)).error).toMatch(/format berkas tidak diizinkan/i);
    expect((await json<{ error: string }>(empty, 400)).error).toMatch(/tidak boleh kosong/i);
  });

  test("FT-42 menampilkan daftar akun tanpa kolom kata sandi", async ({ request }) => {
    const response = await request.get("/api/users");
    expect(response.status()).toBe(200);
    const payload = await response.json();
    const users = Array.isArray(payload) ? payload : payload.users;
    expect(users).toEqual(expect.arrayContaining([expect.objectContaining({ username: "bidang_binamarga" })]));
    expect(users.some((user: Record<string, unknown>) => Object.hasOwn(user, "password"))).toBe(false);
  });

  test("FT-44 dan FT-45 membuat akun dengan hash bcrypt dan menolak username duplikat", async ({ request }) => {
    const data = userInput();
    const response = await request.post("/api/users", { headers: origin(), data });
    const { user } = await json<{ user: { id: number; username: string } }>(response, 201);
    expect(user.username).toBe(data.username);
    const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
    try {
      await db.connect();
      const result = await db.query("SELECT password, must_change_password FROM users WHERE id = $1", [user.id]);
      expect(result.rows).toEqual([expect.objectContaining({ password: expect.stringMatching(/^\$2b\$10\$/), must_change_password: true })]);
    } finally {
      await db.end();
    }
    const duplicate = await request.post("/api/users", { headers: origin(), data });
    expect((await json<{ error: string }>(duplicate, 400)).error).toMatch(/username sudah digunakan/i);
  });

  test("FT-46 dan FT-47 menolak password lima karakter dan staf tanpa bidang", async ({ request }) => {
    const short = await request.post("/api/users", { headers: origin(), data: userInput({ password: "uji12" }) });
    const missing = await request.post("/api/users", { headers: origin(), data: userInput({ division_id: null }) });
    expect((await json<{ error: string }>(short, 400)).error).toMatch(/minimal 6 karakter/i);
    expect((await json<{ error: string }>(missing, 400)).error).toMatch(/wajib diasosiasikan/i);
  });

  test("FT-51 mencatat login Super Admin di log aktivitas", async ({ request }) => {
    const { logs } = await json<{ logs: object[] }>(await request.get("/api/activity-logs", { params: { action: "LOGIN" } }));
    expect(logs).toEqual(expect.arrayContaining([expect.objectContaining({ user_id: 1, action: "LOGIN", created_at: expect.any(String) })]));
  });

  test("mutasi akun dan aspirasi mencatat aktor serta target tanpa isi pribadi", async ({ request }) => {
    const { user } = await json<{ user: { id: number } }>(
      await request.post("/api/users", { headers: origin(), data: userInput() }), 201,
    );
    const password = "fixture-reset-2026";
    const accountUrl = `/api/users/${user.id}`;
    await json(await request.put(accountUrl, { headers: origin(), data: { name: "Ayu Pengujian", password } }));
    await json(await request.delete(accountUrl, { headers: origin() }));

    const message = "Usulan perawatan trotoar untuk pemeriksaan audit.";
    const { id } = await json<{ id: number }>(await request.post("/api/public/feedback", {
      headers: origin(), data: { pesan: message },
    }), 201);
    const feedbackUrl = `/api/feedbacks/${id}`;
    await json(await request.patch(feedbackUrl, { headers: origin(), data: { status: "dibaca" } }));
    await json(await request.delete(feedbackUrl, { headers: origin() }));

    for (const [type, target, actions] of [
      ["USER", user.id, ["CREATE_USER", "UPDATE_USER", "RESET_USER_PASSWORD", "DELETE_USER"]],
      ["FEEDBACK", id, ["UPDATE_FEEDBACK", "DELETE_FEEDBACK"]],
    ] as const) {
      for (const action of actions) {
        const { logs } = await json<{ logs: { description: string }[] }>(
          await request.get("/api/activity-logs", { params: { action } }),
        );
        expect(logs).toEqual(expect.arrayContaining([expect.objectContaining({
          user_id: 1, entity_type: type, entity_id: String(target), action,
        })]));
        expect(logs.map((log) => log.description).join("\n")).not.toContain(password);
        expect(logs.map((log) => log.description).join("\n")).not.toContain(message);
      }
    }
  });

  test("unggahan sementara dapat dipratinjau lalu dibersihkan setelah kedaluwarsa", async ({ request }) => {
    const spk = await json<{ filePath: string; uploadReceipt: string }>(await upload(request, "spk-sementara.pdf", fixturePdf(), "spk"));
    const filename = basename(spk.filePath);
    const headers = { "X-Upload-Receipt": spk.uploadReceipt };
    expect((await request.get(spk.filePath, { headers })).status()).toBe(200);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    try {
      const { rowCount } = await pool.query(
        "UPDATE archive_pending_uploads SET expires_at = now() - INTERVAL '1 second' WHERE filename = $1 AND ready",
        [filename],
      );
      expect(rowCount).toBe(1);
      expect((await request.get(spk.filePath, { headers })).status()).toBe(404);
      const create = await request.post("/api/projects", { headers: origin(), data: {
        ...archiveInput(1), file_spk: spk.filePath, uploadReceipts: { file_spk: spk.uploadReceipt },
      } });
      expect(create.status()).toBe(409);
      await processPendingUploadCleanup(pool, process.env.UPLOAD_DIR!);
      await expect(access(join(process.env.UPLOAD_DIR!, filename))).rejects.toMatchObject({ code: "ENOENT" });
      expect((await pool.query("SELECT 1 FROM archive_pending_uploads WHERE filename = $1", [filename])).rowCount).toBe(0);
    } finally {
      await pool.end();
    }
  });

  test("kuota akun menolak unggahan baru sebelum penyimpanan", async ({ request }) => {
    const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
    const ids = Array.from({ length: 8 }, () => randomUUID());
    try {
      await db.connect();
      await db.query(`INSERT INTO archive_pending_uploads (id, uploader_id, size_bytes, expires_at)
        SELECT id, 1, 1073741824, now() + INTERVAL '1 hour' FROM unnest($1::uuid[]) AS ids(id)`, [ids]);
      const response = await upload(request, "spk-kuota.pdf", fixturePdf(), "spk");
      expect((await json<{ error: string }>(response, 429)).error).toContain("Kuota unggahan sementara akun penuh");
    } finally {
      await db.query("DELETE FROM archive_pending_uploads WHERE id = ANY($1::uuid[])", [ids]);
      await db.end();
    }
  });

  test("FT-59 Super Admin boleh menyimpan arsip dengan lampiran wajib yang belum lengkap", async ({ request }) => {
    const spk = await json<{ filePath: string; uploadReceipt: string }>(await upload(request, "admin-spk.pdf", fixturePdf(), "spk"));
    const create = await request.post("/api/projects", { headers: origin(), data: {
      ...archiveInput(1), file_spk: spk.filePath, uploadReceipts: { file_spk: spk.uploadReceipt },
    } });
    const { project } = await json<{ project: ProjectDataWithDivision }>(create, 201);
    expect(project).toMatchObject({ file_spk: spk.filePath, file_spmk: null, file_ba: null });

    const update = await request.put(`/api/projects/${project.id}`, { headers: origin(), data: { version: project.version, file_spk: null } });
    const saved = await json<{ project: ProjectDataWithDivision }>(update);
    expect(saved.project).toMatchObject({ file_spk: null, file_spmk: null, file_ba: null, version: project.version + 1 });
  });
});

test.describe("API staf", () => {
  test.use({ storageState: authState("staff") });

  test("FT-25 dan FT-31 menolak tambah dan ubah arsip lintas bidang", async ({ request }) => {
    const create = await request.post("/api/projects", { headers: origin(), data: archiveInput(2) });
    expect((await json<{ error: string }>(create, 403)).error).toMatch(/divisi Anda sendiri/i);
    const item = await json<ProjectDataWithDivision>(await request.get(`/api/projects/${seedSda}`));
    expect(item.division_id).toBe(2);
    const edit = await request.put(`/api/projects/${item.id}`, { headers: origin(), data: { version: item.version, nama_proyek: "Peningkatan Saluran Kota" } });
    expect(edit.status()).toBe(403);
  });

  test("FT-34 dan FT-43 menolak hapus arsip dan akses daftar pengguna", async ({ request }) => {
    const item = await json<ProjectDataWithDivision>(await request.get("/api/projects/1"));
    const remove = await request.delete("/api/projects/1", { headers: origin(), data: { version: item.version } });
    expect(remove.status()).toBe(403);
    expect((await request.get("/api/users")).status()).toBe(403);
  });

  test("FT-57 API menolak arsip staf dengan SPK dan SPMK tanpa Berita Acara", async ({ request }) => {
    const seed = await json<ProjectDataWithDivision>(await request.get("/api/projects/1"));
    const input = archiveInput(1, "Pemeliharaan Jalan Uji Lampiran Wajib");
    const response = await request.post("/api/projects", { headers: origin(), data: {
      ...input, file_spk: seed.file_spk, file_spmk: seed.file_spmk,
    } });
    expect((await json<{ error: string }>(response, 400)).error).toMatch(/^Berkas wajib belum tersedia: Berita Acara\./);
    const list = await json<Paginated>(await request.get("/api/projects", { params: { search: input.nama_proyek, page: 1, limit: 5 } }));
    expect(list.data).toHaveLength(0);
  });

  test("FT-58 API staf mempertahankan lampiran wajib pada edit dan memeriksa keberadaan berkas", async ({ request }) => {
    const seed = await json<ProjectDataWithDivision>(await request.get("/api/projects/1"));
    const create = await request.post("/api/projects", { headers: origin(), data: {
      ...archiveInput(1), file_spk: seed.file_spk, file_spmk: seed.file_spmk, file_ba: seed.file_ba,
    } });
    const { project } = await json<{ project: ProjectDataWithDivision }>(create, 201);
    const route = `/api/projects/${project.id}`;
    const headers = origin();
    const remove = await request.put(route, { headers, data: { version: project.version, file_ba: null } });
    expect((await json<{ error: string }>(remove, 400)).error).toMatch(/^Berkas wajib belum tersedia: Berita Acara\./);

    const originalPath = join(process.env.UPLOAD_DIR!, basename(project.file_ba!));
    const heldPath = join(process.env.E2E_FIXTURE_DIR!, basename(project.file_ba!));
    await rename(originalPath, heldPath);
    try {
      const invalid = await request.put(route, { headers, data: { version: project.version, lokasi: "Jalan Kota Yogyakarta" } });
      expect((await json<{ error: string }>(invalid, 400)).error).toMatch(/^Berkas wajib belum tersedia: Berita Acara\./);
      const saved = await json<ProjectDataWithDivision>(await request.get(route));
      expect(saved).toMatchObject({ version: project.version, lokasi: project.lokasi, file_ba: project.file_ba });
    } finally {
      await rename(heldPath, originalPath);
    }

    const update = await request.put(route, { headers, data: { version: project.version, lokasi: "Jalan Kota Yogyakarta" } });
    const saved = await json<{ project: ProjectDataWithDivision }>(update);
    expect(saved.project).toMatchObject({
      lokasi: "Jalan Kota Yogyakarta", version: project.version + 1,
      file_spk: project.file_spk, file_spmk: project.file_spmk, file_ba: project.file_ba,
    });
  });
});
