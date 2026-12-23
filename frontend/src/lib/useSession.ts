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

interface SessionData {
  user: UserPublic | null;
  verifications: VerificationPublic[];
}

// Shared between all useSession() calls in the tab, so a new page does not go back to
// "loading" (and flash a spinner) while the user is already known. The token is stored
// with the data: if another account logs in on this tab, the old data is ignored.
let sessionCache: ({ token: string } & SessionData) | null = null;
type LiveData = { user: UserPublic; verifications: VerificationPublic[] };
let inFlight: { token: string; promise: Promise<LiveData> } | null = null;

function readCache(): SessionData | null {
  if (!sessionCache) return null;
  if (sessionCache.token !== (getToken() ?? "")) {
    sessionCache = null;
    return null;
  }
  return { user: sessionCache.user, verifications: sessionCache.verifications };
}

function writeCache(token: string, data: SessionData): void {
  sessionCache = { token, ...data };
}

// Share one /auth/me + /verifications/me pair between every hook on the page.
function fetchSession(token: string): Promise<LiveData> {
  if (!inFlight || inFlight.token !== token) {
    const request: Promise<LiveData> = Promise.all([
      api<UserPublic>("/auth/me"),
      api<VerificationPublic[]>("/verifications/me"),
    ]).then(([user, verifications]) => ({ user, verifications }));
    const entry = { token, promise: request };
    inFlight = entry;
    const clear = () => {
      if (inFlight === entry) inFlight = null;
    };
    request.then(clear, clear);
  }
  return inFlight.promise;
}

export function useSession(options: SessionOptions = {}): Session {
  const { requireAuth = false, adminOnly = false, redirectOnSuccess = true } = options;
  const router = useRouter();
  const pathname = usePathname();
  const [initial] = useState(readCache);
  const [loading, setLoading] = useState(initial === null);
  const [user, setUser] = useState<UserPublic | null>(initial?.user ?? null);
  const [verifications, setVerifications] = useState<VerificationPublic[]>(
    initial?.verifications ?? [],
  );

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) {
      writeCache("", { user: null, verifications: [] });
      setUser(null);
      setVerifications([]);
      setLoading(false);
      if (requireAuth) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      }
      return;
    }
    try {
      const data = await fetchSession(token);
      writeCache(token, data);
      setUser(data.user);
      setVerifications(data.verifications);
      setLoading(false);
      if (adminOnly && data.user.role !== "admin" && redirectOnSuccess) {
        router.replace("/");
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        if (getToken() === token) {
          clearToken();
          writeCache("", { user: null, verifications: [] });
        }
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

  // Shows cached data at once, then refetches in the background on every route change,
  // so a revoked verification or an expired token is picked up on the next navigation.
  useEffect(() => {
    void load();
  }, [load]);

  const logout = useCallback(() => {
    clearToken();
    writeCache("", { user: null, verifications: [] });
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
