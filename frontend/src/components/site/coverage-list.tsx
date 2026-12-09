"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, MapPin } from "lucide-react";
import { api, type ApiResult } from "@/lib/api/client";
import type { CoverageEntry } from "@/lib/api/types";
import { countryName } from "@/content/countries";
import { services } from "@/content/services";

const serviceName = Object.fromEntries(services.map((s) => [s.code, s.name.replace("AEVANTA ", "")]));

/** Confirmed coverage from the backend. Shows nothing it hasn't been told. */
export function CoverageList() {
  const [result, setResult] = useState<ApiResult<CoverageEntry[]> | null>(null);

  useEffect(() => {
    let active = true;
    api.coverage().then((r) => active && setResult(r));
    return () => {
      active = false;
    };
  }, []);

  if (!result) {
    return (
      <p className="flex items-center gap-3 text-sm text-steel-light" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading confirmed locations…
      </p>
    );
  }

  if (!result.ok || result.data.length === 0) {
    return (
      <div className="border border-line border-l-2 border-l-signal bg-obsidian p-8">
        <p className="font-display text-lg font-bold text-warm">Published coverage is being confirmed</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-steel-light">
          We&apos;re finalising the list of locations and routes we publish here. In the meantime, our team can confirm whether we serve your route.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <Link href="/shipping#rates" className="text-signal hover:text-warm">Request rates for your route →</Link>
          <Link href="/contact" className="text-signal hover:text-warm">Ask our team →</Link>
        </div>
      </div>
    );
  }

  const byCountry = new Map<string, CoverageEntry[]>();
  for (const entry of result.data) byCountry.set(entry.country_code, [...(byCountry.get(entry.country_code) ?? []), entry]);

  return (
    <ul className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
      {[...byCountry.entries()].map(([code, entries]) => (
        <li key={code} className="bg-obsidian p-6">
          <p className="font-display text-lg font-bold text-warm">{countryName(code)}</p>
          <ul className="mt-4 space-y-3">
            {entries.map((e, i) => (
              <li key={i} className="text-sm">
                <span className="flex items-center gap-2 text-mist">
                  <MapPin className="size-4 text-signal" aria-hidden />
                  {e.city || "Nationwide"}
                </span>
                {e.services.length > 0 && (
                  <span className="mt-1 block pl-6 text-xs text-steel-light">{e.services.map((s) => serviceName[s] ?? s).join(" · ")}</span>
                )}
                {e.notes && <span className="mt-1 block pl-6 text-xs text-steel-light">{e.notes}</span>}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
