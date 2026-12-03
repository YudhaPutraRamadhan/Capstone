import { redirect } from "next/navigation";
import { getPasswordChangeAccount, readSessionCookie } from "@/lib/auth";
import { getSessionUser } from "@/lib/sessionUser";
import { canArchive } from "@/lib/archive-authorization";
import DashboardShell from "./shell";
import "./dashboard.css";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await readSessionCookie();
  if (session?.must_change_password) {
    redirect(await getPasswordChangeAccount(session) ? "/ganti-password" : "/login");
  }
  const user = await getSessionUser(session);
  if (!user) redirect("/login");
  if (!canArchive(user, "view")) redirect("/arsip");
  return <DashboardShell user={user}>{children}</DashboardShell>;
}
