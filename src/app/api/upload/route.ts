import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import path from "path";
import fs from "fs";

export async function POST(request: Request) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "File tidak ditemukan dalam permintaan" },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "Ukuran file tidak boleh kosong (0 byte)" },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "docs");
    await fs.promises.mkdir(uploadDir, { recursive: true });

    // Sanitize filename and prepend timestamp for uniqueness
    const sanitizedOriginalName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniqueFileName = `${Date.now()}_${sanitizedOriginalName}`;
    const destinationPath = path.join(uploadDir, uniqueFileName);

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    await fs.promises.writeFile(destinationPath, buffer);

    const publicFilePath = `/docs/${uniqueFileName}`;

    return NextResponse.json({
      message: "File berhasil diunggah",
      filePath: publicFilePath,
      file_path: publicFilePath,
      url: publicFilePath,
      fileName: file.name,
      size: file.size,
    });
  } catch (error) {
    console.error("File upload error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengunggah file" },
      { status: 500 }
    );
  }
}
