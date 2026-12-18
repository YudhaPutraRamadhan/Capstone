"""Apply the Expo-only upload limit in a disposable checkout, never in the office build."""
from pathlib import Path


def prepare(root: Path):
    changes = {
        "src/lib/utils.ts": [
            ("MAX_ARCHIVE_UPLOAD_BYTES = 1024 ** 3;", "MAX_ARCHIVE_UPLOAD_BYTES = 10 * 1024 ** 2;"),
            ("batas 1 GiB.", "batas 10 MiB."),
        ],
        "src/app/dashboard/tambah/page.tsx": [("maksimal 1 GiB per berkas.", "maksimal 10 MiB per berkas.")],
        "src/app/dashboard/[id]/edit/page.tsx": [("maksimal 1 GiB per berkas.", "maksimal 10 MiB per berkas.")],
    }
    edited = {}
    for filename, replacements in changes.items():
        path = root / filename
        content = path.read_text(encoding="utf-8")
        for original, replacement in replacements:
            if content.count(original) != 1:
                raise ValueError(f"Check Expo upload limits in {filename}")
            content = content.replace(original, replacement)
        edited[path] = content
    for path, content in edited.items():
        path.write_text(content, encoding="utf-8")


if __name__ == "__main__":
    import os
    if os.environ.get("EXPO_BUILD") != "1":
        raise SystemExit("Use a disposable Expo checkout with EXPO_BUILD=1")
    prepare(Path.cwd())
