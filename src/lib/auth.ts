import { cookies } from "next/headers";
import type { SessionUser } from "@/types";

const COOKIE_NAME = "dpupkp_session";

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(COOKIE_NAME);
  if (!sessionCookie) return null;
  try {
    return JSON.parse(sessionCookie.value) as SessionUser;
  } catch {
    try {
      return JSON.parse(decodeURIComponent(sessionCookie.value)) as SessionUser;
    } catch {
      return null;
    }
  }
}

export function createSessionCookie(user: SessionUser): string {
  const value = JSON.stringify(user);
  return `${COOKIE_NAME}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`;
}

export function clearSessionCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function isSuperAdmin(user: SessionUser): boolean {
  return user.role_id === 1;
}

export function canEditProject(user: SessionUser, projectDivisionId: number): boolean {
  if (isSuperAdmin(user)) return true;
  return user.division_id === projectDivisionId;
}

export function canDeleteProject(user: SessionUser): boolean {
  return isSuperAdmin(user);
}
