import { redirect } from "next/navigation";
import { getSession, isSuperAdmin } from "@/lib/auth";
import { listProjectNews } from "@/lib/project-news";
import NewsManager from "./news-manager";

export default async function ProjectNewsPage() {
  const user = await getSession();
  if (!user) redirect("/login");
  if (!isSuperAdmin(user)) redirect("/dashboard");

  return <NewsManager initialNews={await listProjectNews()} />;
}
