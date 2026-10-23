# Panduan Kontribusi — Konvensi Git

> **Remote utama:** GitHub (`origin`)
> **Referensi standar kerja:** SOP GitLab UMY (diadopsi, bukan sebagai remote)
> **Sambungan GitLab UMY:** ditunda sampai project hampir selesai / berada di jaringan kampus

---

## 1. Penamaan Branch

| Jenis perubahan              | Pola                      | Contoh                              |
| ---------------------------- | ------------------------- | ----------------------------------- |
| Fitur baru                   | `feature/<nama-fitur>`    | `feature/landing-page`              |
| Perbaikan bug                | `fix/<nama-bug>`          | `fix/pagination-dashboard`          |
| Refactor / kebersihan kode   | `refactor/<area>`         | `refactor/auth-session`             |
| Dokumentasi                  | `docs/<topik>`            | `docs/readme-tech-stack`            |
| Konfigurasi / tooling        | `chore/<topik>`           | `chore/add-github-actions`          |
| Hotfix (urgent, ke master)   | `hotfix/<nama>`           | `hotfix/cookie-secure-flag`         |

---

## 2. Format Commit Message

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
npm test          # bila ada test suite

# 4. Cek status
git status
git diff

# 5. Staging selektif — hindari env, credential, log, build artifact
git add <file-relevan>
git status        # verifikasi sekali lagi

# 6. Commit
git commit -m "feat(scope): deskripsi singkat"

# 7. Push branch ke GitHub
git push -u origin feature/nama-fitur

# 8. Buat Pull Request di GitHub (isi ringkasan, alasan, dampak teknis)
# 9. Review → merge ke master
```

---

## 4. Aturan Wajib

| Aturan                                      | Penerapan                                                         |
| ------------------------------------------- | ----------------------------------------------------------------- |
| `master` hanya untuk rilis stabil           | ✅ Commit langsung ke master **dihentikan** mulai sekarang        |
| Perubahan development memakai branch        | ✅ Wajib                                                          |
| Commit message ringkas & deskriptif         | ✅ Format `type(scope): message`                                  |
| Secret tidak di-commit                      | ✅ `.env*` di-gitignore; `.env.example` sebagai template          |
| File sensitif tidak di-commit               | ✅ Basis data SQLite & berkas unggahan di-gitignore               |
| Validasi lokal sebelum push                 | ✅ `npm run build` + `npm test`                                   |

---

## 5. File yang TIDAK Boleh Di-commit

Sudah dicakup oleh `.gitignore`:

- `.env`, `.env.local` — gunakan `.env.example` sebagai template
- `/data/*.sqlite*` — basis data lokal
- `/data/uploads/` — berkas arsip unggahan
- `/node_modules/`, `/.next/`, `/build/`
