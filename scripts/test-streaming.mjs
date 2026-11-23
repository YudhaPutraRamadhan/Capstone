import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { cookieFrom, loginFixture, apiFetch as fetch } from "./test-auth-helpers.mjs";

const base = process.env.BASE_URL || "http://localhost:3000";
const size = Number(process.env.STREAM_TEST_BYTES ?? 12 * 1024 ** 2);
const chunk = Buffer.alloc(64 * 1024, 65);
chunk.write("%PDF-1.4\n");
const cookie = cookieFrom(await loginFixture(base));

const boundary = "dpupkp-streaming-regression-test";
const hash = createHash("sha256");
async function* multipart() {
  yield Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="stream-test.pdf"\r\nContent-Type: application/pdf\r\n\r\n`);
  for (let offset = 0; offset < size; offset += chunk.length) {
    const bytes = chunk.subarray(0, Math.min(size - offset, chunk.length));
    hash.update(bytes);
    yield bytes;
  }
  yield Buffer.from(`\r\n--${boundary}\r\nContent-Disposition: form-data; name="doc_type"\r\n\r\nspk\r\n--${boundary}--\r\n`);
}
const upload = await fetch(`${base}/api/upload`, {
  method: "POST",
  headers: { Cookie: cookie, "Content-Type": `multipart/form-data; boundary=${boundary}` },
  body: Readable.from(multipart()),
  duplex: "half",
});
const result = await upload.json();
assert.equal(upload.status, 200, JSON.stringify(result));
assert.equal(result.size, size);
assert.match(result.filePath, /^\/docs\//);

const documentUrl = base + result.filePath;
const head = await fetch(documentUrl, { method: "HEAD", headers: { Cookie: cookie, "X-Upload-Receipt": result.uploadReceipt } });
assert.equal(head.status, 200);
assert.equal(Number(head.headers.get("content-length")), size);
assert.equal(head.headers.get("accept-ranges"), "bytes");
assert.equal((await head.arrayBuffer()).byteLength, 0);

const range = await fetch(documentUrl, { headers: { Cookie: cookie, "X-Upload-Receipt": result.uploadReceipt, Range: "bytes=0-7" } });
assert.equal(range.status, 206);
assert.equal(Number(range.headers.get("content-length")), 8);
assert.equal(range.headers.get("content-range"), `bytes 0-7/${size}`);
assert.equal(await range.text(), "%PDF-1.4");

const beyondEnd = await fetch(documentUrl, { headers: { Cookie: cookie, "X-Upload-Receipt": result.uploadReceipt, Range: `bytes=${size}-` } });
assert.equal(beyondEnd.status, 416);
assert.equal(beyondEnd.headers.get("content-range"), `bytes */${size}`);

const download = await fetch(documentUrl, { headers: { Cookie: cookie, "X-Upload-Receipt": result.uploadReceipt } });
assert.equal(download.status, 200);
assert.equal(Number(download.headers.get("content-length")), size);
const received = createHash("sha256");
for await (const bytes of download.body) received.update(bytes);
assert.equal(received.digest("hex"), hash.digest("hex"));
console.log(`Unggah dan unduh ${size} byte cocok, termasuk HEAD dan HTTP Range.`);
