"""
Turn an address pasted by staff (as customers send it) into shipment fields.

    Chad Jordan
    1012 12th street
    Lafayette OR 97127

→ name "Chad Jordan", street "1012 12th Street", city "Lafayette", region "OR",
  postal_code "97127", country "US".

Two passes:
1. Rules (always, offline): strip bullets/labels, pull out email and phone, detect
   a name line, a country line, and the "City, ST 12345" / UK postcode /
   "75001 Paris" tail. Single-line addresses are split after the street suffix.
2. Geocoder (when enabled): the address is looked up to fill in or correct the
   city, state, postcode and country.

The result is a suggestion: staff review the filled-in fields before saving.
"""

import re

from .countries import COUNTRY_CODES, COUNTRY_NAMES
from .geocoding import lookup_address

US_STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California", "CO": "Colorado",
    "CT": "Connecticut", "DE": "Delaware", "DC": "District of Columbia", "FL": "Florida", "GA": "Georgia",
    "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois", "IN": "Indiana", "IA": "Iowa", "KS": "Kansas",
    "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts",
    "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri", "MT": "Montana",
    "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico",
    "NY": "New York", "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma",
    "OR": "Oregon", "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota",
    "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont", "VA": "Virginia", "WA": "Washington",
    "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming", "PR": "Puerto Rico",
}  # fmt: skip
US_STATE_BY_NAME = {name.lower(): code for code, name in US_STATES.items()}

STREET_SUFFIXES = {
    "st", "street", "ave", "av", "avenue", "rd", "road", "blvd", "boulevard", "dr", "drive", "ln", "lane",
    "way", "ct", "court", "pl", "place", "ter", "terrace", "cir", "circle", "hwy", "highway", "pkwy",
    "parkway", "sq", "square", "trl", "trail", "loop", "row", "close", "crescent", "cres", "grove", "mews",
}  # fmt: skip
UNIT_WORDS = {"apt", "apartment", "unit", "suite", "ste", "fl", "floor", "bldg", "building", "#", "room", "rm"}
DIRECTIONALS = {"n", "s", "e", "w", "ne", "nw", "se", "sw"}
PARTICLES = {"de", "du", "des", "la", "le", "les", "del", "da", "di", "van", "von", "der", "den", "of", "and"}

COUNTRY_ALIASES = {
    "usa": "US", "u.s.a.": "US", "u.s.": "US", "us": "US", "united states": "US", "united states of america": "US",
    "america": "US", "uk": "GB", "u.k.": "GB", "england": "GB", "scotland": "GB", "wales": "GB",
    "great britain": "GB", "britain": "GB", "uae": "AE",
}  # fmt: skip
COUNTRY_BY_NAME = {name.lower(): code for code, name in COUNTRY_NAMES.items()} | COUNTRY_ALIASES

EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
PHONE_RE = re.compile(r"(?:\+\d|\(\d|\b\d)[\d\s().-]{6,}\d\b")
LABEL_RE = re.compile(r"^(?:name|full name|address|addr|street|sender|recipient|receiver|to|from|ship to|deliver to|phone|tel|mobile|email|e-mail)\s*[:\-]\s*", re.I)
BULLET_RE = re.compile(r"^[\s\-–—•*·>]+")
ZIP_TAIL_RE = re.compile(r"^(?P<head>.*?)[,\s]*\b(?P<zip>\d{5}(?:-\d{4})?)$")
UK_POSTCODE_RE = re.compile(r"\b(?P<pc>[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b", re.I)
EU_TAIL_RE = re.compile(r"^(?:(?P<pc1>\d{4,6})\s+(?P<city1>[^\d,]+)|(?P<city2>[^\d,]+?)[,\s]+(?P<pc2>\d{4,6}))$")


def _clean_lines(text: str) -> list[str]:
    lines = []
    for raw in text.replace("\r", "\n").split("\n"):
        line = LABEL_RE.sub("", BULLET_RE.sub("", raw)).strip(" ,;")
        if line:
            lines.append(line)
    return lines


def _smart_case(text: str) -> str:
    """Fix casing typed in a hurry ("sw 154th ave") without touching deliberate casing ("McDonald")."""

    def word(w: str) -> str:
        bare = w.strip(".,").lower()
        if bare in DIRECTIONALS:
            return w.upper()
        if re.fullmatch(r"\d+(st|nd|rd|th)", bare):
            return w.lower()
        if any(c.isdigit() for c in w):
            return w.upper() if len(w) <= 4 else w
        if w.islower() or (w.isupper() and len(w) > 3):
            return w.capitalize()
        return w

    words = text.split()
    return " ".join(w.lower() if i and w.lower() in PARTICLES else word(w) for i, w in enumerate(words))


def _country_code(text: str) -> str:
    t = text.strip(" .,").lower()
    # A bare two-letter line is a country code unless it's a US state ("OR", "IN", "GA"...).
    if len(t) == 2 and t.upper() in COUNTRY_CODES and t.upper() not in US_STATES:
        return t.upper()
    return COUNTRY_BY_NAME.get(t, "")


def _looks_like_street(line: str) -> bool:
    words = [w.strip(".,").lower() for w in line.split()]
    return any(c.isdigit() for c in line) or any(w in STREET_SUFFIXES for w in words)


def _split_street_city(head: str) -> tuple[str, str]:
    """'27461 sw 154th Ave homestead' → ('27461 sw 154th Ave', 'homestead')."""
    words = head.replace(",", " , ").split()
    cut = None
    for i, w in enumerate(words):
        if w.strip(".").lower() in STREET_SUFFIXES and i > 0:
            cut = i + 1
    if cut is None:
        if "," in words:
            i = len(words) - 1 - words[::-1].index(",")
            return " ".join(words[:i]), " ".join(words[i + 1 :])
        return head, ""
    # Keep a trailing directional or unit ("... Ave NW", "... St Apt 4B") with the street.
    while cut < len(words) and (words[cut].lower() in DIRECTIONALS or words[cut].strip("#").lower() in UNIT_WORDS or words[cut].startswith("#")):
        cut += 2 if words[cut].strip("#").lower() in UNIT_WORDS and cut + 1 < len(words) and not words[cut].startswith("#") else 1
    street = " ".join(w for w in words[:cut] if w != ",")
    city = " ".join(w for w in words[cut:] if w != ",")
    return street, city


def _us_tail(line: str) -> tuple[str, str, str] | None:
    """'Lafayette OR 97127' / 'homestead Fl 33032' / 'Austin, Texas 78701' → (head, state, zip)."""
    m = ZIP_TAIL_RE.match(line)
    if not m:
        return None
    words = m.group("head").replace(",", " ").split()
    for n in (1, 2, 3):  # state as a code, or a one- to three-word name
        if len(words) < n:
            break
        cand = " ".join(words[-n:]).strip(".")
        code = cand.upper() if n == 1 and cand.upper() in US_STATES else US_STATE_BY_NAME.get(cand.lower(), "")
        if code:
            pattern = r"[,\s]*" + r"[,\s]+".join(map(re.escape, words[-n:])) + r"[.,\s]*$"
            head = re.sub(pattern, "", m.group("head"), flags=re.I).strip(" ,")
            return head, code, m.group("zip")
    return None


def _take_country(line: str) -> tuple[str, str]:
    """Trailing country on a line: '..., Nigeria' / '... 62701 USA' → (rest, code)."""
    words = line.replace(",", " , ").split()
    for n in (4, 3, 2, 1):
        if len(words) <= n:
            continue
        tail = " ".join(words[-n:]).strip(" .,")
        code = COUNTRY_BY_NAME.get(tail.lower(), "")
        if code and (len(tail) > 2 or tail.upper() in ("US", "UK")):
            rest = " ".join(words[:-n]).replace(" , ", ", ").strip(" ,")
            if rest:
                return rest, code
    return line, ""


def parse_address(text: str, *, geocode: bool = True) -> dict:
    result = {"name": "", "street": "", "city": "", "region": "", "postal_code": "", "country": "", "email": "", "phone": "", "notes": []}
    result["_city_guessed"] = False
    lines = _clean_lines(text or "")
    # Everything on one line, comma-separated: treat the parts as lines.
    if len(lines) == 1 and lines[0].count(",") >= 2:
        lines = [part.strip() for part in lines[0].split(",") if part.strip()]

    # Email and phone, whole-line or inline.
    remaining = []
    for line in lines:
        if m := EMAIL_RE.search(line):
            result["email"] = result["email"] or m.group(0)
            line = (line[: m.start()] + line[m.end() :]).strip(" ,;")
        for m in PHONE_RE.finditer(line):
            phone = m.group(0).strip()
            if len(re.sub(r"\D", "", phone)) >= 10 or phone.startswith(("+", "(")):
                result["phone"] = result["phone"] or phone
                line = (line[: m.start()] + line[m.end() :]).strip(" ,;")
                break
        if line:
            remaining.append(line)
    lines = remaining

    # Country: a whole line, or the end of the last line.
    if lines and (code := _country_code(lines[-1])):
        result["country"] = code
        lines = lines[:-1]
    elif lines:
        rest, code = _take_country(lines[-1])
        if code:
            result["country"], lines[-1] = code, rest

    # Name: a first line with no digits that doesn't look like a street, when more lines follow.
    if len(lines) > 1 and not _looks_like_street(lines[0]):
        result["name"] = lines.pop(0)
    elif len(lines) == 1 and (m := re.match(r"^([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){1,3})\s+(?=\d)", lines[0])):
        # "Mike Ross 500 Main St ..." — words before the house number.
        if not any(w.lower() in STREET_SUFFIXES for w in m.group(1).split()):
            result["name"] = m.group(1)
            lines[0] = lines[0][m.end() :]

    if not lines:
        return _finish(result, geocode)

    last = lines[-1]
    street_lines = lines[:-1]
    city_part = ""
    tail_found = False

    if (us := _us_tail(last)) and result["country"] in ("", "US"):
        city_part, result["region"], result["postal_code"] = us
        result["country"] = "US"
        tail_found = True
    elif (m := UK_POSTCODE_RE.search(last)) and result["country"] in ("", "GB"):
        result["postal_code"] = re.sub(r"\s*(\d[A-Z]{2})$", r" \1", m.group("pc").upper().replace(" ", ""))
        result["country"] = "GB"
        city_part = (last[: m.start()] + last[m.end() :]).strip(" ,")
        tail_found = True
    elif m := EU_TAIL_RE.match(last):
        result["postal_code"] = m.group("pc1") or m.group("pc2")
        city_part = (m.group("city1") or m.group("city2")).strip()
        tail_found = True

    if tail_found:
        if not city_part and street_lines and not _looks_like_street(street_lines[-1]):
            city_part = street_lines.pop()  # "Lafayette" on its own line above "OR 97127"
        if street_lines:
            result["city"] = city_part
        elif any(c.isdigit() for c in city_part):
            # Single line: street and city run together before the state/ZIP.
            result["street"], result["city"] = _split_street_city(city_part)
            result["_city_guessed"] = True
        else:
            result["city"] = city_part  # "London SW1A 1AA" — just the city
    elif street_lines and not any(c.isdigit() for c in last):
        # No recognisable tail: a last line without digits is the city ("Lagos", "Lekki, Lagos").
        parts = [p.strip() for p in last.split(",") if p.strip()]
        result["city"] = parts[-1]
        street_lines += parts[:-1]
    else:
        street_lines = lines
    result["street"] = result["street"] or "\n".join(street_lines)
    return _finish(result, geocode)


def _finish(result: dict, geocode: bool) -> dict:
    guessed = result.pop("_city_guessed", False)
    if geocode and (result["street"] or result["city"]):
        query = ", ".join(p for p in (result["street"].replace("\n", ", "), result["city"], result["region"], result["postal_code"]) if p)
        found = lookup_address(query, result["country"])
        if found:
            result["country"] = result["country"] or found["country"]
            result["postal_code"] = result["postal_code"] or found["postal_code"]
            if result["country"] in ("US", "CA", "AU") and len(found["region"]) <= 3:
                result["region"] = result["region"] or found["region"]
            # Trust the customer's city; use the geocoder's only when ours was missing or a guess.
            if found["city"] and (not result["city"] or (guessed and result["city"].lower() != found["city"].lower())):
                combined = f"{result['street']} {result['city']}".strip()
                if combined.lower().endswith(found["city"].lower()):
                    result["street"] = combined[: -len(found["city"])].strip(" ,")
                result["city"] = found["city"]

    result["street"] = "\n".join(_smart_case(line) for line in result["street"].split("\n") if line.strip())
    result["city"] = _smart_case(result["city"])
    result["name"] = _smart_case(result["name"]) if result["name"].islower() or result["name"].isupper() else result["name"]
    if result["region"] and len(result["region"]) <= 3:
        result["region"] = result["region"].upper()

    if not result["country"]:
        result["notes"].append("Country not recognised — please select it.")
    if not result["city"]:
        result["notes"].append("City not recognised — please check.")
    return result
