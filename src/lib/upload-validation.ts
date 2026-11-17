import { createReadStream } from "node:fs";
import { open } from "node:fs/promises";
import { createConnection } from "node:net";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import yauzl from "yauzl";

function matchesOfficePackage(filePath: string, extension: string): Promise<boolean> {
  const mainContentType = extension === ".docx"
    ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"
    : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml";
  const required = new Set([
    "[Content_Types].xml",
    "_rels/.rels",
    extension === ".docx" ? "word/document.xml" : "xl/workbook.xml",
  ]);

  return new Promise((resolve) => {
    yauzl.open(filePath, { lazyEntries: true, strictFileNames: true }, (error, archive) => {
      if (error) return resolve(false);
      let validContentTypes = false;
      const finish = (valid: boolean) => {
        archive.close();
        resolve(valid);
      };
      if (archive.entryCount > 50_000) return finish(false);
      archive.on("error", () => finish(false));
      archive.on("end", () => finish(required.size === 0 && validContentTypes));
      archive.on("entry", (entry) => {
        if ((entry.generalPurposeBitFlag & 1) || /(?:^|\/)vbaProject\.bin$/i.test(entry.fileName)) {
          return finish(false);
        }
        required.delete(entry.fileName);
        if (entry.fileName === "[Content_Types].xml") {
          if (validContentTypes || entry.uncompressedSize > 256 * 1024) return finish(false);
          archive.openReadStream(entry, (readError, stream) => {
            if (readError || !stream) return finish(false);
            let content = "";
            stream.setEncoding("utf8");
            stream.on("data", (data: string) => { content += data; });
            stream.on("error", () => finish(false));
            stream.on("end", () => {
              validContentTypes = content.includes(`"${mainContentType}"`) ||
                content.includes(`'${mainContentType}'`);
              if (validContentTypes) archive.readEntry();
              else finish(false);
            });
          });
          return;
        }
        archive.readEntry();
      });
      archive.readEntry();
    });
  });
}

export async function matchesUploadFormat(filePath: string, extension: string): Promise<boolean> {
  const header = Buffer.alloc(8);
  const file = await open(/* turbopackIgnore: true */ filePath, "r");
  try {
    await file.read(header, 0, header.length, 0);
  } finally {
    await file.close();
  }
  if (extension === ".pdf") return /^%PDF-[12]\.\d$/.test(header.toString("ascii"));
  if (extension === ".dwg") return /^AC10\d{2}$/.test(header.toString("ascii", 0, 6));
  return header.readUInt32BE() === 0x504b0304 && matchesOfficePackage(filePath, extension);
}

type ScanResult = "clean" | "infected" | "unavailable";

export async function scanUpload(filePath: string, requestSignal: AbortSignal): Promise<ScanResult> {
  const mode = process.env.CLAMAV_MODE ?? (process.env.NODE_ENV === "production" ? "required" : "off");
  if (mode === "off") return "clean";
  if (mode !== "required") return "unavailable";
  const socketPath = process.env.CLAMAV_SOCKET;
  const port = Number(process.env.CLAMAV_PORT || "3310");
  if (!socketPath && (!Number.isInteger(port) || port < 1 || port > 65535)) return "unavailable";
  const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(600_000)]);
  const socket = createConnection(socketPath ? { path: socketPath, signal } : { host: "127.0.0.1", port, signal });
  const response = new Promise<string>((resolve, reject) => {
    let text = "";
    socket.setEncoding("utf8");
    socket.on("data", (data: string) => {
      text += data;
      if (text.length > 4096) socket.destroy(new Error("Respons ClamAV terlalu panjang"));
      else if (text.includes("\0")) resolve(text.split("\0", 1)[0]);
    });
    socket.once("error", reject);
    socket.once("close", () => reject(new Error("Koneksi ClamAV ditutup")));
  });

  async function* frames() {
    yield Buffer.from("zINSTREAM\0");
    for await (const chunk of createReadStream(/* turbopackIgnore: true */ filePath)) {
      const length = Buffer.alloc(4);
      length.writeUInt32BE(chunk.length);
      yield length;
      yield chunk;
    }
    yield Buffer.alloc(4);
  }

  try {
    const [reply] = await Promise.all([
      response,
      pipeline(Readable.from(frames()), socket, { end: false, signal }),
    ]);
    if (reply === "stream: OK") return "clean";
    return reply.startsWith("stream: ") && reply.endsWith(" FOUND") ? "infected" : "unavailable";
  } catch {
    return "unavailable";
  } finally {
    socket.destroy();
  }
}
