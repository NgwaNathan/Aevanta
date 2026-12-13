"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  Table2,
  LineChart,
} from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Dashboard charts, following the dataviz method:
 *  - colours by job: two validated categorical slots (--color-chart-1/2); single-series bars use slot 1 only
 *  - thin marks: 2px lines, ≥8px end dots with a 2px surface ring, ≤24px bars with a 4px rounded data end
 *  - one y-axis, hairline solid grid, text in text tokens (never the series colour)
 *  - hover layer: crosshair + one tooltip listing every series; keyboard arrows do the same
 *  - every chart has a table-view twin (ChartCard toggle)
 */

const SURFACE = "#1a1a1d"; // bg-graphite — chart card surface
const fmt = new Intl.NumberFormat("en");
const dayFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const longDayFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export const formatNumber = (n: number) => fmt.format(n);
const parseDay = (iso: string) => new Date(`${iso}T00:00:00Z`);

function niceMax(max: number) {
  if (max <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= max) return m * pow;
  return 10 * pow;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry.contentRect.width)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/* ------------------------------------------------------------------ Card */

export function ChartCard({
  title,
  subtitle,
  legend,
  table,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  legend?: React.ReactNode;
  table: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn("border border-line bg-graphite p-5 sm:p-6", className)}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2
            id={headingId}
            className="font-display text-base font-bold text-warm"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-xs text-steel-light">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setView(view === "chart" ? "table" : "chart")}
          aria-pressed={view === "table"}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-line-strong px-2.5 py-1.5 text-xs text-steel-light transition-colors hover:border-line-bright hover:text-warm focus-visible:outline-2 focus-visible:outline-signal"
        >
          {view === "chart" ? (
            <Table2 className="size-3.5" aria-hidden />
          ) : (
            <LineChart className="size-3.5" aria-hidden />
          )}
          {view === "chart" ? "Table" : "Chart"}
        </button>
      </div>
      {legend && view === "chart" && <div className="mt-4">{legend}</div>}
      <div className="mt-5">{view === "chart" ? children : table}</div>
    </section>
  );
}

export function Legend({
  items,
}: {
  items: { label: string; color: string; shape?: "line" | "rect" }[];
}) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-steel-light">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2">
          <span
            aria-hidden
            className={cn(
              it.shape === "rect"
                ? "size-2.5 rounded-[2px]"
                : "h-0.5 w-4 rounded-full",
            )}
            style={{ background: it.color }}
          />
          {it.label}
        </li>
      ))}
    </ul>
  );
}

export function DataTable({
  columns,
  rows,
}: {
  columns: { label: string; numeric?: boolean }[];
  rows: (string | number)[][];
}) {
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-graphite">
          <tr className="border-b border-line-strong text-xs text-steel">
            {columns.map((c) => (
              <th
                key={c.label}
                scope="col"
                className={cn(
                  "py-2 pr-4 font-medium",
                  c.numeric && "text-right",
                )}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/70 last:border-0">
              {r.map((cell, j) => (
                <td
                  key={j}
                  className={cn(
                    "py-2 pr-4 text-mist",
                    columns[j]?.numeric && "text-right tabular-nums",
                  )}
                >
                  {typeof cell === "number" ? formatNumber(cell) : cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------------------------------------------- Time series */

type Series<K extends string> = {
  key: K;
  label: string;
  color: string;
  area?: boolean;
};

export function TimeSeriesChart<K extends string>({
  data,
  series,
  height = 240,
  label,
}: {
  data: ({ date: string } & Record<K, number>)[];
  series: Series<K>[];
  height?: number;
  label: string;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const AXIS = 28;
  const PAD = { top: 12, right: 40, left: 36 };
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height;
  const n = data.length;
  const max = niceMax(
    Math.max(1, ...data.flatMap((d) => series.map((s) => d[s.key]))),
  );
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(max * t));

  const x = (i: number) =>
    PAD.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const path = (k: K) =>
    data
      .map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`)
      .join("");
  const xTickEvery = Math.max(
    1,
    Math.ceil(n / Math.max(2, Math.floor(plotW / 90))),
  );

  function indexAt(clientX: number, el: Element) {
    const rect = el.getBoundingClientRect();
    const rel = clientX - rect.left - PAD.left;
    return Math.min(
      n - 1,
      Math.max(0, Math.round((rel / Math.max(1, plotW)) * (n - 1))),
    );
  }

  const active = hover ?? null;
  const tipLeft =
    active !== null ? Math.min(Math.max(x(active) + 12, 0), width - 180) : 0;
  const tipFlip = active !== null && x(active) + 190 > width;

  return (
    <div ref={wrapRef} className="relative select-none">
      {width > 0 && n > 0 && (
        <svg
          width={width}
          height={PAD.top + plotH + AXIS}
          role="img"
          aria-label={label}
          tabIndex={0}
          className="block overflow-visible focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal"
          onPointerMove={(e) => setHover(indexAt(e.clientX, e.currentTarget))}
          onPointerLeave={() => setHover(null)}
          onFocus={() => setHover(n - 1)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft")
              setHover((h) => Math.max(0, (h ?? n - 1) - 1));
            if (e.key === "ArrowRight")
              setHover((h) => Math.min(n - 1, (h ?? 0) + 1));
            if (e.key === "Home") setHover(0);
            if (e.key === "End") setHover(n - 1);
          }}
        >
          {/* grid + y ticks */}
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={PAD.left + plotW}
                y1={y(t)}
                y2={y(t)}
                stroke={
                  t === 0
                    ? "var(--color-chart-axis)"
                    : "var(--color-chart-grid)"
                }
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text
                x={PAD.left - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-steel text-[11px] tabular-nums"
              >
                {formatNumber(t)}
              </text>
            </g>
          ))}
          {/* x ticks */}
          {data.map((d, i) => {
            // Evenly spaced ticks, always including the last day; drop a regular tick that would crowd it.
            const show =
              i === n - 1 ||
              (i % xTickEvery === 0 && n - 1 - i >= xTickEvery / 2);
            return show ? (
              <text
                key={d.date}
                x={x(i)}
                y={PAD.top + plotH + 18}
                textAnchor={i === n - 1 ? "end" : i === 0 ? "start" : "middle"}
                className="fill-steel text-[11px]"
              >
                {dayFmt.format(parseDay(d.date))}
              </text>
            ) : null;
          })}
          {/* areas then lines */}
          {series.map((s) =>
            s.area ? (
              <path
                key={`${s.key}-area`}
                d={`${path(s.key)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`}
                fill={s.color}
                opacity={0.1}
              />
            ) : null,
          )}
          {series.map((s) => (
            <path
              key={s.key}
              d={path(s.key)}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {/* end dots + end labels (selective direct labels) */}
          {series.map((s, si) => {
            const v = data[n - 1][s.key];
            const other = series.find((o) => o.key !== s.key);
            const collide =
              other && Math.abs(y(data[n - 1][other.key]) - y(v)) < 14;
            const dy = collide ? (si === 0 ? -8 : 8) : 0;
            return (
              <g key={`${s.key}-end`}>
                <circle
                  cx={x(n - 1)}
                  cy={y(v)}
                  r={4}
                  fill={s.color}
                  stroke={SURFACE}
                  strokeWidth={2}
                />
                <text
                  x={x(n - 1) + 10}
                  y={y(v) + dy}
                  dy="0.32em"
                  className="fill-mist text-[11px] font-semibold tabular-nums"
                >
                  {formatNumber(v)}
                </text>
              </g>
            );
          })}
          {/* crosshair */}
          {active !== null && (
            <g pointerEvents="none">
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD.top}
                y2={PAD.top + plotH}
                stroke="var(--color-mist)"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
              {series.map((s) => (
                <circle
                  key={s.key}
                  cx={x(active)}
                  cy={y(data[active][s.key])}
                  r={4}
                  fill={s.color}
                  stroke={SURFACE}
                  strokeWidth={2}
                />
              ))}
            </g>
          )}
        </svg>
      )}
      {active !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 w-44 border border-line-strong bg-obsidian/95 px-3 py-2.5 shadow-xl"
          style={{ left: tipFlip ? x(active) - 188 : tipLeft }}
        >
          <p className="text-[11px] text-steel-light">
            {longDayFmt.format(parseDay(data[active].date))}
          </p>
          <ul className="mt-1.5 space-y-1">
            {series.map((s) => (
              <li key={s.key} className="flex items-center gap-2 text-xs">
                <span
                  aria-hidden
                  className="h-0.5 w-3 rounded-full"
                  style={{ background: s.color }}
                />
                <span className="font-semibold text-warm tabular-nums">
                  {formatNumber(data[active][s.key])}
                </span>
                <span className="text-steel-light">{s.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------- Horizontal bars */

export function BarList({
  rows,
  color = "var(--color-chart-1)",
  label,
}: {
  rows: { key: string; label: React.ReactNode; value: number; hint?: string }[];
  color?: string;
  label: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul aria-label={label} className="space-y-1">
      {rows.map((r) => {
        const pct = (r.value / max) * 100;
        return (
          <li
            key={r.key}
            tabIndex={0}
            title={r.hint ?? `${formatNumber(r.value)}`}
            aria-label={`${typeof r.label === "string" ? r.label : r.key}: ${formatNumber(r.value)}`}
            className="group/bar grid grid-cols-[minmax(7rem,38%)_1fr] items-center gap-3 rounded-sm px-2 py-1.5 transition-colors hover:bg-white/[0.03] focus-visible:bg-white/[0.04] focus-visible:outline-1 focus-visible:outline-line-bright"
          >
            <span className="truncate text-sm text-mist">{r.label}</span>
            <span className="flex items-center gap-2.5">
              <span className="relative h-3 flex-1">
                {r.value > 0 && (
                  <span
                    className="absolute inset-y-0 left-0 rounded-r-[4px] transition-[filter] group-hover/bar:brightness-125"
                    style={{
                      width: `max(${pct}%, 3px)`,
                      background: color,
                      maxWidth: "calc(100% - 2.75rem)",
                    }}
                  />
                )}
                <span
                  className="absolute top-1/2 -translate-y-1/2 text-xs font-semibold text-warm tabular-nums"
                  style={{ left: `calc(min(${pct}%, 100% - 2.75rem) + 8px)` }}
                >
                  {formatNumber(r.value)}
                </span>
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------- Figures */

export function Sparkline({
  values,
  color = "var(--color-chart-1)",
}: {
  values: number[];
  color?: string;
}) {
  const w = 96;
  const h = 28;
  const max = Math.max(1, ...values);
  const pts = values.map(
    (v, i) =>
      `${((i / Math.max(1, values.length - 1)) * w).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`,
  );
  return (
    <svg width={w} height={h} aria-hidden className="overflow-visible">
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke="var(--color-steel)"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      {values.length > 0 && (
        <circle
          cx={w}
          cy={pts.at(-1)!.split(",")[1]}
          r={3}
          fill={color}
          stroke={SURFACE}
          strokeWidth={2}
        />
      )}
    </svg>
  );
}

export function Delta({
  current,
  previous,
  period,
  upIsGood = true,
}: {
  current: number;
  previous: number;
  period: string;
  upIsGood?: boolean;
}) {
  if (previous === 0 && current === 0)
    return <p className="text-xs text-steel">No change vs {period}</p>;
  const diff = current - previous;
  const pct = previous === 0 ? null : Math.round((diff / previous) * 100);
  const up = diff > 0;
  const good = diff === 0 ? null : up === upIsGood;
  const Icon = diff === 0 ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <p
      className={cn(
        "flex items-center gap-1 text-xs",
        good === null
          ? "text-steel-light"
          : good
            ? "text-[#53c556]"
            : "text-error",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className="font-semibold tabular-nums">
        {diff > 0 ? "+" : ""}
        {formatNumber(diff)}
        {pct !== null && ` (${pct > 0 ? "+" : ""}${pct}%)`}
      </span>
      <span className="text-steel-light">vs {period}</span>
    </p>
  );
}

export function StatTile({
  label,
  value,
  footer,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: number;
  footer?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: "default" | "attention";
}) {
  return (
    <div className="border border-line bg-graphite p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-steel-light">{label}</p>
        {Icon && (
          <span
            className={cn(
              "flex size-8 items-center justify-center",
              tone === "attention"
                ? "bg-error/10 text-error"
                : "bg-white/5 text-steel-light",
            )}
          >
            <Icon className="size-4" />
          </span>
        )}
      </div>
      <p className="mt-3 font-sans text-3xl font-semibold text-warm">
        {formatNumber(value)}
      </p>
      {footer && <div className="mt-2">{footer}</div>}
    </div>
  );
}
