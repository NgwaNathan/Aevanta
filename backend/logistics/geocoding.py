"""
Geocoding for the tracking map.

Street addresses are geocoded so AEVANTA has exact coordinates internally.
Exact coordinates of customer premises are NEVER published: the public
serializer rounds them (see `public_point` in serializers.py).

Default provider: OpenStreetMap Nominatim (free; max 1 request/second and an
identifying User-Agent required — https://operations.osmfoundation.org/policies/nominatim/).
Customer addresses are personal data: for production volume, point GEOCODER_URL
at a self-hosted Nominatim or a Nominatim-compatible provider covered by a data
processing agreement. Disable entirely with GEOCODING_ENABLED=false — coordinates
can always be typed in the admin.
"""

import json
import logging
import math
import urllib.parse
import urllib.request
from decimal import Decimal

from django.conf import settings
from django.core.cache import cache

log = logging.getLogger("logistics")

CACHE_SECONDS = 60 * 60 * 24 * 30
Point = tuple[Decimal, Decimal]


def _lookup(params: dict) -> Point | None:
    key = "geocode:" + urllib.parse.urlencode(sorted(params.items())).lower()
    cached = cache.get(key)
    if cached is not None:
        return (Decimal(cached[0]), Decimal(cached[1])) if cached else None

    query = urllib.parse.urlencode({**params, "format": "json", "limit": 1})
    request = urllib.request.Request(
        f"{settings.GEOCODER_URL}?{query}",
        headers={"User-Agent": settings.GEOCODER_USER_AGENT, "Accept-Language": "en"},
    )
    try:
        with urllib.request.urlopen(request, timeout=6) as response:  # noqa: S310 — endpoint comes from settings
            results = json.load(response)
    except Exception:  # noqa: BLE001 — best-effort; never block saving a shipment
        log.warning("Geocoding request failed")
        return None

    if not results:
        cache.set(key, (), CACHE_SECONDS)
        return None
    point = (str(round(float(results[0]["lat"]), 6)), str(round(float(results[0]["lon"]), 6)))
    cache.set(key, point, CACHE_SECONDS)
    return Decimal(point[0]), Decimal(point[1])


def geocode(address: str, city: str, country: str) -> Point | None:
    """
    Most precise point available: the street address if given and found,
    otherwise the city. Returns None if disabled or nothing is found.
    """
    if not getattr(settings, "GEOCODING_ENABLED", False):
        return None
    address, city, country = (address or "").strip(), (city or "").strip(), (country or "").strip().lower()
    if len(country) != 2 or not (address or city):
        return None

    if address:
        # Free-form query copes with multi-line, real-world address text.
        free_form = ", ".join(part for part in [" ".join(address.split()), city] if part)
        point = _lookup({"q": free_form, "countrycodes": country})
        if point:
            return point
    if city:
        return _lookup({"city": city, "countrycodes": country})
    return None


def lookup_address(query: str, country: str = "") -> dict | None:
    """
    Structured address for free text (used to check addresses pasted by staff):
    {"city", "region", "postal_code", "country"}. None if disabled or not found.
    """
    if not getattr(settings, "GEOCODING_ENABLED", False) or not query.strip():
        return None
    params = {"q": " ".join(query.split()), "format": "json", "limit": 1, "addressdetails": 1}
    if len(country) == 2:
        params["countrycodes"] = country.lower()
    key = "addr:" + urllib.parse.urlencode(sorted(params.items())).lower()
    cached = cache.get(key)
    if cached is not None:
        return cached or None

    request = urllib.request.Request(
        f"{settings.GEOCODER_URL}?{urllib.parse.urlencode(params)}",
        headers={"User-Agent": settings.GEOCODER_USER_AGENT, "Accept-Language": "en"},
    )
    try:
        with urllib.request.urlopen(request, timeout=6) as response:  # noqa: S310 — endpoint comes from settings
            results = json.load(response)
    except Exception:  # noqa: BLE001 — best-effort; the rule-based parse still stands
        log.warning("Address lookup failed")
        return None
    if not results:
        cache.set(key, {}, CACHE_SECONDS)
        return None
    addr = results[0].get("address") or {}
    iso = addr.get("ISO3166-2-lvl4", "")  # e.g. "US-FL"
    found = {
        "city": next((addr[k] for k in ("city", "town", "village", "hamlet", "municipality") if addr.get(k)), ""),
        "region": iso.split("-", 1)[1] if "-" in iso and iso.startswith(("US-", "CA-", "AU-")) else addr.get("state", ""),
        "postal_code": addr.get("postcode", ""),
        "country": (addr.get("country_code") or "").upper(),
    }
    cache.set(key, found, CACHE_SECONDS)
    return found


def reverse_geocode(lat: float, lng: float) -> dict | None:
    """
    Nearest place for a point picked on the staff map: {"city", "country", "address"}.
    Uses the provider's /reverse endpoint next to GEOCODER_URL. None if disabled or nothing found.
    """
    if not getattr(settings, "GEOCODING_ENABLED", False):
        return None
    key = f"revgeo:{lat:.4f},{lng:.4f}"
    cached = cache.get(key)
    if cached is not None:
        return cached or None

    base = settings.GEOCODER_URL.rsplit("/", 1)[0]
    query = urllib.parse.urlencode({"lat": f"{lat:.6f}", "lon": f"{lng:.6f}", "format": "json", "zoom": 10, "addressdetails": 1})
    request = urllib.request.Request(
        f"{base}/reverse?{query}",
        headers={"User-Agent": settings.GEOCODER_USER_AGENT, "Accept-Language": "en"},
    )
    try:
        with urllib.request.urlopen(request, timeout=6) as response:  # noqa: S310 — endpoint comes from settings
            result = json.load(response)
    except Exception:  # noqa: BLE001 — best-effort; the form still works without it
        log.warning("Reverse geocoding request failed")
        return None

    addr = result.get("address") or {}
    country = (addr.get("country_code") or "").upper()
    if not country:
        cache.set(key, {}, CACHE_SECONDS)
        return None
    city = next((addr[k] for k in ("city", "town", "village", "municipality", "county", "state") if addr.get(k)), "")
    street = " ".join(part for part in (addr.get("house_number"), addr.get("road")) if part)
    place = {"city": city, "country": country, "address": ", ".join(p for p in (addr.get("aeroway") or addr.get("amenity") or "", street) if p)}
    cache.set(key, place, CACHE_SECONDS)
    return place


def distance_km(a: Point, b: Point) -> float:
    """Great-circle distance (haversine)."""
    lat1, lng1, lat2, lng2 = map(math.radians, map(float, (*a, *b)))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(h))
