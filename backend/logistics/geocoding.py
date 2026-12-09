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


def distance_km(a: Point, b: Point) -> float:
    """Great-circle distance (haversine)."""
    lat1, lng1, lat2, lng2 = map(math.radians, map(float, (*a, *b)))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(h))
