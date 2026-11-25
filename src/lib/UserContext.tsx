"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { SessionUser } from "@/types";
import { useRouter } from "next/navigation";

interface UserContextType {
  user: SessionUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setUser: (user: SessionUser | null) => void;
  logout: () => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: SessionUser | null;
}) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [previousInitialUser, setPreviousInitialUser] = useState(initialUser);
  const [loading, setLoading] = useState<boolean>(!initialUser);
  if (previousInitialUser !== initialUser) {
    setPreviousInitialUser(initialUser);
    setUser(initialUser);
  }
  const router = useRouter();

  const refreshUser = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/auth/me", {
        headers: { "Cache-Control": "no-cache" },
      });
      if (res.ok) {
        const data = await res.json();
        // Support both { user: SessionUser } and { data: SessionUser } formats
        const userData: SessionUser | null =
          data.user || data.data || (data.id && data.username ? data : null);
        setUser(userData);
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error("Gagal memuat sesi pengguna:", err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialUser) {
      queueMicrotask(() => {
        refreshUser();
      });
    }
  }, [initialUser, refreshUser]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });
    } catch (err) {
      console.error("Gagal melakukan logout:", err);
    } finally {
      setUser(null);
      router.push("/login");
      router.refresh();
    }
  }, [router]);

  return (
    <UserContext.Provider value={{ user, loading, refreshUser, setUser, logout }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser(): UserContextType {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}
