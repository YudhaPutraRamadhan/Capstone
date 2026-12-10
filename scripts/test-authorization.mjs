import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { writeFile, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "pg";
import ExcelJS from "exceljs";
import { apiFetch, archiveAttachmentPayload, cookieFrom, loginFixture, postJson } from "./test-auth-helpers.mjs";

// Never run role/state fixtures against the office's or Supabase's database.
const database = new URL(process.env.MIGRATION_DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(database.hostname));
assert.equal(database.pathname, "/dpupkp_test");
assert.ok(process.env.UPLOAD_DIR);
const db = new Client({ connectionString: database.toString() });
await db.connect();
const base = process.env.BASE_URL || "http://localhost:3000";
const admin = cookieFrom(await loginFixture(base));
const staffA = cookieFrom(await loginFixture(base, "bidang_binamarga"));
const staffB = cookieFrom(await loginFixture(base, "bidang_sda"));
const ids = new Set();
const users = new Set();
const pendingFiles = new Set();
let unknownRole;
let checks = 0;
function equal(actual, expected, label) { assert.equal(actual, expected, label); checks++; }
async function request(cookie, path, method = "GET", body, headers = {}) {
  const target = path.match(/^\/api\/projects\/(\d+)(?:\/restore|\?permanent=true)?$/);
  if (target && ["PUT", "DELETE", "POST"].includes(method) && body?.version === undefined) {
    // Set up a current client snapshot; stale-version behavior has its own HTTP test suite.
    const row = (await db.query("SELECT version FROM project_data WHERE id = $1", [Number(target[1])])).rows[0];
    body = { ...body, version: row?.version ?? 1 };
  }
  return apiFetch(base + path, { method, redirect: "manual", headers: {
    ...(cookie ? { Cookie: cookie } : {}), ...headers,
    ...(body === undefined ? {} : { "Content-Type": "application/json" }),
  }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
async function mutation(cookie, path, method, body, status) {
  const r = await request(cookie, path, method, body);
  const data = await r.json();
  equal(r.status, status, `${method} ${path}: ${JSON.stringify(data)}`);
  return data;
}
async function upload(cookie) {
  const body = new FormData();
  body.append("file", new Blob(["%PDF-1.4\nAuthorization fixture\n"]), "authorization.pdf");
  const r = await apiFetch(base + "/api/upload", { method: "POST", headers: { Cookie: cookie }, body });
  const data = await r.json();
  equal(r.status, 200, "Upload fixture");
  assert.ok(data.uploadReceipt);
  pendingFiles.add(basename(data.filePath));
  return data;
}
const code = () => "A" + randomBytes(4).toString("hex").toUpperCase();
const projectBody = (division = 1) => ({ kode_arsip: code(), kode_klasifikasi_arsip: "600.1.8", tahun: 2026, division_id: division,
  program: "Program Pembangunan", kegiatan: "Pemeliharaan Jalan", lokasi: "Yogyakarta",
  nilai_proyek: 15000000, nama_proyek: "Pemeliharaan Jalan Kota" });
async function create(division = 1, files = {}, cookie = admin) {
  const data = await mutation(cookie, "/api/projects", "POST", { ...projectBody(division),
    ...archiveAttachmentPayload(files),
  }, 201);
  ids.add(data.project.id);
  return data.project;
}
async function register() {
  const r = await postJson(base, "/api/auth/register", { name: "Penguji Otorisasi", username: "qa_" + randomBytes(6).toString("hex"), password: randomBytes(24).toString("base64url") });
  const data = await r.clone().json();
  equal(r.status, 201, JSON.stringify(data));
  users.add(data.user.id);
  return { id: data.user.id, cookie: cookieFrom(r) };
}
async function exportText(cookie, path, format) {
  const r = await request(cookie, `${path}${path.includes("?") ? "&" : "?"}format=${format}`);
  equal(r.status, 200, `Export ${path} ${format}`);
  if (format === "csv") return r.text();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(await r.arrayBuffer()));
  return JSON.stringify(workbook.worksheets.map((sheet) => sheet.getSheetValues()));
}
try {
  const external = await register();
  const file = await upload(admin);
  const own = await create(1, { file_spk: file, file_spmk: await upload(admin), file_ba: await upload(admin) });
  const otherFile = await upload(staffB);
  const other = await create(2, { file_spk: otherFile, file_spmk: await upload(staffB), file_ba: await upload(staffB) }, staffB);

  // Independent acceptance matrix. Do not import expected answers from the policy under test.
  const matrix = [
    { role: "guest", cookie: null, public: true, denied: 401, allows: [true, false, false, true, false, false] },
    { role: "external", cookie: external.cookie, public: true, denied: 403, allows: [true, false, false, true, false, false] },
    { role: "staffOwn", cookie: staffA, allows: [true, true, true, true, false, false] },
    { role: "staffOther", cookie: staffB, allows: [true, false, false, true, false, false] },
    { role: "superAdmin", cookie: admin, allows: [true, true, true, true, true, true] },
  ];
  for (const actor of matrix) {
    const [view, edit, download, exp, del, restore] = actor.allows;
    const internal = `/api/projects/${own.id}`;
    const publicPath = `/api/public/projects?search=${own.kode_arsip}`;
    equal((await request(actor.cookie, actor.public ? publicPath : internal)).status, view ? 200 : actor.denied, `${actor.role}: view`);
    if (actor.public) {
      equal((await request(actor.cookie, internal)).status, actor.denied, `${actor.role}: internal metadata denied`);
      equal((await request(actor.cookie, "/api/projects")).status, actor.denied, `${actor.role}: internal list denied`);
    }
    equal((await request(actor.cookie, internal, "PUT", { nama_proyek: "Pemeliharaan Jalan Kota" })).status, edit ? 200 : actor.denied || 403, `${actor.role}: edit`);
    for (const path of [file.filePath, "/api/documents/" + basename(file.filePath)]) {
      for (const method of ["GET", "HEAD"]) {
        equal((await request(actor.cookie, path, method)).status, download ? 200 : actor.denied || 403, `${actor.role}: ${method} ${path}`);
      }
      equal((await request(actor.cookie, path, "GET", undefined, { Range: "bytes=0-7" })).status, download ? 206 : actor.denied || 403, `${actor.role}: range`);
    }
    equal((await request(actor.cookie, (actor.public ? publicPath : "/api/projects") + (actor.public ? "&" : "?") + "format=csv")).status, exp ? 200 : actor.denied || 403, `${actor.role}: export`);
    if (actor.public) equal((await request(actor.cookie, "/api/projects?format=xlsx")).status, actor.denied, `${actor.role}: internal export denied`);
    const disposable = await create();
    equal((await request(actor.cookie, `/api/projects/${disposable.id}`, "DELETE", {})).status, del ? 200 : actor.denied || 403, `${actor.role}: delete`);
    await mutation(admin, `/api/projects/${disposable.id}`, "DELETE", {}, 200);
    equal((await request(actor.cookie, `/api/projects/${disposable.id}/restore`, "POST", {})).status, restore ? 200 : actor.denied || 403, `${actor.role}: restore`);
    const snapshot = (await db.query("SELECT is_deleted FROM project_data WHERE id = $1", [disposable.id])).rows[0];
    equal(snapshot.is_deleted, !restore, `${actor.role}: denied restore leaves DB unchanged`);
    if (!edit) equal((await db.query("SELECT nama_proyek FROM project_data WHERE id = $1", [own.id])).rows[0].nama_proyek, "Pemeliharaan Jalan Kota", "Denied edit leaves DB unchanged");
    console.log(`[PASS] Acceptance matrix: ${actor.role}`);
  }

  const ownDto = await (await request(staffA, `/api/projects/${own.id}`)).json();
  const foreignDto = await (await request(staffB, `/api/projects/${own.id}`)).json();
  equal(ownDto.file_spk, file.filePath, "Own filename retained");
  equal(foreignDto.file_spk, null, "Foreign filename redacted");
  equal(foreignDto.has_spk, true, "Foreign completeness retained");
  equal(JSON.stringify(foreignDto).includes(basename(file.filePath)), false, "No filename in detail DTO");
  for (const page of ["/api/projects", "/api/projects?page=1&limit=100"]) {
    const data = await (await request(staffA, page)).json();
    const row = (Array.isArray(data) ? data : data.data).find((p) => p.id === other.id);
    equal(row.file_spk, null, "List/pagination uses projection");
    equal(row.has_spk, true, "List preserves completeness");
  }
  for (const format of ["csv", "xlsx"]) {
    const exported = await exportText(staffA, "/api/projects", format);
    assert.ok(exported.includes(basename(file.filePath)));
    equal(exported.includes(basename(otherFile.filePath)), false, "Foreign filename absent from export");
    assert.ok(exported.includes("Ada (akses dibatasi)"));
    for (const cookie of [null, external.cookie]) {
      const text = await exportText(cookie, "/api/public/projects", format);
      equal(text.includes(basename(file.filePath)), false, "Public export has no file path");
      equal(text.includes("Tercatat"), true, "Public export reports recorded attachments");
      equal(text.includes("Belum tercatat"), true, "Public export reports attachments without a reference");
    }
  }
  const publicDto = await (await request(null, `/api/public/projects?search=${own.kode_arsip}`)).json();
  assert.ok(publicDto.projects.some((p) => p.id === own.id));
  for (const row of publicDto.projects) for (const key of ["file_spk", "uploaded_by", "uploader_name", "deleted_by", "uploadReceipt"]) equal(key in row, false, `Public whitelist: ${key}`);
  const missingProject = await create();
  const missingPath = "/docs/absent-" + randomBytes(8).toString("hex") + ".pdf";
  await db.query("UPDATE project_data SET file_spk = $1 WHERE id = $2", [missingPath, missingProject.id]);
  const documentStatuses = `/api/public/projects/${own.id}/documents`;
  for (const cookie of [null, external.cookie]) {
    const response = await request(cookie, documentStatuses);
    equal(response.status, 200, "Public document status allowed");
    const body = await response.text();
    equal(body.includes(basename(file.filePath)), false, "Public document status excludes filename");
    assert.deepEqual(JSON.parse(body), { documents: {
      file_spk: "found", file_spmk: "found", file_ba: "found",
      file_spektek: "unrecorded", file_rab: "unrecorded", file_asb_drawing: "unrecorded",
    } });
  }
  const missing = await (await request(null, `/api/public/projects/${missingProject.id}/documents`)).text();
  equal(JSON.parse(missing).documents.file_spk, "recorded", "A missing file with a reference is not confirmed");
  equal(missing.includes(missingPath), false, "Public document status excludes missing path");
  await mutation(admin, `/api/projects/${missingProject.id}`, "DELETE", {}, 200);
  equal((await request(null, `/api/public/projects/${missingProject.id}/documents`)).status, 404, "Trashed project has no public document status");

  // Neither URL guessing, forged body roles, nor somebody else's receipt grants attachment rights.
  await mutation(staffA, `/api/projects/${own.id}`, "PUT", { division_id: 2 }, 403);
  await mutation(staffA, `/api/projects/${other.id}`, "PUT", { role_id: 1, division_id: 1 }, 403);
  await mutation(staffA, "/api/projects", "POST", projectBody(2), 403);
  await mutation(staffA, `/api/projects/${own.id}`, "PUT", { file_spk: otherFile.filePath }, 403);
  const pending = await upload(staffA);
  equal((await request(staffA, pending.filePath)).status, 404, "Pending upload needs receipt");
  equal((await request(admin, pending.filePath)).status, 404, "Admin cannot guess an unbound upload");
  equal((await request(staffA, pending.filePath, "GET", undefined, { "X-Upload-Receipt": pending.uploadReceipt })).status, 200, "Uploader reads pending upload");
  for (const cookie of [staffB, external.cookie]) {
    equal((await request(cookie, pending.filePath, "GET", undefined, { "X-Upload-Receipt": pending.uploadReceipt })).status, cookie === staffB ? 404 : 403, "Receipt tied to uploader");
    await mutation(cookie, `/api/projects/${other.id}`, "PUT", { file_spk: pending.filePath, uploadReceipts: { file_spk: pending.uploadReceipt } }, 403);
  }
  const payload = JSON.parse(Buffer.from(pending.uploadReceipt.split(".")[0], "base64url").toString());
  const expiredPayload = Buffer.from(JSON.stringify({ ...payload, expiresAt: Date.now() - 1000 })).toString("base64url");
  const expired = expiredPayload + "." + createHmac("sha256", process.env.SESSION_SECRET).update("archive-upload-v1:" + expiredPayload).digest("hex");
  for (const receipt of [pending.uploadReceipt + "tampered", expired, otherFile.uploadReceipt]) {
    equal((await request(staffA, pending.filePath, "GET", undefined, { "X-Upload-Receipt": receipt })).status, 404, "Invalid/expired/mismatched receipt denied");
    await mutation(staffA, `/api/projects/${own.id}`, "PUT", { file_spmk: pending.filePath, uploadReceipts: { file_spmk: receipt } }, 403);
  }
  const orphan = "orphan-" + randomBytes(6).toString("hex") + ".pdf";
  pendingFiles.add(orphan);
  await writeFile(join(process.env.UPLOAD_DIR, orphan), "%PDF-1.4\n");
  equal((await request(admin, "/docs/" + orphan)).status, 404, "Orphan fails closed");
  await mutation(staffA, `/api/projects/${own.id}`, "PUT", { file_spmk: "/docs/" + orphan }, 403);
  await mutation(staffA, `/api/projects/${own.id}`, "PUT", { file_spmk: pending.filePath, uploadReceipts: { file_spmk: pending.uploadReceipt } }, 200);
  equal((await request(staffA, pending.filePath)).status, 200, "Bound file needs no receipt");

  // Read every shared-file association: an inaccessible first row must not hide an accessible later one.
  const sharedFile = await upload(admin);
  await create(2, { file_spk: sharedFile });
  const sharedOwn = await create(1, { file_spk: sharedFile });
  equal((await request(staffA, sharedFile.filePath)).status, 200, "Shared file checks all bindings");
  await mutation(admin, `/api/projects/${sharedOwn.id}`, "DELETE", {}, 200);
  equal((await request(staffA, sharedFile.filePath)).status, 403, "Trash association cannot grant file access");

  await mutation(admin, `/api/projects/${own.id}`, "DELETE", {}, 200);
  for (const cookie of [staffA, staffB]) {
    equal((await request(cookie, `/api/projects/${own.id}`)).status, 404, "Trash detail hidden from staff");
    equal((await request(cookie, file.filePath)).status, 404, "Trash file hidden from staff");
    await mutation(cookie, `/api/projects/${own.id}`, "PUT", {}, 404);
    for (const suffix of ["", "&format=csv", "&format=xlsx"]) equal((await request(cookie, "/api/projects?trash=true" + suffix)).status, 403, "Trash collection/export restricted");
  }
  for (const cookie of [null, external.cookie]) {
    const rows = await (await request(cookie, `/api/public/projects?trash=true&search=${own.kode_arsip}`)).json();
    equal(rows.projects.length, 0, "Public cannot request trash");
  }
  equal((await request(admin, `/api/projects/${own.id}`)).status, 200, "Admin views trash");
  equal((await request(admin, file.filePath)).status, 200, "Admin downloads trash");
  for (const format of ["csv", "xlsx"]) assert.ok((await exportText(admin, "/api/projects?trash=true", format)).includes(own.kode_arsip));
  await mutation(admin, `/api/projects/${own.id}`, "PUT", {}, 409);
  await mutation(admin, `/api/projects/${own.id}/restore`, "POST", {}, 200);
  await mutation(admin, `/api/projects/${own.id}/restore`, "POST", {}, 200);
  equal((await request(staffA, file.filePath)).status, 200, "Restore re-enables own download");

  // A receipt must not override a subsequent move to another division.
  await mutation(admin, `/api/projects/${own.id}`, "PUT", { division_id: 2 }, 200);
  equal((await request(staffA, pending.filePath, "GET", undefined, { "X-Upload-Receipt": pending.uploadReceipt })).status, 403, "Existing binding overrides upload receipt");

  // Change ownership while an edit waits for the shared lock; the handler must recheck the locked row.
  const race = await create(1);
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(478240, 2)");
  const waiting = request(staffA, `/api/projects/${race.id}`, "PUT", { nama_proyek: "Perubahan Tidak Diizinkan" });
  let blocked = false;
  for (let i = 0; i < 100; i++) {
    const result = await db.query("SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND classid = 478240 AND objid = 2 AND NOT granted");
    if (result.rowCount) { blocked = true; break; }
    await delay(20);
  }
  assert.ok(blocked, "Mutation reached archive lock");
  await db.query("UPDATE project_data SET division_id = 2 WHERE id = $1", [race.id]);
  await db.query("COMMIT");
  equal((await waiting).status, 403, "Ownership rechecked after acquiring write lock");
  equal((await db.query("SELECT nama_proyek FROM project_data WHERE id = $1", [race.id])).rows[0].nama_proyek, race.nama_proyek, "Denied concurrent write leaves row unchanged");

  // Fail closed for missing divisions and future/unknown roles, including server-rendered pages.
  const malformed = await register();
  await db.query("UPDATE users SET role_id = 2, division_id = NULL WHERE id = $1", [malformed.id]);
  for (const path of ["/api/projects", "/api/stats", "/api/divisions", file.filePath]) equal((await request(malformed.cookie, path)).status, 403, "Divisionless staff denied");
  unknownRole = (await db.query("INSERT INTO roles (role_name) VALUES ($1) RETURNING id", ["QA unknown " + randomBytes(6).toString("hex")])).rows[0].id;
  await db.query("UPDATE users SET role_id = $1 WHERE id = $2", [unknownRole, malformed.id]);
  equal((await request(malformed.cookie, "/api/projects")).status, 403, "Unknown role denied");
  for (const cookie of [external.cookie, malformed.cookie]) {
    const response = await request(cookie, "/dashboard");
    equal(response.status, 307, "Server dashboard rejects non-staff");
    assert.ok(response.headers.get("location").endsWith("/arsip"));
    equal((await request(cookie, "/api/upload", "POST", {})).status, 403, "Upload rejects non-staff before parsing");
  }
  console.log(`[PASS] Authorization: ${checks} assertions; metadata, CSV/XLSX, direct URLs/HEAD/range, ownership, trash and concurrent writes.`);
} finally {
  await db.query("ROLLBACK").catch(() => {});
  for (const id of ids) await request(admin, `/api/projects/${id}?permanent=true`, "DELETE", {});
  for (const id of users) await db.query("DELETE FROM users WHERE id = $1", [id]);
  if (unknownRole) await db.query("DELETE FROM roles WHERE id = $1", [unknownRole]);
  for (const file of pendingFiles) await rm(join(process.env.UPLOAD_DIR, file), { force: true });
  await db.end();
}
