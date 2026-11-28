"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { LogIn, Menu, X } from "lucide-react";
import { ASSETS, NAV_ITEMS } from "@/lib/landing-content";
import SmartImage from "./ui/SmartImage";

const navLink = "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-charcoal transition-colors hover:bg-surface-soft hover:text-cobalt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt";

export default function LandingHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <header
      className="sticky top-0 z-50 border-b border-hairline-soft bg-canvas"
      onKeyDown={(event) => {
        if (event.key === "Escape" && mobileOpen) {
          setMobileOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <div className="mx-auto flex min-h-17 max-w-7xl items-center justify-between gap-2.5 px-5 sm:gap-4 sm:px-8">
        <Link
          href="#beranda"
          onClick={() => setMobileOpen(false)}
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt sm:gap-3"
        >
          <SmartImage
            src={ASSETS.logo}
            alt=""
            className="size-9 shrink-0 object-contain sm:size-10"
            width={40}
            height={40}
          />
          <span className="max-w-[16ch] text-sm leading-tight font-bold tracking-tight text-ink-deep sm:max-w-none">
            DPUPKP Kota Yogyakarta
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="ml-auto hidden lg:block">
          <ul className="flex items-center gap-0.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}><a href={item.href} className={navLink}>{item.label}</a></li>
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href="/login"
            aria-label="Login Pegawai"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-hairline px-2.5 text-sm font-bold text-ink-deep transition-colors hover:border-cobalt hover:text-cobalt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt sm:px-4"
          >
            <LogIn aria-hidden="true" className="size-4 shrink-0" />
            <span>Login<span className="hidden sm:inline"> Pegawai</span></span>
          </Link>
          <button
            ref={menuButton}
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="landing-mobile-nav"
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-deep transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt lg:hidden"
          >
            {mobileOpen ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
          </button>
        </div>
      </div>

      <nav
        id="landing-mobile-nav"
        aria-label="Navigasi utama"
        hidden={!mobileOpen}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.25rem)] overflow-y-auto overscroll-contain border-y border-hairline-soft bg-canvas px-5 py-3 shadow-lg lg:hidden"
      >
        <ul className="mx-auto max-w-7xl space-y-1">
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                onClick={() => {
                  setMobileOpen(false);
                  requestAnimationFrame(() => document.getElementById(item.href.slice(1))?.focus({ preventScroll: true }));
                }}
                className={navLink}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
