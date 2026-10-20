"use client";

import Image from "next/image";
import { useState } from "react";
import { ImageOff } from "lucide-react";

type LoadStage = "primary" | "fallback" | "error";

interface SmartImageProps {
  src: string;
  alt: string;
  /** Path placeholder yang dipakai bila berkas gambar belum tersedia. */
  fallback?: string;
  className?: string;
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
}

/**
 * Komponen gambar yang aman terhadap berkas yang belum tersedia.
 *
 * Gambar dipasang/disuplai tim secara bertahap. Bila berkas utama belum
 * ada, komponen ini otomatis memuat placeholder berjenama; bila placeholder
 * pun gagal dimuat, ditampilkan kotak berlabel agar tidak ada area kosong.
 */
export default function SmartImage({
  src,
  alt,
  fallback = "/landing/placeholder.svg",
  className = "",
  fill = false,
  width,
  height,
  sizes,
  priority = false,
}: SmartImageProps) {
  const [stage, setStage] = useState<LoadStage>("primary");

  if (stage === "error") {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[#f1f4f7] p-4 text-[#8595a4] ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="h-6 w-6" aria-hidden="true" />
        <span className="text-center text-[10px] font-medium">{alt}</span>
      </div>
    );
  }

  const currentSrc = stage === "primary" ? src : fallback;

  /**
   * Image optimizer bawaan Next.js menolak berkas SVG secara bawaan
   * (`dangerouslyAllowSVG: false`). Berkas SVG milik proyek ini
   * dilayani langsung tanpa melalui optimizer.
   */
  const isSvg = /\.svg($|\?)/i.test(currentSrc);

  return (
    <Image
      src={currentSrc}
      alt={alt}
      fill={fill}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      priority={priority}
      unoptimized={isSvg}
      className={className}
      onError={() => setStage(stage === "primary" ? "fallback" : "error")}
    />
  );
}
