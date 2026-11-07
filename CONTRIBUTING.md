# Panduan Kontribusi — Konvensi Git

> **Remote utama:** GitHub (`origin`) — sambungan ke GitLab UMY ditunda sampai project hampir selesai / berada di jaringan kampus
> **Referensi standar kerja:** SOP GitLab UMY v3 (diadopsi, bukan sebagai remote)
> **Kode kelompok:** `co-5` (Chayadi Oktomy Noto Susanto, S.T., M.Eng.)
> **Link repository GitLab UMY (nanti):** `https://student-git.umy.ac.id/capstone-ti/angkatan-2023/co-5`

---

## 1. Penamaan Branch

| Jenis perubahan | Pola | Contoh |
|---|---|---|
| Fitur baru | `feature/<nama-fitur>` | `feature/landing-page` |
| Perbaikan bug | `fix/<nama-bug>` | `fix/pagination-dashboard` |
| Refactor / kebersihan kode | `refactor/<area>` | `refactor/auth-session` |
| Dokumentasi | `docs/<topik>` | `docs/readme-tech-stack` |
| Konfigurasi / tooling | `chore/<topik>` | `chore/add-github-actions` |
| Hotfix (urgent, ke master) | `hotfix/<nama>` | `hotfix/cookie-secure-flag` |

> **Aturan (SOP v3 §6):** `main`/`master` hanya untuk rilis stabil; perubahan development memakai branch terpisah.

---

## 2. Format Commit Message

**Pesan commit bebas** — tidak ada format penulisan yang diwajibkan (SOP v3 §4.6). Pola `type(scope): message` boleh dipakai untuk konsistensi, tetapi tidak wajib.

Format yang direkomendasikan (opsional):

```
<type>(<scope>): <deskripsi singkat>
```

- **type:** `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `perf`
- **scope:** modul/area yang diubah (`auth`, `dashboard`, `upload`, `landing`, `db`, …)
- **deskripsi:** imperatif, huruf kecil, tanpa titik di akhir

### Contoh

```
feat(dashboard): add horizontal scroll to archive table
fix(auth): handle expired session token gracefully
chore(deps): upgrade next.js to v15.3
docs(readme): update tech stack section
refactor(upload): simplify file validation logic
```

> Pola ini **boleh** dipakai untuk konsistensi tim, tetapi SOP v3 tidak mewajibkannya. Pesan commit yang deskriptif dan mudah ditelusuri sudah cukup.

---

## 3. Alur Kerja per Perubahan

```bash
# 1. Selalu mulai dari master yang terbaru
git checkout master
git pull origin master

# 2. Buat branch kerja
git checkout -b feature/nama-fitur

# 3. Implementasi + validasi lokal (WAJIB sebelum commit)
npm run build
npm test          # bila ada test suite (server harus berjalan)

# 4. Cek status
git status
git diff

# 5. Staging selektif — hindari env, credential, log, build artifact
git add <file-relevan>
git status        # verifikasi sekali lagi

# 6. Commit
git commit -m "feat(scope): deskripsi singkat"

# 7. Sinkronisasi dengan remote sebelum push
git pull --rebase origin feature/nama-fitur

# 8. Push branch ke GitHub
git push -u origin feature/nama-fitur

# 9. Buat Pull Request di GitHub (isi ringkasan, alasan, dampak teknis)
# 10. Review → merge ke master
```

---

## 4. Aturan Wajib

| Aturan | Penerapan |
|---|---|
| `main`/`master` hanya untuk rilis stabil | ✅ Commit langsung ke master **dihentikan** mulai sekarang |
| Perubahan development memakai branch | ✅ Wajib |
| Commit message ringkas & deskriptif | ✅ Bebas, tidak ada format wajib (SOP v3 §4.6) |
| Secret tidak di-commit | ✅ `.env*` di-gitignore; `.env.example` sebagai template |
| File sensitif tidak di-commit | ✅ Basis data PostgreSQL & berkas unggahan di-gitignore |
| Validasi lokal sebelum push | ✅ `npm run build` + `npm test` |

---

## 5. File yang TIDAK Boleh Di-commit

Sudah dicakup oleh `.gitignore`:

- `.env`, `.env.local` — gunakan `.env.example` sebagai template
- `/data/*.sqlite*` — basis data lokal (SQLite)
- `/data/uploads/` — berkas arsip unggahan
- `/node_modules/`, `/.next/`, `/build/`

---

## 6. Inisialisasi Repository (SOP v3 §4.1)

Jika repository belum ada atau perlu diinisialisasi ulang:

```bash
cd [nama_folder_proyek]
git remote add origin https://student-git.umy.ac.id/capstone-ti/angkatan-2023/co-5
git branch -M main
git push -uf origin main
```

> **Catatan:** Kode kelompok kita adalah `co-5` (Chayadi Oktomy Noto Susanto, S.T., M.Eng., kode `co`, kelompok ke-5). Link repository GitLab UMY: `https://student-git.umy.ac.id/capstone-ti/angkatan-2023/co-5`.

---

## 7. Panduan Per Platform

- **Windows:** Gunakan Git Bash, PowerShell, atau terminal dari VS Code. Jika memakai Git Bash, perintah pada SOP dapat dijalankan langsung tanpa penyesuaian berarti. Pastikan line ending konsisten.
- **macOS:** Gunakan Terminal bawaan, iTerm2, atau terminal lain yang mendukung Git.
- **Linux:** Gunakan terminal distribusi yang dipakai (bash, zsh, fish). Pastikan permission folder proyek tidak menghalangi operasi write.
- **WSL:** Simpan repository di filesystem Linux WSL (`/home/<user>/project`) untuk performa yang lebih stabil. Hindari workflow aktif di `/mnt/c`.

---

## 8. Sambungan ke GitLab UMY (Nanti)

Saat project hampir selesai atau berada di jaringan kampus:

```bash
# Tambah remote GitLab UMY
git remote add gitlab https://student-git.umy.ac.id/capstone-ti/angkatan-2023/co-5

# Push semua history
git push gitlab master:main

# Atau rename branch utama ke main
git branch -M main
git push -uf gitlab main
```

> **Prasyarat:** Akun GitLab UMY (@mail.umy.ac.id) aktif, kredensial SSH/HTTPS token tersedia, dan perangkat terhubung ke jaringan kampus UMY.

---

## 9. Output yang Diharapkan

- Repository lokal dan remote memiliki riwayat commit yang bersih dan terstruktur.
- Perubahan dapat ditelusuri berdasarkan branch dan pesan commit.
- Kode yang dipush sudah melalui validasi lokal (`npm run build` + `npm test`).
- Tidak ada credential, konfigurasi sensitif, atau file sementara yang ikut terpublikasi.
- Jika ada CI/CD, pipeline harus berjalan setelah push untuk memverifikasi integritas build.

---

## Lampiran A: Kode Kelompok Capstone 2023

### Aturan Penamaan
- Kode kelompok = inisial dosen pembimbing (huruf pertama dari dua kata pertama nama, tanpa gelar) + nomor urut kelompok.
- Nomor urut mengikuti urutan kelompok dari kiri ke kanan pada berkas `Kelompok_Capstone_2023.xlsx`.
- Link repository: `https://student-git.umy.ac.id/capstone-ti/angkatan-2023/[kode-kelompok]`

### Kode Dosen Pembimbing

| Kode | Nama Dosen Pembimbing | Jumlah Kelompok |
|---|---|---|
| `na` | Nurwahyu Alamsyah, S.Kom., M.Kom., M.I.M., Ph.D. | 5 (na-1 s.d. na-5) |
| `co` | Chayadi Oktomy Noto Susanto, S.T., M.Eng. | 5 (co-1 s.d. co-5) |
| `ag` | Dr. Nasy'an Taufiq Al Ghifari, S.T., M.T. | 5 (ag-1 s.d. ag-5) |
| `ep` | Ir. Eko Prasetyo, M.Eng., Ph.D. | 4 (ep-1 s.d. ep-4) |
| `dp` | Dr. Ir. Dwijoko Purbohadi, M.T. | 4 (dp-1 s.d. dp-4) |
| `hs` | Ir. Haris Setyawan, S.T., M.Eng. | 4 (hs-1 s.d. hs-4) |
| `rg` | Dr. Reza Giga Isnanda, S.T., M.Sc. | 5 (rg-1 s.d. rg-5) |
| `cd` | Cahya Damarjati, S.T., M.Eng., Ph.D. | 4 (cd-1 s.d. cd-4) |
| `hq` | Muhammad Abdul Haq, S.Tr.T., M.Eng., Ph.D. | 4 (hq-1 s.d. hq-4) |
| `ws` | Winny Setyonugroho, S.Ked., M.T., Ph.D. | 2 (ws-1 s.d. ws-2) |
| `sr` | Slamet Riyadi, S.T., M.Sc., Ph.D. | 2 (sr-1 s.d. sr-2) |
| `as` | Ir. Asroni, S.T., M.Eng. | 1 (as-1) |
| `ak` | Aprilia Kurnianti, S.T., M.Eng. | 1 (ak-1) |

### Anggota Kelompok `co-5` (Kelompok Kita)

| Nama Mahasiswa | NIM |
|---|---|
| Muhammad Zaky Malika | 20230140017 |
| Yudha Putra Ramadhan | 20230140062 |
| Chesta Yurcel Zebada | 20230140072 |
| Syandy Arda Syahnuari | 20230140148 |

**Link repository:** `https://student-git.umy.ac.id/capstone-ti/angkatan-2023/co-5`
