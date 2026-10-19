import Database from "better-sqlite3";
import fs from "node:fs";
import path from "path";

let db: Database.Database | null = null;

/**
 * Mengembalikan koneksi singleton ke basis data SQLite.
 *
 * Folder `data/` dan berkas basis data tidak lagi disimpan di version
 * control (mengandung data operasional yang sensitif). Jalankan
 * `npm run db:seed` untuk membangunnya kembali.
 */
export function getDb(): Database.Database {
  if (!db) {
    const dataDir = path.join(process.cwd(), "data");
    const dbPath = path.join(dataDir, "dpupkp.sqlite");

    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    if (!fs.existsSync(dbPath)) {
      throw new Error(
        "Basis data belum tersedia. Jalankan `npm run db:seed` untuk membangun " +
          "basis data beserta data awal sistem."
      );
    }

    db = new Database(dbPath);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
  }
  return db;
}
