"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity, BookOpen, Building2, ChevronLeft, ChevronRight, FileSpreadsheet,
  HelpCircle, History, LayoutDashboard, Loader2, LogOut, Menu, MessageSquare, Newspaper,
  PlusCircle, Users, X, type LucideIcon,
} from "lucide-react";
import type { SessionUser } from "@/types";
import { UserProvider } from "@/lib/UserContext";
import { canArchive, isArchiveAdministrator } from "@/lib/archive-authorization";
import ModalDialog from "@/components/ModalDialog";

const workspaceItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Tambah Arsip", href: "/dashboard/tambah", icon: PlusCircle },
];
const adminItems = [
  { name: "Kelola Pengguna", href: "/dashboard/users", icon: Users },
  { name: "Kelola Bidang/UPT", href: "/dashboard/bidang", icon: Building2 },
  { name: "Kelola Warta Proyek", href: "/dashboard/warta-proyek", icon: Newspaper },
  { name: "Kotak Aspirasi", href: "/dashboard/aspirasi", icon: MessageSquare },
  { name: "Log Aktivitas", href: "/dashboard/log-aktivitas", icon: History },
  { name: "Pemantauan Sistem", href: "/dashboard/operasional", icon: Activity },
  { name: "Buku Tamu", href: "/dashboard/buku-tamu", icon: BookOpen },
];
const helpItem = { name: "Panduan", href: "/dashboard/panduan", icon: HelpCircle };
const catalogItem = { name: "Katalog Arsip Publik", href: "/arsip", icon: FileSpreadsheet };

export default function DashboardShell({ children, user }: { children: React.ReactNode; user: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const isSuperAdmin = isArchiveAdministrator(user);

  useEffect(() => {
    queueMicrotask(() => {
      try { setSidebarCollapsed(localStorage.getItem("dpupkp_sidebar_collapsed") === "true"); } catch { /* Optional preference. */ }
    });
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileMenuOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function toggleSidebar() {
    const collapsed = !sidebarCollapsed;
    setSidebarCollapsed(collapsed);
    try { localStorage.setItem("dpupkp_sidebar_collapsed", String(collapsed)); } catch { /* Optional preference. */ }
  }

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError(false);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Logout gagal");
      router.replace("/login");
      router.refresh();
    } catch {
      setIsLoggingOut(false);
      setMobileMenuOpen(false);
      setLogoutError(true);
    }
  }

  function navLinks(items: { name: string; href: string; icon: LucideIcon }[], collapsed: boolean, dismiss?: () => void) {
    return items.map(({ name, href, icon: Icon }) => {
      const current = pathname === href;
      const selected = href === "/dashboard" ? current || /^\/dashboard\/\d+(\/|$)/.test(pathname ?? "") : current || pathname?.startsWith(href + "/");
      return (
        <Link
          key={href}
          href={href}
          onClick={dismiss}
          aria-current={current ? "page" : undefined}
          aria-label={collapsed ? name : undefined}
          title={collapsed ? name : undefined}
          className={`dash-nav-link ${selected ? "dash-nav-selected" : ""} ${collapsed ? "justify-center" : "gap-3 px-3"}`}
        >
          <Icon aria-hidden="true" className="size-[18px] shrink-0" />
          {!collapsed && <span>{name}</span>}
        </Link>
      );
    });
  }

  function sidebar(collapsed: boolean, dismiss?: () => void) {
    const primary = canArchive(user, "create") ? workspaceItems : [workspaceItems[0], catalogItem];
    return (
      <>
        <div className={`flex h-18 shrink-0 items-center border-b border-white/12 ${collapsed ? "justify-center px-2" : "justify-between gap-2 px-4"}`}>
          {!collapsed && (
            <Link href="/dashboard" onClick={dismiss} className="flex min-w-0 items-center gap-2.5 rounded-md text-white">
              <Image src="/landing/logo_dpupkp.png" alt="" width={32} height={36} className="h-9 w-8 shrink-0 object-contain" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">DPUPKP</span>
                <span className="block text-xs text-slate-300">Kota Yogyakarta</span>
              </span>
            </Link>
          )}
          {dismiss ? (
            <button type="button" className="dash-side-icon" onClick={dismiss} aria-label="Tutup Menu" data-dialog-autofocus>
              <X aria-hidden="true" className="size-5" />
            </button>
          ) : (
            <button type="button" className="dash-side-icon" onClick={toggleSidebar} aria-label={collapsed ? "Perluas Sidebar" : "Perkecil Sidebar"} title={collapsed ? "Perluas Sidebar" : "Perkecil Sidebar"}>
              {collapsed ? <ChevronRight aria-hidden="true" className="size-5" /> : <ChevronLeft aria-hidden="true" className="size-5" />}
            </button>
          )}
        </div>

        <nav aria-label="Menu dashboard" className={`flex-1 space-y-4 overflow-y-auto py-4 ${collapsed ? "px-2.5" : "px-3"}`}>
          <div className="space-y-1">{navLinks(primary, collapsed, dismiss)}</div>
          {isSuperAdmin && (
            <div className="space-y-1 border-t border-white/12 pt-4">
              {!collapsed && <p className="px-3 pb-1 text-xs font-medium text-slate-300">Administrasi</p>}
              {navLinks(adminItems, collapsed, dismiss)}
            </div>
          )}
          <div className="space-y-1 border-t border-white/12 pt-4">{navLinks([helpItem], collapsed, dismiss)}</div>
        </nav>

        <div className={`space-y-3 border-t border-white/12 py-4 ${collapsed ? "px-2.5" : "px-4"}`}>
          <div className={`flex items-center gap-2.5 ${collapsed ? "justify-center" : ""}`}>
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/12 text-sm font-semibold text-white">
              {user.name?.charAt(0).toUpperCase() || "U"}
            </span>
            <div className={collapsed ? "sr-only" : "min-w-0"}>
              <p title={user.name} className="truncate text-sm font-semibold text-white">{user.name}</p>
              <p className="truncate text-xs text-slate-300">{user.role_name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            aria-label="Keluar dari Akun"
            title={collapsed ? "Keluar dari Akun" : undefined}
            className={`dash-nav-link w-full border border-white/18 ${collapsed ? "justify-center" : "gap-2.5 px-3"}`}
          >
            {isLoggingOut ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <LogOut aria-hidden="true" className="size-4" />}
            {!collapsed && (isLoggingOut ? "Keluar…" : "Keluar")}
          </button>
        </div>
      </>
    );
  }

  return (
    <UserProvider initialUser={user}>
      <div className="dashboard-workspace min-h-dvh bg-background text-ink-deep">
        <a href="#dashboard-content" className="sr-only z-60 rounded-md bg-canvas p-3 font-semibold text-cobalt-deep focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          Lewati ke isi halaman
        </a>
        <aside className={`dashboard-sidebar fixed inset-y-0 left-0 z-40 hidden flex-col lg:flex ${sidebarCollapsed ? "w-20" : "w-64"}`}>
          {sidebar(sidebarCollapsed)}
        </aside>
        {mobileMenuOpen && (
          <ModalDialog labelledBy="dashboard-menu-title" className="dashboard-workspace dashboard-drawer" onDismiss={() => setMobileMenuOpen(false)} dismissOnBackdrop>
            <h2 id="dashboard-menu-title" className="sr-only">Menu dashboard</h2>
            {sidebar(false, () => setMobileMenuOpen(false))}
          </ModalDialog>
        )}
        <div className={`flex min-h-dvh min-w-0 flex-col ${sidebarCollapsed ? "lg:ml-20" : "lg:ml-64"}`}>
          <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-hairline-soft bg-canvas px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <button type="button" aria-label="Buka Menu" aria-haspopup="dialog" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(true)} className="dash-icon-button -ml-1 lg:hidden">
                <Menu aria-hidden="true" className="size-5" />
              </button>
              <span className="text-sm font-semibold sm:text-base">Sistem Arsip Pekerjaan</span>
            </div>
            <p className="hidden max-w-[45%] text-right text-sm text-steel sm:block">
              {isSuperAdmin ? "Super Admin" : user.division_name || user.role_name || "Staf"}
            </p>
          </header>
          <main id="dashboard-content" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[94rem] flex-1 px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
            {logoutError && (
              <p role="alert" className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
                Sesi belum berhasil diakhiri. Silakan coba keluar lagi.
              </p>
            )}
            {children}
          </main>
        </div>
      </div>
    </UserProvider>
  );
}
