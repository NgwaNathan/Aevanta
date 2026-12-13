"""
Public references.

Tracking numbers are "AEV-" + 12 Crockford base32 characters (60 bits of
randomness from `secrets`), displayed as AEV-XXXX-XXXX-XXXX. Crockford's
alphabet avoids I, L, O and U so references are easy to read aloud and type.
Must stay in sync with frontend/src/lib/validation.ts.
"""

import re
import secrets

CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
_BODY = re.compile(rf"^[{CROCKFORD}]{{12}}$")


def _random(n: int) -> str:
    return "".join(secrets.choice(CROCKFORD) for _ in range(n))


def _group(body: str) -> str:
    return "-".join(body[i : i + 4] for i in range(0, len(body), 4))


def new_tracking_reference() -> str:
    return f"AEV-{_group(_random(12))}"


def new_request_reference() -> str:
    """Reference for rate requests (enquiries — not shipments)."""
    return f"RQ-{_group(_random(8))}"


def new_message_reference() -> str:
    return f"MSG-{_group(_random(8))}"


def new_chat_reference() -> str:
    return f"CHT-{_group(_random(8))}"


def normalize_tracking_reference(raw: str) -> str | None:
    """Canonical form of a user-typed tracking number, or None if malformed."""
    compact = re.sub(r"[\s-]", "", raw.upper()).replace("O", "0").replace("I", "1").replace("L", "1")
    body = compact[3:] if compact.startswith("AEV") else compact
    if not _BODY.match(body):
        return None
    return f"AEV-{_group(body)}"
