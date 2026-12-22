"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, ApiError, clearToken, getToken } from "@/lib/api";
import type { UserPublic, VerificationPublic } from "@/lib/types";

export interface Session {
  loading: boolean;
  user: UserPublic | null;
  verifications: VerificationPublic[];
  buyerVerified: boolean;
  sellerVerified: boolean;
  isAdmin: boolean;
  refresh: () => Promise<void>;
  logout: () => void;
}

interface SessionOptions {
  requireAuth?: boolean;
  adminOnly?: boolean;
  redirectOnSuccess?: boolean;
}

export function useSession(options: SessionOptions = {}): Session {
  const { requireAuth = false, adminOnly = false, redirectOnSuccess = true } = options;
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [verifications, setVerifications] = useState<VerificationPublic[]>([]);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setVerifications([]);
      setLoading(false);
      if (requireAuth) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      }
      return;
    }
    try {
      const [me, myVerifications] = await Promise.all([
        api<UserPublic>("/auth/me"),
        api<VerificationPublic[]>("/verifications/me"),
      ]);
      setUser(me);
      setVerifications(myVerifications);
      setLoading(false);
      if (adminOnly && me.role !== "admin" && redirectOnSuccess) {
        router.replace("/");
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearToken();
        setUser(null);
        setVerifications([]);
        setLoading(false);
        if (requireAuth || adminOnly) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        }
        return;
      }
      setLoading(false);
    }
  }, [adminOnly, pathname, redirectOnSuccess, requireAuth, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    setVerifications([]);
    router.push("/");
    router.refresh();
  }, [router]);

  const buyerVerified = verifications.some(
    (item) => item.kind === "buyer" && item.status === "verified",
  );
  const sellerVerified = verifications.some(
    (item) => item.kind === "seller" && item.status === "verified",
  );

  return {
    loading,
    user,
    verifications,
    buyerVerified,
    sellerVerified,
    isAdmin: user?.role === "admin",
    refresh: load,
    logout,
  };
}
