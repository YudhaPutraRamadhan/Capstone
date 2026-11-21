import { NextResponse } from "next/server";

function originOf(value: string, allowPath = false): string | null {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    if (!allowPath && (url.pathname !== "/" || url.search || url.hash)) return null;
    return url.origin;
  } catch { return null; }
}

/** Header-only check: never reads/clones a multipart upload body. */
export function checkMutationOrigin(request: Request): NextResponse | null {
  const deny = () => NextResponse.json({ error: "Permintaan ditolak: origin tidak sesuai atau tidak tersedia." }, { status: 403 });
  if (request.headers.get("sec-fetch-site") === "cross-site") return deny();
  const configured = process.env.APP_ORIGIN?.trim();
  let expected: string | null;
  if (configured) expected = originOf(configured);
  else {
    // The office proxy preserves/validates Host. Do not trust X-Forwarded-Host.
    const url = new URL(request.url);
    const host = request.headers.get("host") || url.host;
    const forwardedProtocol = request.headers.get("x-forwarded-proto");
    const protocol = forwardedProtocol === "https" || forwardedProtocol === "http"
      ? forwardedProtocol : url.protocol.slice(0, -1);
    expected = originOf(`${protocol}://${host}`);
  }
  if (!expected) return deny();
  const source = request.headers.get("origin");
  // Explicit invalid/null Origin must not fall back to a friendly Referer.
  if (source !== null) return originOf(source) === expected ? null : deny();
  const referer = request.headers.get("referer");
  return referer && originOf(referer, true) === expected ? null : deny();
}
