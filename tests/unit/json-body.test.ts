import { expect, jest, test } from "@jest/globals";
import { MAX_JSON_BODY_BYTES, readJsonBody } from "@/lib/json-body";

const url = "http://127.0.0.1/api/fixture";
const encoder = new TextEncoder();

function chunkedRequest(body: ReadableStream<Uint8Array>, headers?: HeadersInit): Request {
  const options: RequestInit & { duplex: "half" } = { method: "POST", body, headers, duplex: "half" };
  return new Request(url, options);
}

test("memproses badan JSON tepat pada batas byte", async () => {
  const value = "x".repeat(MAX_JSON_BODY_BYTES - '{"value":""}'.length);
  const text = JSON.stringify({ value });
  expect(encoder.encode(text)).toHaveLength(MAX_JSON_BODY_BYTES);
  const request = new Request(url, { method: "POST", body: text });
  await expect(readJsonBody(request)).resolves.toEqual({ ok: true, body: { value } });
});

test("menolak Content-Length di atas batas sebelum membaca stream", async () => {
  const pull = jest.fn<() => void>();
  const stream = new ReadableStream<Uint8Array>({ pull }, { highWaterMark: 0 });
  const request = chunkedRequest(stream, { "Content-Length": String(MAX_JSON_BODY_BYTES + 1) });
  const result = await readJsonBody(request);

  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.response.status).toBe(413);
  expect(pull).not.toHaveBeenCalled();
});

test.each([undefined, "1"])("membatasi total byte saat Content-Length %s", async (declared) => {
  const parts = [encoder.encode("x".repeat(MAX_JSON_BODY_BYTES)), encoder.encode("é"), encoder.encode("sisa")];
  const pull = jest.fn((controller: ReadableStreamDefaultController<Uint8Array>) => { controller.enqueue(parts.shift()!); });
  const stream = new ReadableStream<Uint8Array>({ pull }, { highWaterMark: 0 });
  const headers = declared === undefined ? undefined : { "Content-Length": declared };
  const result = await readJsonBody(chunkedRequest(stream, headers));

  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.response.status).toBe(413);
    expect(result.response.headers.get("connection")).toBe("close");
  }
  expect(pull).toHaveBeenCalledTimes(2);
  expect(stream.locked).toBe(false);
});

test("menerjemahkan UTF-8 walaupun satu karakter terbagi di antara chunk", async () => {
  const data = encoder.encode(JSON.stringify({ nama: "Dewi 🌱" }));
  const stream = new ReadableStream<Uint8Array>({ start(controller) {
    for (const byte of data) controller.enqueue(Uint8Array.of(byte));
    controller.close();
  } });

  await expect(readJsonBody(chunkedRequest(stream))).resolves.toEqual({ ok: true, body: { nama: "Dewi 🌱" } });
});

test.each(["{", "null", "[]", '"teks"'])("menolak badan JSON yang bukan objek (%s)", async (body) => {
  const result = await readJsonBody(new Request(url, { method: "POST", body }), { allowEmpty: true });
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.response.status).toBe(400);
});

test("menerima badan kosong hanya pada handler yang membutuhkan default lama", async () => {
  const request = new Request(url, { method: "POST" });
  const required = await readJsonBody(request);
  expect(required.ok).toBe(false);
  if (!required.ok) expect(required.response.status).toBe(400);
  await expect(readJsonBody(request, { allowEmpty: true })).resolves.toEqual({ ok: true, body: {} });
});
