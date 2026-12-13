"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { staffApi } from "@/lib/staff/api";
import type { StaffUser } from "@/lib/staff/types";

type AuthState =
  | { status: "loading"; user: null }
  | { status: "signed-in"; user: StaffUser }
  | { status: "signed-out"; user: null };

type AuthContextValue = AuthState & {
  signIn: (user: StaffUser) => void;
  signOut: () => Promise<void>;
  /** Call when any request comes back unauthorized (session expired). */
  expire: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    status: "loading",
    user: null,
  });
  const router = useRouter();

  useEffect(() => {
    let active = true;
    staffApi.me().then((res) => {
      if (!active) return;
      setState(
        res.ok
          ? { status: "signed-in", user: res.data.user }
          : { status: "signed-out", user: null },
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(
    (user: StaffUser) => setState({ status: "signed-in", user }),
    [],
  );
  const expire = useCallback(
    () => setState({ status: "signed-out", user: null }),
    [],
  );
  const signOut = useCallback(async () => {
    await staffApi.logout();
    setState({ status: "signed-out", user: null });
    router.replace("/dashboard/login");
  }, [router]);

  const value = useMemo(
    () => ({ ...state, signIn, signOut, expire }),
    [state, signIn, signOut, expire],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
