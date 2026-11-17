import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { access } from "node:fs/promises";
import { basename, join } from "node:path";
import ExcelJS from "exceljs";

const base = process.env.BASE_URL || "http://localhost:3000";
const directory = process.env.UPLOAD_DIR;
assert.ok(directory, "Set UPLOAD_DIR to the test server's disposable upload folder");

const login = await fetch(`${base}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: "superadmin", password: "admin123" }),
});
assert.equal(login.status, 200);
const Cookie = login.headers.getSetCookie()[0].split(";")[0];

function upload(bytes, filename) {
  const body = new FormData();
  body.append("file", new Blob([bytes]), filename);
  return fetch(`${base}/api/upload`, { method: "POST", body, headers: { Cookie } });
}

async function uploadPdf() {
  const response = await upload("%PDF-1.4\n", "attachment-test.pdf");
  assert.equal(response.status, 200);
  return (await response.json()).filePath;
}

async function project(path, method, body, status) {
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
  tahun: 2026,
  division_id: 1,
  program: "Program Pembangunan",
  kegiatan: "Pemeliharaan Jalan",
  lokasi: "Yogyakarta",
  nilai_proyek: 15000000,
  nama_proyek: "Pemeliharaan Jalan Kota",
  file_spk: original,
}, 201);
const first = await makeProject();
const second = await makeProject();

await project(`/${first.id}`, "PUT", { file_spk: replacement }, 200);
await access(join(directory, basename(original)));
await project(`/${second.id}`, "DELETE", {}, 200);
await access(join(directory, basename(original)));
await project(`/${second.id}?permanent=true`, "DELETE", {}, 200);
await assert.rejects(access(join(directory, basename(original))), { code: "ENOENT" });
assert.equal((await fetch(base + original, { headers: { Cookie } })).status, 404);
await project(`/${first.id}`, "PUT", { file_spk: original }, 409);
await project(`/${first.id}`, "PUT", { file_spk: null }, 200);
await assert.rejects(access(join(directory, basename(replacement))), { code: "ENOENT" });
await project(`/${first.id}?permanent=true`, "DELETE", {}, 200);
console.log("Format berkas, referensi bersama, soft delete, penggantian dan hapus permanen lulus.");
