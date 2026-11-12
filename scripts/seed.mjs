/**
 * Skrip membangun ulang basis data SQLite beserta data awal (seed).
 *
 * Skema dibuat dari nol, lalu diisi dengan 2 peran, 9 divisi/unit kerja,
 * 10 akun pengguna, dan 12 contoh arsip proyek.
 *
 * Kata sandi pengguna di-hash dengan bcrypt saat penyisipan, sehingga
 * tidak ada kata sandi plaintext yang tersimpan di dalam basis data.
 *
 * Cara pakai:
 *   node scripts/seed.mjs
 *   node scripts/seed.mjs --force   (menghapus basis data yang ada lebih dulu)
 */

import path from "path";
import fs from "node:fs";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import {
  ROLES,
  DIVISIONS,
  USERS,
  PROJECTS,
  DEFAULT_USER_PASSWORD,
  DEFAULT_ADMIN_PASSWORD,
} from "./seed-data.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const dataDir = path.join(projectRoot, "data");
const dbPath = path.join(dataDir, "dpupkp.sqlite");

const SALT_ROUNDS = 10;
const force = process.argv.includes("--force");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY,
      role_name TEXT NOT NULL UNIQUE
    );

CREATE TABLE IF NOT EXISTS divisions (
      id INTEGER PRIMARY KEY,
      division_name TEXT NOT NULL,
      type TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE
    );

CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      identity_type TEXT NOT NULL DEFAULT 'NIP',
      role_id INTEGER NOT NULL,
      division_id INTEGER,
      FOREIGN KEY (role_id) REFERENCES roles(id),
      FOREIGN KEY (division_id) REFERENCES divisions(id)
    );

CREATE TABLE IF NOT EXISTS project_data (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kode_arsip TEXT NOT NULL UNIQUE,
      tahun INTEGER NOT NULL,
      division_id INTEGER NOT NULL,
      program TEXT NOT NULL,
      kegiatan TEXT NOT NULL,
      sub_kegiatan TEXT NOT NULL,
      lokasi TEXT NOT NULL,
      nilai_proyek INTEGER NOT NULL,
      nama_proyek TEXT NOT NULL,
      deskripsi_singkat TEXT,
      file_spk TEXT,
      file_spmk TEXT,
      file_ba TEXT,
      file_spektek TEXT,
      file_rab TEXT,
      file_asb_drawing TEXT,
      uploaded_at TEXT NOT NULL,
      uploaded_by INTEGER NOT NULL,
      FOREIGN KEY (division_id) REFERENCES divisions(id),
      FOREIGN KEY (uploaded_by) REFERENCES users(id)
    );
`;

fs.mkdirSync(dataDir, { recursive: true });

if (fs.existsSync(dbPath)) {
  if (!force) {
    console.log(
      `[seed] Basis data sudah ada di ${dbPath}.\n` +
        `[seed] Jalankan dengan --force untuk membangun ulang dari nol.`
    );
    process.exit(0);
  }
  for (const suffix of ["", "-shm", "-wal", "-journal"]) {
    fs.rmSync(`${dbPath}${suffix}`, { force: true });
  }
  console.log("[seed] Basis data lama dihapus.");
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(SCHEMA);

const seed = db.transaction(() => {
  const insertRole = db.prepare(
    "INSERT INTO roles (id, role_name) VALUES (?, ?)"
  );
  for (const role of ROLES) {
    insertRole.run(role.id, role.role_name);
  }

  const insertDivision = db.prepare(
    "INSERT INTO divisions (id, division_name, type, code) VALUES (?, ?, ?, ?)"
  );
  for (const division of DIVISIONS) {
    insertDivision.run(
      division.id,
      division.division_name,
      division.type,
      division.code
    );
  }

  const insertUser = db.prepare(
    "INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (?, ?, ?, ?, ?, ?)"
  );
  for (const user of USERS) {
    const plainPassword =
      user.role_id === 1 ? DEFAULT_ADMIN_PASSWORD : DEFAULT_USER_PASSWORD;
    const hashed = bcrypt.hashSync(plainPassword, SALT_ROUNDS);
    insertUser.run(
      user.id,
      user.name,
      user.username,
      hashed,
      user.role_id,
      user.division_id
    );
  }

  const insertProject = db.prepare(`
    INSERT INTO project_data (
      id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
      nilai_proyek, nama_proyek, deskripsi_singkat,
      file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
      uploaded_at, uploaded_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const project of PROJECTS) {
    insertProject.run(
      project.id,
      project.kode_arsip,
      project.tahun,
      project.division_id,
      project.program,
      project.kegiatan,
      project.sub_kegiatan,
      project.lokasi,
      project.nilai_proyek,
      project.nama_proyek,
      project.deskripsi_singkat,
      project.file_spk,
      project.file_spmk,
      project.file_ba,
      project.file_spektek,
      project.file_rab,
      project.file_asb_drawing,
      project.uploaded_at,
      project.uploaded_by
    );
  }
});

seed();
db.close();

console.log(
  `[seed] Selesai. ${ROLES.length} peran, ${DIVISIONS.length} divisi, ` +
    `${USERS.length} pengguna, ${PROJECTS.length} arsip proyek di ${dbPath}`
);
console.log(
  `[seed] Kata sandi awal: Super Admin = "${DEFAULT_ADMIN_PASSWORD}", ` +
    `User Biasa = "${DEFAULT_USER_PASSWORD}" (disimpan sebagai hash bcrypt)`
);
