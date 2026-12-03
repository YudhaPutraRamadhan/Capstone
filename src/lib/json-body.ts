export const MAX_JSON_BODY_BYTES = 64 * 1024;

type JsonBodyResult =
  | { ok: true; body: Awaited<ReturnType<Request["json"]>> }
  | { ok: false; response: Response };

function failure(status: number, error: string): JsonBodyResult {
  return { ok: false, response: Response.json({ error }, { status }) };
}

function tooLarge(): JsonBodyResult {
  // The loopback Node server can send the 413 before closing an unread request.
  // Canceling the incoming stream here can close the socket before the response.
  return { ok: false, response: Response.json({ error: "Badan permintaan JSON melebihi batas 64 KiB." }, {
    status: 413,
    headers: { Connection: "close" },
  }) };
}

export async function readJsonBody(
  request: Request,
  { allowEmpty = false } = {},
): Promise<JsonBodyResult> {
  if (Number(request.headers.get("content-length")) > MAX_JSON_BODY_BYTES) {
    return tooLarge();
  }

  const reader = request.body?.getReader();
  let bytes = 0;
  let text = "";

  if (reader) {
    const decoder = new TextDecoder();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_JSON_BODY_BYTES) return tooLarge();
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    } catch {
      return failure(400, "Badan permintaan JSON tidak dapat dibaca.");
    } finally {
      reader.releaseLock();
    }
  }

  if (allowEmpty && bytes === 0) return { ok: true, body: {} };

  try {
    const body = JSON.parse(text);
    if (body !== null && typeof body === "object" && !Array.isArray(body)) {
      return { ok: true, body };
    }
  } catch {
    // Invalid JSON is reported with the same status as a non-object JSON body.
  }
  return failure(400, "Badan permintaan harus berupa objek JSON yang valid.");
}
