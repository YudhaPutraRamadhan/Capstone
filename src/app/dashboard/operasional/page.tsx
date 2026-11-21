import { redirect } from "next/navigation";
import { getSession, isSuperAdmin } from "@/lib/auth";
import OperationsPanel from "./panel";

export default async function OperationsPage() {
  if (!isSuperAdmin(await getSession())) redirect("/dashboard");
  return <OperationsPanel />;
}
