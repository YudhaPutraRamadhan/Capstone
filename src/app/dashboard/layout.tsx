"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  Building2,
  LayoutDashboard,
  Database,
  PlusCircle,
  Users,
  HelpCircle,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  User as UserIcon,
  Loader2,
  FolderOpen,
  MessageSquare,
  History,
  FileSpreadsheet,
  BookOpen,
} from "lucide-react";
import type { SessionUser } from "@/types";
import { UserProvider } from "@/lib/UserContext";

function DashboardLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Fetch authenticated user
  const fetchUser = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/auth/me", {
        headers: { "Cache-Control": "no-cache" },
      });

      if (!res.ok) {
        router.replace("/login");
        return;
      }

      const data = await res.json();
      const userData: SessionUser | null =
        data.user || data.data || (data.id && data.username ? data : null);

      if (!userData) {
        router.replace("/login");
        return;
      }

      setUser(userData);
    } catch (err) {
      console.error("Gagal memeriksa otentikasi:", err);
      router.replace("/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Defer ke microtask agar setState tidak dipanggil secara sinkron
    // di dalam body effect (aturan react-hooks/set-state-in-effect).
    queueMicrotask(() => {
      fetchUser();
    });
  }, [fetchUser]);

  // Close mobile sidebar on route change
  useEffect(() => {
    queueMicrotask(() => {
      setMobileMenuOpen(false);
    });
  }, [pathname, searchParams]);

  // Handle Logout
  const handleLogout = async () => {
    if (isLoggingOut) return;
    try {
      setIsLoggingOut(true);
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (err) {
      console.error("Gagal logout:", err);
    } finally {
      setUser(null);
      router.replace("/login");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0a1317] text-white shadow-md animate-pulse">
            <Building2 className="h-6 w-6" />
          </div>
          <p className="text-xs font-bold text-[#5d6c7b] tracking-wider uppercase">
            Memuat Sistem DPUPKP...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const isSuperAdmin = user.role_id === 1;
  const currentView = searchParams.get("view");

  const navigationItems = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
      active: pathname === "/dashboard" && (!currentView || currentView !== "arsip"),
    },
    {
      name: "Data Arsip",
      href: "/dashboard?view=arsip",
      icon: Database,
      active: pathname === "/dashboard" && currentView === "arsip",
    },
    ...(user.role_id !== 3
      ? [
          {
            name: "Tambah Arsip",
            href: "/dashboard/tambah",
            icon: PlusCircle,
            active: pathname.startsWith("/dashboard/tambah"),
          },
        ]
      : [
          {
            name: "Arsip 16 Kolom",
            href: "/arsip",
            icon: FileSpreadsheet,
            active: pathname.startsWith("/arsip"),
          },
        ]),
    ...(isSuperAdmin
      ? [
          {
            name: "Kelola Pengguna",
            href: "/dashboard/users",
            icon: Users,
            active: pathname.startsWith("/dashboard/users"),
          },
          {
            name: "Kotak Aspirasi",
            href: "/dashboard/aspirasi",
            icon: MessageSquare,
            active: pathname.startsWith("/dashboard/aspirasi"),
          },
          {
            name: "Log Aktivitas",
            href: "/dashboard/log-aktivitas",
            icon: History,
            active: pathname.startsWith("/dashboard/log-aktivitas"),
          },
          {
            name: "Buku Tamu",
            href: "/dashboard/buku-tamu",
            icon: BookOpen,
            active: pathname.startsWith("/dashboard/buku-tamu"),
          },
        ]
      : []),
    {
      name: "Panduan",
      href: "/dashboard/panduan",
      icon: HelpCircle,
      active: pathname.startsWith("/dashboard/panduan"),
    },
  ];

  const sidebarWidthClass = sidebarCollapsed ? "w-20" : "w-64";
  const contentPlClass = sidebarCollapsed ? "lg:pl-20" : "lg:pl-64";

  return (
    <UserProvider initialUser={user}>
      <div className="min-h-screen bg-[#f8fafc] text-[#1c1e21] antialiased">
        {/* Mobile Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-[#0a1317]/50 backdrop-blur-xs transition-opacity lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* SIDEBAR - 100% FIXED TO VIEWPORT */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex h-screen flex-col border-r border-[#dee3e9] bg-white transition-all duration-200 ease-in-out ${sidebarWidthClass} ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          {/* Brand Header */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#dee3e9] px-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 overflow-hidden text-left focus:outline-none"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0a1317] text-white">
                <Building2 className="h-5 w-5" />
              </div>
              {(!sidebarCollapsed || mobileMenuOpen) && (
                <div className="flex flex-col overflow-hidden">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold tracking-tight text-[#0a1317] text-sm">
                      DPUPKP
                    </span>
                    <span className="rounded-full bg-[#f1f4f7] px-2 py-0.5 text-[10px] font-bold text-[#5d6c7b] border border-[#dee3e9]">
                      YOGYA
                    </span>
                  </div>
                  <span className="truncate text-[11px] font-medium text-[#5d6c7b]">
                    Sistem Arsip Terintegrasi
                  </span>
                </div>
              )}
            </Link>

            {/* Mobile close button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-full p-1.5 text-[#5d6c7b] hover:bg-[#f1f4f7] hover:text-[#0a1317] lg:hidden"
              aria-label="Tutup Menu"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Desktop collapse toggle */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="hidden rounded-full p-1.5 text-[#5d6c7b] hover:bg-[#f1f4f7] hover:text-[#0a1317] lg:block"
              title={sidebarCollapsed ? "Perluas Sidebar" : "Perkecil Sidebar"}
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* User Division Pill Strip */}
          {(!sidebarCollapsed || mobileMenuOpen) && (
            <div className="border-b border-[#dee3e9] bg-[#f8fafc] px-4 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5d6c7b]">
                <FolderOpen className="h-3.5 w-3.5 text-[#0064e0] shrink-0" />
                <span className="truncate">
                  {isSuperAdmin
                    ? "Portal Seluruh Bidang & UPT"
                    : user.division_name || "Unit Kerja DPUPKP"}
                </span>
              </div>
            </div>
          )}

          {/* Navigation Links - Scrollable internally if height is constrained */}
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  title={sidebarCollapsed ? item.name : undefined}
                  className={`group relative flex items-center gap-3 rounded-full px-3.5 py-2.5 text-xs font-bold transition-all ${
                    item.active
                      ? "bg-[#0a1317] text-white shadow-xs"
                      : "text-[#444950] hover:bg-[#f1f4f7] hover:text-[#0a1317]"
                  } ${sidebarCollapsed ? "justify-center px-2" : ""}`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      item.active ? "text-white" : "text-[#5d6c7b] group-hover:text-[#0a1317]"
                    }`}
                  />
                  {(!sidebarCollapsed || mobileMenuOpen) && (
                    <span className="truncate">{item.name}</span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* USER PROFILE & LOGOUT - PINNED AT THE BOTTOM (ZERO SCROLL NEEDED) */}
          <div className="shrink-0 border-t border-[#dee3e9] bg-white p-3">
            {/* User Mini Profile */}
            <div
              className={`mb-2.5 flex items-center gap-2.5 rounded-2xl bg-[#f8fafc] border border-[#dee3e9] p-2.5 ${
                sidebarCollapsed ? "justify-center p-2" : ""
              }`}
            >
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0a1317] text-white font-bold text-xs">
                {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                    isSuperAdmin ? "bg-[#f7b928]" : "bg-[#31a24c]"
                  }`}
                />
              </div>

              {(!sidebarCollapsed || mobileMenuOpen) && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#0a1317] leading-tight">
                    {user.name}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="rounded-full bg-white px-2 py-0.2 text-[10px] font-bold text-[#5d6c7b] border border-[#dee3e9]">
                      {user.role_name}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Logout Button - prominent and immediate */}
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className={`flex w-full items-center gap-2 rounded-full border border-[#dee3e9] px-3 py-2 text-xs font-bold text-[#e41e3f] transition-all hover:bg-[#fff0f2] hover:border-[#fca5a5] active:bg-[#ffe4e6] disabled:opacity-50 cursor-pointer ${
                sidebarCollapsed ? "justify-center px-2" : "justify-center"
              }`}
              title="Keluar dari Akun"
            >
              {isLoggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-[#e41e3f]" />
              ) : (
                <LogOut className="h-3.5 w-3.5 shrink-0 text-[#e41e3f]" />
              )}
              {(!sidebarCollapsed || mobileMenuOpen) && (
                <span>{isLoggingOut ? "Keluar..." : "Keluar (Logout)"}</span>
              )}
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT WRAPPER - Offset by fixed sidebar width */}
        <div className={`flex min-h-screen flex-1 flex-col transition-all duration-200 ${contentPlClass}`}>
          {/* Top Header Bar */}
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-[#dee3e9] bg-white/95 px-4 sm:px-6 backdrop-blur-md">
            <div className="flex items-center gap-3">
              {/* Mobile menu trigger */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-full p-2 text-[#5d6c7b] hover:bg-[#f1f4f7] hover:text-[#0a1317] focus:outline-none lg:hidden"
                aria-label="Buka Menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Title Header */}
              <div>
                <h1 className="text-sm sm:text-base font-bold text-[#0a1317] flex items-center gap-2 leading-tight">
                  <span className="hidden sm:inline text-[#5d6c7b] font-medium">DPUPKP Kota Yogyakarta</span>
                  <span className="hidden sm:inline text-[#ced0d4]">•</span>
                  <span>Sistem Arsip Proyek Strategis</span>
                </h1>
                <p className="text-[11px] text-[#5d6c7b] hidden sm:block">
                  Pusat Pengelolaan Dokumen & Arsip Infrastruktur Berbasis RBAC
                </p>
              </div>
            </div>

            {/* Right side role & status badge */}
            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex flex-col items-end text-right">
                <span className="text-xs font-bold text-[#0a1317]">{user.name}</span>
                <span className="text-[11px] text-[#5d6c7b] font-medium">
                  {isSuperAdmin
                    ? "Administrator Utama"
                    : user.division_name || "Staf Unit Kerja"}
                </span>
              </div>

              <div
                className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold border ${
                  isSuperAdmin
                    ? "bg-[#fffbeb] text-[#a16207] border-[#fef08a]"
                    : "bg-[#f1f4f7] text-[#1c1e21] border-[#dee3e9]"
                }`}
              >
                {isSuperAdmin ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#f7b928]" />
                ) : (
                  <UserIcon className="h-3.5 w-3.5 text-[#5d6c7b]" />
                )}
                <span>{user.role_name}</span>
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl animate-fade-in">{children}</div>
          </main>
        </div>
      </div>
    </UserProvider>
  );
}

export default function DashboardLayout({
  children,
}: LayoutProps<"/dashboard">) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full items-center justify-center bg-[#f8fafc]">
          <Loader2 className="h-6 w-6 animate-spin text-[#0a1317]" />
        </div>
      }
    >
      <DashboardLayoutContent>{children}</DashboardLayoutContent>
    </Suspense>
  );
}
