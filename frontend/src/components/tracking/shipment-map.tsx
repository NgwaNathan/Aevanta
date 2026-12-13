"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LatLngTuple, LayerGroup, Map as LeafletMap } from "leaflet";
import { MapPinOff } from "lucide-react";
import { statusGuide } from "@/content/tracking";
import { cn } from "@/lib/utils";
import type { Place, PublicShipment, ShipmentStatus } from "@/lib/api/types";

/**
 * "Where it is now" — Leaflet map of the shipment route.
 * Tiles are configurable (NEXT_PUBLIC_MAP_TILE_URL / _ATTRIBUTION). The default is
 * Esri World Street Map: a light basemap that labels countries and major cities even
 * at continent zoom. Check the tile provider's terms before production launch.
 */
const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL ||
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, <a href="https://www.openstreetmap.org/copyright">OSM</a>';

const toPoint = (p: Place | null): LatLngTuple | null =>
  p && p.lat != null && p.lng != null ? [p.lat, p.lng] : null;
const same = (a: LatLngTuple, b: LatLngTuple) => a[0] === b[0] && a[1] === b[1];

export type Geometry = {
  from: LatLngTuple | null;
  to: LatLngTuple | null;
  now: LatLngTuple | null;
  travelled: LatLngTuple[];
  stops: { point: LatLngTuple; label: string }[];
  delivered: boolean;
};

export type RouteShape = {
  status: ShipmentStatus;
  origin: Place;
  destination: Place;
  /** Newest first. */
  events: { location: Place | null }[];
};

/** Derive map geometry from recorded data only — nothing is interpolated or invented. */
export function routeGeometry(shipment: RouteShape): Geometry {
  const from = toPoint(shipment.origin);
  const to = toPoint(shipment.destination);
  const chronological = [...shipment.events].reverse();
  const located = chronological.flatMap((e) => {
    const point = toPoint(e.location);
    return point ? [{ point, label: e.location?.city ?? "" }] : [];
  });
  const scanned = located.map((s) => s.point);

  const travelled: LatLngTuple[] = [];
  for (const p of [...(from ? [from] : []), ...scanned]) {
    if (!travelled.length || !same(travelled[travelled.length - 1], p))
      travelled.push(p);
  }
  const delivered = shipment.status === "delivered";
  const now = scanned.length
    ? scanned[scanned.length - 1]
    : delivered
      ? to
      : from;
  return { from, to, now, travelled, stops: located.slice(0, -1), delivered };
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function timeAgo(iso: string) {
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 48) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

/** AEVANTA parcel: isometric box in brand orange, carrying the approved monogram on its side. */
export const parcelIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="50" height="50" aria-hidden="true">
  <path d="M24 4 44 14 24 24 4 14Z" fill="#FF8A3D"/>
  <path d="M4 14 24 24 24 44 4 34Z" fill="#FF6A00"/>
  <path d="M24 24 44 14 44 34 24 44Z" fill="#C94A00"/>
  <path d="M14 9 34 19 34 23 14 13Z" fill="#0B0B0C" opacity=".22"/>
  <path d="M24 4 44 14 44 34 24 44 4 34 4 14Z M4 14 24 24 44 14 M24 24V44" fill="none" stroke="#0B0B0C" stroke-width="1.4" stroke-linejoin="round"/>
  <g transform="matrix(.05316 -.02658 0 .05957 24.856 24.308)">
    <g transform="translate(57 85) scale(1.855) translate(-8 -12)">
      <path d="M8 88 48 12H78L38 88Z" fill="#F5F3EF"/>
      <path d="M48 12H72L108 88H79Z" fill="#0B0B0C"/>
      <path d="M8 88H33L111 54H132L55 88Z" fill="#0B0B0C"/>
    </g>
  </g>
</svg>`;

const label = (kicker: string, text: string) =>
  `<span class="aev-label__kicker">${kicker}</span>${text ? ` ${escapeHtml(text)}` : ""}`;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

type RouteMapProps = {
  geometry: Geometry;
  fromLabel: string;
  toLabel: string;
  nowLabel: string;
  ariaLabel: string;
  className?: string;
  /** Proposed next position (dashboard): drawn as a ghost parcel joined to "now" by a dashed line. */
  draft?: LatLngTuple | null;
  /** Makes the map pickable: called with the clicked point. */
  onPick?: (point: LatLngTuple) => void;
};

/** Leaflet route map shared by the public tracking page and the staff dashboard. */
export function RouteMap({
  geometry,
  fromLabel,
  toLabel,
  nowLabel,
  ariaLabel,
  className,
  draft = null,
  onPick,
}: RouteMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const draftLayer = useRef<LayerGroup | null>(null);
  const onPickRef = useRef(onPick);
  const [ready, setReady] = useState(0);
  const geometryKey = JSON.stringify(geometry);
  const labelsKey = JSON.stringify({ fromLabel, toLabel, nowLabel });
  const pickable = Boolean(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  });

  useEffect(() => {
    if (!container.current) return;
    let map: LeafletMap | null = null;
    let cancelled = false;
    const g: Geometry = JSON.parse(geometryKey);
    const {
      fromLabel: fromCity,
      toLabel: toCity,
      nowLabel: nowText,
    } = JSON.parse(labelsKey) as Record<string, string>;

    // Leaflet touches `window`, so it is loaded only in the browser, on demand.
    import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      map = L.map(container.current, {
        scrollWheelZoom: false,
        zoomControl: true,
        attributionControl: true,
        zoomSnap: 0.25,
      });
      map.attributionControl.setPrefix(
        '<a href="https://leafletjs.com">Leaflet</a>',
      );
      L.tileLayer(TILE_URL, {
        attribution: TILE_ATTRIBUTION,
        maxZoom: 18,
      }).addTo(map);

      const marker = (className: string, size: number, html = "") =>
        L.divIcon({
          className: "",
          html: `<span class="${className}">${html}</span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });
      const tip = (
        direction: "top" | "bottom" | "left" | "right",
        offset: [number, number],
        permanent = true,
      ) => ({
        permanent,
        direction,
        offset,
        className: "aev-label",
        opacity: 1,
      });

      if (g.to && g.now && !g.delivered) {
        L.polyline([g.now, g.to], {
          color: "#5B5B63",
          weight: 2,
          dashArray: "6 8",
          opacity: 0.9,
        }).addTo(map);
      }
      if (g.travelled.length > 1) {
        L.polyline(g.travelled, {
          color: "#FFFFFF",
          weight: 7,
          opacity: 0.85,
          lineJoin: "round",
        }).addTo(map);
        L.polyline(g.travelled, {
          color: "#FF6A00",
          weight: 3.5,
          opacity: 1,
          lineJoin: "round",
        }).addTo(map);
      }
      g.stops.forEach((stop) => {
        const m = L.marker(stop.point, {
          icon: marker("aev-mark aev-mark--stop", 12),
          keyboard: false,
          alt: stop.label,
        });
        if (stop.label)
          m.bindTooltip(escapeHtml(stop.label), tip("right", [8, 0], false));
        m.addTo(map!);
      });
      if (g.from) {
        // While the parcel is still at the origin its "Now" label sits here — show "From" on hover only.
        const atOrigin = Boolean(g.now && same(g.now, g.from));
        L.marker(g.from, {
          icon: marker("aev-mark aev-mark--from", 18),
          alt: "Origin",
        })
          .bindTooltip(
            label("From", fromCity),
            atOrigin ? tip("bottom", [0, 30], false) : tip("left", [-10, 0]),
          )
          .addTo(map);
      }
      if (g.to) {
        L.marker(g.to, {
          icon: marker("aev-mark aev-mark--to", 18),
          alt: "Destination",
        })
          .bindTooltip(label("To", toCity), tip("bottom", [0, 12]))
          .addTo(map);
      }
      if (g.now) {
        L.marker(g.now, {
          icon: marker("aev-parcel", 50, parcelIcon),
          alt: "Current location",
          zIndexOffset: 1000,
        })
          .bindTooltip(label("Now", nowText), tip("top", [0, -27]))
          .addTo(map);
      }

      const all = [g.from, g.to, g.now, ...g.travelled].filter(
        (p): p is LatLngTuple => p !== null,
      );
      if (all.length > 1)
        map.fitBounds(L.latLngBounds(all), {
          // Room for the permanent labels beside the end markers.
          paddingTopLeft: [96, 64],
          paddingBottomRight: [96, 64],
          maxZoom: 11,
        });
      else if (all.length === 1) map.setView(all[0], 9);
      else map.setView([20, 10], 2);

      map.on("click", (e) => onPickRef.current?.([e.latlng.lat, e.latlng.lng]));
      mapRef.current = map;
      leafletRef.current = L;
      draftLayer.current = L.layerGroup().addTo(map);
      setReady((n) => n + 1);
    });

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      draftLayer.current = null;
    };
  }, [geometryKey, labelsKey]);

  // Draft position — redrawn on its own layer so picking never resets the view.
  const draftKey = draft ? `${draft[0]},${draft[1]}` : "";
  useEffect(() => {
    const L = leafletRef.current;
    const layer = draftLayer.current;
    if (!L || !layer) return;
    layer.clearLayers();
    if (!draftKey) return;
    const point = draftKey.split(",").map(Number) as LatLngTuple;
    const g: Geometry = JSON.parse(geometryKey);
    if (g.now)
      L.polyline([g.now, point], {
        color: "#FF6A00",
        weight: 3,
        dashArray: "2 7",
        lineCap: "round",
        opacity: 1,
      }).addTo(layer);
    L.marker(point, {
      icon: L.divIcon({
        className: "",
        html: `<span class="aev-parcel aev-parcel--draft">${parcelIcon}</span>`,
        iconSize: [50, 50],
        iconAnchor: [25, 25],
      }),
      alt: "New location",
      zIndexOffset: 2000,
      keyboard: false,
    })
      .bindTooltip(label("Next", ""), {
        permanent: true,
        direction: "top",
        offset: [0, -27],
        className: "aev-label",
        opacity: 1,
      })
      .addTo(layer);
    const map = mapRef.current;
    if (map && !map.getBounds().pad(-0.08).contains(point)) map.panTo(point);
  }, [draftKey, geometryKey, ready]);

  return (
    <div
      ref={container}
      role={pickable ? "application" : "img"}
      aria-label={ariaLabel}
      className={cn(
        "aev-map relative z-0 w-full overflow-hidden border border-line-strong",
        pickable && "aev-map--pickable",
        className,
      )}
    />
  );
}

export function ShipmentMap({ shipment }: { shipment: PublicShipment }) {
  const geometry = useMemo(() => routeGeometry(shipment), [shipment]);
  const hasMap = Boolean(geometry.now || geometry.from || geometry.to);

  const latest = shipment.events[0];
  const nowPlace = latest?.location?.city;

  return (
    <section aria-labelledby="map-heading" className="flex flex-col">
      <h3 id="map-heading" className="eyebrow text-steel">
        Where it is now
      </h3>
      {hasMap ? (
        <>
          <RouteMap
            geometry={geometry}
            fromLabel={shipment.origin.city}
            toLabel={shipment.destination.city}
            nowLabel={statusGuide[shipment.status].label}
            ariaLabel={`Map of the shipment route from ${shipment.origin.city} to ${shipment.destination.city}`}
            className="mt-5 aspect-[4/3] lg:aspect-square"
          />
          <p className="mt-4 text-sm text-mist">
            <span className="font-semibold text-warm">Now:</span>{" "}
            {statusGuide[shipment.status].label}
            {nowPlace ? ` · ${nowPlace}` : ""}
            {latest ? (
              <span className="text-steel-light">
                {" "}
                · {timeAgo(latest.occurred_at)}
              </span>
            ) : null}
          </p>
          <ul
            className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-steel-light"
            aria-label="Map legend"
          >
            <li className="flex items-center gap-2">
              <span className="aev-mark aev-mark--from !size-3" />
              From
            </li>
            <li className="flex items-center gap-2">
              <span className="aev-mark aev-mark--to !size-3" />
              To
            </li>
            <li className="flex items-center gap-2">
              <span className="aev-mark aev-mark--stop" />
              Tracking update
            </li>
            <li className="flex items-center gap-2">
              <span
                className="size-5"
                dangerouslySetInnerHTML={{
                  __html: parcelIcon.replace(
                    /width="50" height="50"/,
                    'width="20" height="20"',
                  ),
                }}
              />
              Your parcel
            </li>
            <li className="flex items-center gap-2">
              <span className="h-0.5 w-5 bg-signal" />
              Route so far
            </li>
            {!geometry.delivered && (
              <li className="flex items-center gap-2">
                <span className="w-5 border-t-2 border-dashed border-steel" />
                Remaining
              </li>
            )}
          </ul>
          <p className="mt-3 text-xs text-steel">
            Customer addresses are shown as an approximate area for privacy.
          </p>
        </>
      ) : (
        <div className="mt-5 flex aspect-[4/3] flex-col items-center justify-center gap-3 border border-line bg-ink text-center lg:aspect-square">
          <MapPinOff className="size-6 text-steel" aria-hidden />
          <p className="max-w-xs text-sm text-steel-light">
            The map appears once our team records a location for this shipment.
          </p>
        </div>
      )}
    </section>
  );
}
