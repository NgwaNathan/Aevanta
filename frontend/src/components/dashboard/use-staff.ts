"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { describeStaffFailure, type StaffResult } from "@/lib/staff/api";
import { useAuth } from "./auth";

/**
 * Load staff data, refetching whenever `deps` change. Keeps the previous data while
 * refetching (so charts hold their frame instead of flashing), and signs the user
 * out if the session has expired. With `pollMs`, quietly refreshes on that interval
 * while the tab is visible (failures are ignored until the next tick).
 */
export function useStaffQuery<T>(
  load: () => Promise<StaffResult<T>>,
  deps: readonly unknown[],
  { pollMs }: { pollMs?: number } = {},
) {
  const { expire } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const loadRef = useRef(load);
  useLayoutEffect(() => {
    loadRef.current = load;
  });

  const key = `${JSON.stringify(deps)}#${nonce}`;
  useEffect(() => {
    let stale = false; // a newer request supersedes this one
    loadRef.current().then((res) => {
      if (stale) return;
      setSettledKey(key);
      if (res.ok) {
        setData(res.data);
        setError(null);
      } else if (res.kind === "unauthorized") {
        expire();
      } else {
        setError(describeStaffFailure(res));
      }
    });
    const timer = pollMs
      ? setInterval(() => {
          if (document.visibilityState !== "visible") return;
          loadRef.current().then((res) => {
            if (stale) return;
            if (res.ok) setData(res.data);
            else if (res.kind === "unauthorized") expire();
          });
        }, pollMs)
      : undefined;
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [key, expire, pollMs]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, setData, error, loading: settledKey !== key, reload };
}

/** Wrap a mutation so an expired session signs the user out; returns an error message or null. */
export function useStaffMutation() {
  const { expire } = useAuth();
  return useCallback(
    async <T>(
      call: Promise<StaffResult<T>>,
    ): Promise<
      | { ok: true; data: T }
      | {
          ok: false;
          message: string;
          result: Exclude<StaffResult<T>, { ok: true }>;
        }
    > => {
      const res = await call;
      if (res.ok) return res;
      if (res.kind === "unauthorized") expire();
      return { ok: false, message: describeStaffFailure(res), result: res };
    },
    [expire],
  );
}
