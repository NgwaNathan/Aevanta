"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LockKeyhole } from "lucide-react";
import { Lockup } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormAlert } from "@/components/forms/fields";
import { describeStaffFailure, staffApi } from "@/lib/staff/api";
import { useAuth } from "./auth";

export function LoginForm() {
  const id = useId();
  const router = useRouter();
  const { status, signIn } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (status === "signed-in") router.replace("/dashboard");
  }, [status, router]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const res = await staffApi.login(
      String(form.get("username") ?? ""),
      String(form.get("password") ?? ""),
    );
    setPending(false);
    if (!res.ok) {
      setError(describeStaffFailure(res));
      return;
    }
    signIn(res.data.user);
    router.replace("/dashboard");
  }

  return (
    <div className="relative w-full max-w-sm">
      <Lockup className="mx-auto w-[210px]" />
      <form
        onSubmit={onSubmit}
        className="mt-10 border border-line bg-graphite p-7 shadow-2xl"
        noValidate
      >
        <p className="eyebrow flex items-center gap-3 text-signal">
          <span aria-hidden className="h-0.5 w-6 -skew-x-[26deg] bg-signal" />
          Operations
        </p>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-warm uppercase">
          Staff sign in
        </h1>
        <p className="mt-2 text-sm text-steel-light">
          For AEVANTA team members only.
        </p>

        <div className="mt-7 space-y-5">
          {error && <FormAlert>{error}</FormAlert>}
          <Field id={`${id}-u`} label="Username">
            <Input
              id={`${id}-u`}
              name="username"
              autoComplete="username"
              required
              autoFocus
            />
          </Field>
          <Field id={`${id}-p`} label="Password">
            <Input
              id={`${id}-p`}
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </Field>
        </div>

        <Button
          type="submit"
          className="mt-7 w-full"
          disabled={pending || status === "loading"}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <LockKeyhole aria-hidden />
          )}
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
