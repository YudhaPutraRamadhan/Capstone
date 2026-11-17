import { redirect } from "next/navigation";
import { getPasswordChangeAccount } from "@/lib/auth";
import ChangePasswordForm from "./changePasswordForm";

export default async function ChangePasswordPage() {
  const account = await getPasswordChangeAccount();
  if (!account) redirect("/login");
  return <ChangePasswordForm username={account.username} />;
}
