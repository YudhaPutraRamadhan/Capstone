import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { access, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "pg";
import { apiFetch, archiveAttachmentPayload, cookieFrom, loginFixture, postJson } from "./test-auth-helpers.mjs";

const database = new URL(process.env.MIGRATION_DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(database.hostname));
assert.equal(database.pathname, "/dpupkp_test", "Use a disposable PostgreSQL fixture");
assert.ok(process.env.UPLOAD_DIR);
const db = new Client({ connectionString: database.toString() });
await db.connect();
const base = process.env.BASE_URL || "http://localhost:3000";
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "Use a loopback fixture application");
const admin = cookieFrom(await loginFixture(base));
const staff = cookieFrom(await loginFixture(base, "bidang_binamarga"));
const otherStaff = cookieFrom(await loginFixture(base, "bidang_sda"));
const ids = new Set();
const uploaded = new Set();
let checks = 0;
function equal(actual, expected, message) { assert.equal(actual, expected, message); checks++; }
const code = () => "V" + randomBytes(4).toString("hex").toUpperCase();
const body = () => ({ kode_arsip: code(), kode_klasifikasi_arsip: "600.1.8", tahun: 2026, division_id: 1, program: "Program Pembangunan",
  kegiatan: "Pemeliharaan Jalan", lokasi: "Yogyakarta", nilai_proyek: 15000000, nama_proyek: "Pemeliharaan Jalan Kota" });
async function read(id, cookie = admin) {
  const response = await apiFetch(`${base}/api/projects/${id}`, { headers: { Cookie: cookie }, cache: "no-store" });
  equal(response.status, 200, "Read archive snapshot");
  assert.ok(response.headers.get("cache-control").includes("no-store"));
  return response.json();
}
async function change(id, method, payload, cookie = admin, suffix = "") {
  const response = await postJson(base, `/api/projects/${id}${suffix}`, payload, cookie, method);
  return { status: response.status, data: await response.json() };
}
async function create(files = {}) {
  const response = await postJson(base, "/api/projects", { ...body(), ...archiveAttachmentPayload(files) }, admin);
  const data = await response.json();
  equal(response.status, 201, JSON.stringify(data));
  ids.add(data.project.id);
  equal(data.project.version, 1, "New records start at revision one");
  assert.ok(Number.isFinite(Date.parse(data.project.updated_at)));
  return data.project;
}
async function upload() {
  const form = new FormData();
  form.append("file", new Blob(["%PDF-1.4\nRevision test\n"]), "revision.pdf");
  const response = await apiFetch(base + "/api/upload", { method: "POST", headers: { Cookie: admin }, body: form });
  equal(response.status, 200, "Upload revision fixture");
  const file = await response.json();
  uploaded.add(basename(file.filePath));
  return file;
}
async function unchanged(id) {
  return JSON.stringify((await db.query("SELECT * FROM project_data WHERE id = $1", [id])).rows[0]);
}
async function auditCount(id) {
  return (await db.query("SELECT count(*)::int AS count FROM activity_logs WHERE entity_type = 'PROJECT' AND entity_id = $1 AND action = 'UPDATE_PROJECT'", [id])).rows[0].count;
}
function conflict(result, version) {
  equal(result.status, 409, JSON.stringify(result.data));
  equal(result.data.code, "ARCHIVE_VERSION_CONFLICT", "Stale snapshot has an explicit conflict code");
  equal(result.data.currentVersion, version, "Conflict reports current revision");
  equal("project" in result.data, false, "Conflict does not disclose record content");
}

try {
  const originalFile = await upload();
  const project = await create({ file_spk: originalFile, file_spmk: await upload(), file_ba: await upload() });
  const a = await read(project.id, staff);
  const b = await read(project.id, admin);
  equal(a.version, b.version, "Both editors open the same revision");
  const replacement = await upload();
  const pendingLoser = await upload();
  const winner = await change(project.id, "PUT", { ...a, nama_proyek: "Pemeliharaan Jalan Terbaru", nilai_proyek: 17500000,
    file_spk: replacement.filePath, uploadReceipts: { file_spk: replacement.uploadReceipt } });
  equal(winner.status, 200, JSON.stringify(winner.data));
  equal(winner.data.project.version, a.version + 1, "Successful edit increments exactly once");
  assert.ok(Date.parse(winner.data.project.updated_at) >= Date.parse(a.updated_at));
  const before = await unchanged(project.id);
  const audits = await auditCount(project.id);
  const queue = (await db.query("SELECT count(*)::int AS count FROM archive_file_cleanup")).rows[0].count;
  const loser = await change(project.id, "PUT", { ...b, nama_proyek: "Perubahan Dari Formulir Lama", file_spmk: pendingLoser.filePath,
    uploadReceipts: { file_spmk: pendingLoser.uploadReceipt } });
  conflict(loser, a.version + 1);
  equal(await unchanged(project.id), before, "Stale full form cannot revert metadata or filenames");
  equal(await auditCount(project.id), audits, "Rejected edit does not add a success audit");
  equal((await db.query("SELECT count(*)::int AS count FROM archive_file_cleanup")).rows[0].count, queue, "Rejected edit cannot retire attachments");
  await access(join(process.env.UPLOAD_DIR, basename(replacement.filePath)));
  await access(join(process.env.UPLOAD_DIR, basename(pendingLoser.filePath)));
  await assert.rejects(access(join(process.env.UPLOAD_DIR, basename(originalFile.filePath))), { code: "ENOENT" });
  for (const suffix of ["", "?permanent=true"]) conflict(await change(project.id, "DELETE", { version: a.version }, admin, suffix), a.version + 1);
  equal(await unchanged(project.id), before, "Stale deletion leaves the archive intact");

  // The server must reject an absent/malformed precondition instead of substituting the latest version.
  for (const [method, suffix] of [["PUT", ""], ["DELETE", ""], ["DELETE", "?permanent=true"], ["POST", "/restore"]]) {
    const missing = await change(project.id, method, {}, admin, suffix);
    equal(missing.status, 428, `${method}${suffix}: version required`);
    equal(missing.data.code, "ARCHIVE_VERSION_REQUIRED");
    for (const version of [null, "2", 0, -1, 1.5, {}, 2147483648]) {
      const invalid = await change(project.id, method, { version }, admin, suffix);
      equal(invalid.status, 400, `${method}${suffix}: invalid revision ${JSON.stringify(version)}`);
    }
  }
  equal(await unchanged(project.id), before, "Malformed preconditions cannot write");
  equal((await change(project.id, "PUT", {}, otherStaff)).status, 403, "Authorization precedes revision validation");
  equal((await change(project.id, "DELETE", {}, staff)).status, 403);

  const current = await read(project.id);
  equal((await change(project.id, "DELETE", { version: current.version })).status, 200);
  const trash = await read(project.id);
  equal(trash.version, current.version + 1, "Soft delete changes revision");
  conflict(await change(project.id, "POST", { version: current.version }, admin, "/restore"), trash.version);
  equal((await change(project.id, "POST", { version: trash.version }, admin, "/restore")).status, 200);
  const restored = await read(project.id);
  equal(restored.version, trash.version + 1, "Restore changes revision; no ABA reset");
  conflict(await change(project.id, "PUT", { ...current, nama_proyek: "Formulir Sebelum Restore" }), restored.version);
  conflict(await change(project.id, "DELETE", { version: trash.version }, admin, "?permanent=true"), restored.version);
  equal((await change(project.id, "POST", { version: restored.version }, admin, "/restore")).status, 200);
  equal((await read(project.id)).version, restored.version, "Idempotent active restore has no extra revision");
  const reviewed = await read(project.id, staff);
  const reviewSave = await change(project.id, "PUT", { version: reviewed.version, lokasi: "Kota Yogyakarta" }, staff);
  equal(reviewSave.status, 200, "A reviewed fresh snapshot can be saved");

  // Eight simultaneous requests, including partial edits, must have exactly one winner.
  const race = await create({ file_spk: await upload(), file_spmk: await upload(), file_ba: await upload() });
  const contenders = Array.from({ length: 8 }, (_, i) => ({ version: race.version, nilai_proyek: 20000000 + i,
    nama_proyek: `Pemeliharaan Jalan Sisi ${String.fromCharCode(65 + i)}` }));
  const results = await Promise.all(contenders.map((payload, i) => change(race.id, "PUT", payload, i % 2 ? staff : admin)));
  equal(results.filter((r) => r.status === 200).length, 1, "Exactly one concurrent editor wins");
  equal(results.filter((r) => r.status === 409).length, 7, "Every stale editor receives conflict");
  const winningIndex = results.findIndex((r) => r.status === 200);
  const saved = await read(race.id);
  equal(saved.version, race.version + 1);
  equal(saved.nama_proyek, contenders[winningIndex].nama_proyek);
  equal(Number(saved.nilai_proyek), contenders[winningIndex].nilai_proyek);
  equal(await auditCount(race.id), 1, "Only the winner is logged as an edit");

  // A server-side update while the request waits must also invalidate its snapshot.
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(478240, 2)");
  const waiting = change(race.id, "PUT", { version: saved.version, nama_proyek: "Perubahan Yang Sudah Kedaluwarsa" });
  let blocked = false;
  for (let i = 0; i < 100; i++) {
    const pending = await db.query("SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND classid = 478240 AND objid = 2 AND NOT granted");
    if (pending.rowCount) { blocked = true; break; }
    await delay(20);
  }
  assert.ok(blocked, "Edit reached write lock");
  await db.query("UPDATE project_data SET lokasi = 'Lokasi Setelah Perubahan' WHERE id = $1", [race.id]);
  await db.query("COMMIT");
  conflict(await waiting, saved.version + 1);
  equal((await read(race.id)).lokasi, "Lokasi Setelah Perubahan", "Locked recheck preserves the later SQL write");

  const stamped = (await db.query("UPDATE project_data SET version = 1, updated_at = '2000-01-01' WHERE id = $1 RETURNING version, updated_at", [race.id])).rows[0];
  equal(stamped.version, saved.version + 2, "DB trigger cannot be reset by submitted versions");
  assert.ok(stamped.updated_at.getTime() > Date.parse("2026-01-01"));

  // A stale edit cannot race a deletion into resurrecting a removed record.
  const mixed = await create();
  const mixedResults = await Promise.all([
    change(mixed.id, "PUT", { version: mixed.version, nama_proyek: "Pemeliharaan Sebelum Penghapusan" }),
    change(mixed.id, "DELETE", { version: mixed.version }),
  ]);
  equal(mixedResults.filter((r) => r.status === 200).length, 1, "Edit/delete have one winner");
  equal(mixedResults.filter((r) => r.status === 409).length, 1, "Losing edit/delete is rejected");
  const mixedRow = await read(mixed.id);
  equal(mixedRow.version, mixed.version + 1);
  equal(mixedRow.is_deleted, mixedResults[1].status === 200);

  // Restoring and purging a trash snapshot are mutually exclusive.
  const purgeRace = await create();
  equal((await change(purgeRace.id, "DELETE", { version: purgeRace.version })).status, 200);
  const purgeSnapshot = await read(purgeRace.id);
  const purgeResults = await Promise.all([
    change(purgeRace.id, "POST", { version: purgeSnapshot.version }, admin, "/restore"),
    change(purgeRace.id, "DELETE", { version: purgeSnapshot.version }, admin, "?permanent=true"),
  ]);
  equal(purgeResults.filter((r) => r.status === 200).length, 1, "Restore/purge have one winner");
  assert.ok(purgeResults.some((r) => [404, 409].includes(r.status)));
  const remaining = (await db.query("SELECT version, is_deleted FROM project_data WHERE id = $1", [purgeRace.id])).rows[0];
  if (purgeResults[0].status === 200) { equal(remaining.version, purgeSnapshot.version + 1); equal(remaining.is_deleted, false); }
  else { equal(remaining, undefined); ids.delete(purgeRace.id); }

  console.log(`[PASS] Concurrency: ${checks} assertions; stale forms, attachments, required revisions, eight parallel edits, locked rechecks, delete/restore/purge and DB revision stamps.`);
} finally {
  await db.query("ROLLBACK").catch(() => {});
  for (const id of ids) {
    const snapshot = await read(id);
    equal((await change(id, "DELETE", { version: snapshot.version }, admin, "?permanent=true")).status, 200, "Clean up archive fixture");
  }
  for (const filename of uploaded) await rm(join(process.env.UPLOAD_DIR, filename), { force: true });
  await db.end();
}
