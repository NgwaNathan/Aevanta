"""
Customer emails for shipments.

When staff create a shipment, the recipient (and the sender, if their email was
given) receive the AEVANTA shipping label, the tracking number as copyable text,
and a link to the live tracking page.

Images are embedded in the message (Content-ID) rather than linked, so they show
without depending on a public asset host. The dashboard preview renders the same
template with data: URIs instead.

Until EMAIL_HOST is configured the console backend is used: emails are printed
to the server log and nothing is sent.
"""

import base64
from decimal import Decimal
import logging
from email.message import MIMEPart
from email.utils import make_msgid
from pathlib import Path
from urllib.parse import urlencode

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

from .barcodes import tracking_barcode_png
from .countries import country_name
from .models import EmailSettings, Shipment, ShipmentStatus

log = logging.getLogger("logistics")

AUDIENCES = ("recipient", "sender")
LOGO_PNG = Path(__file__).parent / "email_assets" / "logo.png"
SIZE_LABELS = {"envelope": "Envelope", "small": "Small box", "medium": "Medium box", "large": "Large box", "pallet": "Pallet"}


def tracking_url(reference: str) -> str:
    return f"{settings.PUBLIC_SITE_URL}/tracking?{urlencode({'ref': reference})}"


def _place(city: str, country: str) -> str:
    return ", ".join(part for part in (city, country_name(country)) if part)


def _locality(city: str, region: str, postal_code: str, country: str) -> str:
    """Label-style place: 'Homestead, FL 33032, United States' / 'London NW1 6XE, United Kingdom'."""
    tail = " ".join(p for p in (region, postal_code) if p)
    local = ", ".join(p for p in (city, tail) if p)
    return ", ".join(p for p in (local, country_name(country)) if p)


def _lines(text: str) -> list[str]:
    return [line.strip() for line in (text or "").splitlines() if line.strip()]


def _context(shipment: Shipment, audience: str, images: dict[str, str]) -> dict:
    status = getattr(shipment, "latest_status", None) or shipment.current_status
    weight = f"{Decimal(str(shipment.weight_kg)).normalize():f} kg" if shipment.weight_kg else ""
    pieces = f"{shipment.pieces} {'piece' if shipment.pieces == 1 else 'pieces'}"
    destination = _place(shipment.destination_city, shipment.destination_country)

    if audience == "recipient":
        subject = f"Your AEVANTA shipment is on its way – {shipment.reference}"
        name = shipment.recipient_name
        eyebrow = "Shipment on its way"
        headline = "A parcel is on its way to you."
        intro = f"{shipment.sender_name} has sent you a shipment with AEVANTA Logistics. Your shipping label is below — keep this email for your records."
    else:
        subject = f"Shipment booked – {shipment.reference} to {destination}"
        name = shipment.sender_name
        eyebrow = "Shipment booked"
        headline = "Your shipment is booked."
        intro = (
            f"Your shipment to {shipment.recipient_name} in {destination} has been created. "
            "We've emailed the tracking number to the recipient too."
            if shipment.recipient_email
            else f"Your shipment to {shipment.recipient_name} in {destination} has been created."
        )

    return {
        "audience": audience,
        "subject": subject,
        "preheader": f"Tracking number {shipment.reference} · Track your shipment any time.",
        "greeting_name": name,
        "eyebrow": eyebrow,
        "headline": headline,
        "intro": intro,
        "reference": shipment.reference,
        "tracking_url": tracking_url(shipment.reference),
        "status_label": ShipmentStatus(status).label,
        "service_short": shipment.get_service_display().replace("AEVANTA ", ""),
        "sender_name": shipment.sender_name,
        "sender_lines": _lines(shipment.pickup_address),
        "origin": _locality(shipment.origin_city, shipment.origin_region, shipment.origin_postal_code, shipment.origin_country),
        "sender_phone": shipment.sender_phone,
        "ship_date": shipment.created_at.strftime("%-d %b %Y") if shipment.created_at else "",
        "package": " · ".join(part for part in (pieces, weight) if part),
        "parcel_size": SIZE_LABELS.get(shipment.parcel_size, ""),
        "recipient_name": shipment.recipient_name,
        "recipient_lines": _lines(shipment.recipient_address),
        "destination": _locality(
            shipment.destination_city, shipment.destination_region, shipment.destination_postal_code, shipment.destination_country
        ),
        "recipient_phone": shipment.recipient_phone,
        "contents": shipment.contents,
        "support_email": EmailSettings.load().support_email,
        "site_url": settings.PUBLIC_SITE_URL,
        "site_host": settings.PUBLIC_SITE_URL.split("://", 1)[-1],
        **images,
    }


def render_preview(shipment: Shipment, audience: str) -> str:
    """HTML for the dashboard preview — images inlined as data: URIs."""
    data = lambda png: "data:image/png;base64," + base64.b64encode(png).decode()  # noqa: E731
    ctx = _context(shipment, audience, {"logo_src": data(LOGO_PNG.read_bytes()), "barcode_src": data(tracking_barcode_png(shipment.reference))})
    return render_to_string("logistics/emails/shipment_label.html", ctx)


def _inline_png(content: bytes, filename: str) -> tuple[MIMEPart, str]:
    cid = make_msgid(domain="aevanta.com")
    part = MIMEPart()
    part.set_content(content, maintype="image", subtype="png", disposition="inline", filename=filename, cid=cid)
    return part, cid[1:-1]


def build_message(shipment: Shipment, audience: str) -> EmailMultiAlternatives | None:
    address = shipment.recipient_email if audience == "recipient" else shipment.sender_email
    if not address:
        return None
    logo, logo_cid = _inline_png(LOGO_PNG.read_bytes(), "aevanta-logo.png")
    barcode, barcode_cid = _inline_png(tracking_barcode_png(shipment.reference), f"{shipment.reference}.png")
    ctx = _context(shipment, audience, {"logo_src": f"cid:{logo_cid}", "barcode_src": f"cid:{barcode_cid}"})
    config = EmailSettings.load()

    message = EmailMultiAlternatives(
        subject=ctx["subject"],
        body=render_to_string("logistics/emails/shipment_label.txt", ctx),
        from_email=config.from_address,
        to=[address],
        reply_to=[config.support_email],
    )
    message.attach_alternative(render_to_string("logistics/emails/shipment_label.html", ctx), "text/html")
    message.attach(logo)
    message.attach(barcode)
    return message


def send_shipment_emails(shipment: Shipment, audiences=AUDIENCES) -> list[str]:
    """Send to each audience that has an email address. Never raises; returns who was emailed."""
    if not EmailSettings.load().shipment_emails_enabled:
        return []
    sent = []
    for audience in audiences:
        message = build_message(shipment, audience)
        if message is None:
            continue
        try:
            message.send()
            sent.append(audience)
            log.info("Shipment email sent: %s to %s", shipment.reference, audience)
        except Exception:  # noqa: BLE001 — never fail creating a shipment over email
            log.exception("Could not send shipment email for %s to %s", shipment.reference, audience)
    return sent
