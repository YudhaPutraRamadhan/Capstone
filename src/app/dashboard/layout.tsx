import { redirect } from "next/navigation";
import { getSession, readSessionCookie } from "@/lib/auth";
import { canArchive } from "@/lib/archive-authorization";
import DashboardShell from "./shell";
import "./dashboard.css";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if ((await readSessionCookie())?.must_change_password) redirect("/ganti-password");
  const user = await getSession();
  if (!user) redirect("/login");
  if (!canArchive(user, "view")) redirect("/arsip");
  return <DashboardShell user={user}>{children}</DashboardShell>;
}
