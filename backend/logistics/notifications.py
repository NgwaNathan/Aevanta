"""
Team notifications for new enquiries.

If AEVANTA_NOTIFY_EMAIL and Django's EMAIL_* settings are configured, an email
is sent; otherwise the enquiry is only logged (it is always stored and visible
in the Django admin).
"""

import logging
import os

from django.core.mail import send_mail

log = logging.getLogger("logistics")


def notify_team(kind: str, obj) -> None:
    log.info("New %s %s", kind, obj.reference)
    recipient = os.environ.get("AEVANTA_NOTIFY_EMAIL")
    if not recipient:
        return
    try:
        send_mail(
            subject=f"[AEVANTA] New {kind} {obj.reference}",
            message=f"A new {kind} was submitted on the website.\nReference: {obj.reference}\nReview it in the admin.",
            from_email=None,
            recipient_list=[recipient],
        )
    except Exception:  # noqa: BLE001 — never fail the customer's submission over email
        log.exception("Could not send notification for %s", obj.reference)
