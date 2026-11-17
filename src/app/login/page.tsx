import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import LoginForm from "./loginForm";

export default async function LoginPage() {
  if (await getSession()) redirect("/dashboard");
  return <LoginForm />;
}
