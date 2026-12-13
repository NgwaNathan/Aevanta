"""
Team notifications for new enquiries and chats, and the dashboard's test email.

Alerts go to the notification address in EmailSettings (dashboard → Settings).
With no address set, the event is only logged (it is always stored and visible
in the dashboard).
"""

import logging

from django.core.mail import send_mail

from .models import EmailSettings

log = logging.getLogger("logistics")


def notify_team(kind: str, obj) -> None:
    log.info("New %s %s", kind, obj.reference)
    config = EmailSettings.load()
    if not config.notify_email:
        return
    try:
        send_mail(
            subject=f"[AEVANTA] New {kind} {obj.reference}",
            message=f"A new {kind} was submitted on the website.\nReference: {obj.reference}\nReview it in the dashboard.",
            from_email=config.from_address,
            recipient_list=[config.notify_email],
        )
    except Exception:  # noqa: BLE001 — never fail the customer's submission over email
        log.exception("Could not send notification for %s", obj.reference)


def send_test_email(to: str, requested_by: str) -> None:
    """Send a short message with the current settings. Raises if the email service rejects it."""
    config = EmailSettings.load()
    send_mail(
        subject="AEVANTA test email",
        message=(
            "This is a test email from the AEVANTA dashboard.\n\n"
            f"From: {config.from_address}\n"
            f"Replies go to: {config.support_email}\n"
            f"Requested by: {requested_by}\n\n"
            "If you can read this, outgoing email is working."
        ),
        from_email=config.from_address,
        recipient_list=[to],
    )
