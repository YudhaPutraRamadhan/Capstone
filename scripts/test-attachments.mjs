import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { access } from "node:fs/promises";
import { basename, join } from "node:path";
import ExcelJS from "exceljs";
import { cookieFrom, loginFixture, archiveVersion, apiFetch as fetch } from "./test-auth-helpers.mjs";

const base = process.env.BASE_URL || "http://localhost:3000";
const directory = process.env.UPLOAD_DIR;
assert.ok(directory, "Set UPLOAD_DIR to the test server's disposable upload folder");

const Cookie = cookieFrom(await loginFixture(base));

function upload(bytes, filename) {
  const body = new FormData();
  body.append("file", new Blob([bytes]), filename);
  return fetch(`${base}/api/upload`, { method: "POST", body, headers: { Cookie } });
}

async function uploadPdf() {
  const response = await upload("%PDF-1.4\n", "attachment-test.pdf");
  assert.equal(response.status, 200);
  return response.json();
}

async function project(path, method, body, status) {
  if (["PUT", "DELETE"].includes(method)) body = { ...body, version: await archiveVersion(base, path.slice(1).split("?")[0], Cookie) };
  const response = await fetch(`${base}/api/projects${path}`, {
    method,
    headers: { Cookie, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify(data));
  return data.project;
}

assert.equal((await upload("not a PDF", "fake.pdf")).status, 415);
const workbook = new ExcelJS.Workbook();
workbook.addWorksheet("Fixture").addRow(["Archive"]);
const xlsx = await workbook.xlsx.writeBuffer();
assert.equal((await upload(xlsx, "renamed.docx")).status, 415);
assert.equal((await upload(xlsx, "valid.xlsx")).status, 200);

const original = await uploadPdf();
const replacement = await uploadPdf();
const makeProject = () => project("", "POST", {
  kode_arsip: "T-" + randomBytes(3).toString("hex").toUpperCase(),
  kode_klasifikasi_arsip: "600.1.8",
  tahun: 2026,
  division_id: 1,
  program: "Program Pembangunan",
  kegiatan: "Pemeliharaan Jalan",
  lokasi: "Yogyakarta",
  nilai_proyek: 15000000,
  nama_proyek: "Pemeliharaan Jalan Kota",
  file_spk: original.filePath,
  uploadReceipts: { file_spk: original.uploadReceipt },
}, 201);
const first = await makeProject();
const second = await makeProject();

await project(`/${first.id}`, "PUT", { file_spk: replacement.filePath, uploadReceipts: { file_spk: replacement.uploadReceipt } }, 200);
await access(join(directory, basename(original.filePath)));
await project(`/${second.id}`, "DELETE", {}, 200);
await access(join(directory, basename(original.filePath)));
await project(`/${second.id}?permanent=true`, "DELETE", {}, 200);
await assert.rejects(access(join(directory, basename(original.filePath))), { code: "ENOENT" });
assert.equal((await fetch(base + original.filePath, { headers: { Cookie } })).status, 404);
await project(`/${first.id}`, "PUT", { file_spk: original.filePath }, 409);
await project(`/${first.id}`, "PUT", { file_spk: null }, 200);
await assert.rejects(access(join(directory, basename(replacement.filePath))), { code: "ENOENT" });
await project(`/${first.id}?permanent=true`, "DELETE", {}, 200);
console.log("Format berkas, referensi bersama, soft delete, penggantian dan hapus permanen lulus.");
