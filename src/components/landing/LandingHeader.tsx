"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, Search, X, LogIn, MessageSquareQuote } from "lucide-react";
import { ASSETS, NAV_ITEMS } from "@/lib/landing-content";
import SmartImage from "./ui/SmartImage";

/**
 * Header sticky landing page.
 *
 * Mengikuti pola header situs resmi DPUPKP (lambang + nama instansi di kiri,
 * navigasi di kanan), namun memakai komponen pill dan palet aplikasi.
 */
export default function LandingHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#dee3e9] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Logo + identitas instansi */}
        <Link
          href="#beranda"
          className="flex items-center gap-3 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#0a1317]">
            <SmartImage
              src={ASSETS.logo}
              alt="Lambang Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman Kota Yogyakarta"
              className="h-full w-full object-contain"
              width={36}
              height={36}
            />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-sm font-bold tracking-tight text-[#0a1317]">
              DPUPKP Kota Yogyakarta
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.15em] text-[#8595a4] sm:block">
              Sistem Arsip Proyek Strategis
            </span>
          </span>
        </Link>

        {/* Navigasi desktop */}
        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-2 text-xs font-bold text-[#444950] transition-colors hover:bg-[#f1f4f7] hover:text-[#0a1317] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0]"
            >
              {item.label}
            </a>
          ))}

          {/* Tombol Shortcut Evaluasi dan Saran di Navbar Desktop */}
          <a
            href="#aspirasi-warga"
            className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2 text-xs font-bold text-[#0a1317] transition-all hover:border-[#0064e0] hover:bg-[#eff6ff] hover:text-[#0064e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0]"
            title="Form Evaluasi, Kritik dan Saran Warga"
          >
            <MessageSquareQuote className="h-3.5 w-3.5 text-[#0064e0]" />
            <span>Evaluasi & Saran</span>
          </a>

          <button
            type="button"
            aria-label="Cari arsip proyek"
            className="ml-1 flex h-9 w-9 items-center justify-center rounded-full text-[#5d6c7b] transition-colors hover:bg-[#f1f4f7] hover:text-[#0a1317] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0]"
          >
            <Search className="h-4 w-4" />
          </button>

          <Link
            href="/login"
            className="ml-2 inline-flex items-center gap-2 rounded-full bg-[#0064e0] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0457cb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2"
          >
            <LogIn className="h-3.5 w-3.5" />
            Login
          </Link>
        </nav>

        {/* Tombol mobile */}
        <div className="flex items-center gap-2 lg:hidden">
          <a
            href="#aspirasi-warga"
            className="inline-flex items-center gap-1 rounded-full border border-[#dee3e9] bg-[#f8fafc] px-2.5 py-1.5 text-xs font-bold text-[#0a1317] hover:border-[#0064e0] hover:text-[#0064e0] transition-colors"
            title="Evaluasi dan Saran"
          >
            <MessageSquareQuote className="h-3.5 w-3.5 text-[#0064e0]" />
            <span className="hidden sm:inline">Evaluasi & Saran</span>
          </a>

          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0064e0] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0457cb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2"
          >
            <LogIn className="h-3.5 w-3.5" />
            Login
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-controls="landing-mobile-nav"
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#444950] transition-colors hover:bg-[#f1f4f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0]"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Drawer navigasi mobile */}
      {mobileOpen && (
        <nav
          id="landing-mobile-nav"
          aria-label="Navigasi utama (mobile)"
          className="border-t border-[#dee3e9] bg-white px-4 py-3 lg:hidden"
        >
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-full px-4 py-2.5 text-xs font-bold text-[#444950] transition-colors hover:bg-[#f1f4f7] hover:text-[#0a1317] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0]"
                >
                  {item.label}
                </a>
              </li>
            ))}
            <li className="pt-2 mt-1 border-t border-[#dee3e9]">
              <a
                href="#aspirasi-warga"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 rounded-full border border-[#0064e0]/30 bg-[#eff6ff] px-4 py-2.5 text-xs font-bold text-[#0064e0] transition-colors hover:bg-[#dbeafe]"
              >
                <MessageSquareQuote className="h-4 w-4 text-[#0064e0]" />
                <span>Evaluasi dan Saran</span>
              </a>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
