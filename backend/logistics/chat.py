"""
Website chat: access tokens, staff presence and reply emails.

Visitors get a random token when they start a chat; their browser keeps it and
sends it as the X-Chat-Token header. Only its SHA-256 is stored.

"Online" means an admin has had the dashboard open in the last couple of
minutes (the dashboard polls the chat summary). Otherwise the widget tells
visitors the team will reply by email.

Reply emails carry a signed "continue the conversation" link (valid 30 days).
Opening it issues that browser a fresh token; any older token stops working.
"""

import hashlib
import hmac
import logging
import secrets
from urllib.parse import quote

from django.conf import settings
from django.core import signing
from django.core.cache import cache
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone

from .models import ChatMessage, Conversation, EmailSettings

log = logging.getLogger("logistics")

PRESENCE_KEY = "chat:staff-seen"
PRESENCE_SECONDS = 120
VISITOR_ONLINE_SECONDS = 45
RESUME_SALT = "aevanta.chat.resume"
RESUME_MAX_AGE = 60 * 60 * 24 * 30  # links in reply emails work for 30 days


def new_token() -> tuple[str, str]:
    token = secrets.token_urlsafe(32)
    return token, hash_token(token)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def token_matches(conversation: Conversation, token: str | None) -> bool:
    return bool(token) and hmac.compare_digest(conversation.token_hash, hash_token(token))


def mark_staff_present() -> None:
    cache.set(PRESENCE_KEY, timezone.now().timestamp(), PRESENCE_SECONDS)


def staff_online() -> bool:
    return cache.get(PRESENCE_KEY) is not None


def visitor_online(conversation: Conversation) -> bool:
    seen = conversation.visitor_last_seen_at
    return bool(seen) and (timezone.now() - seen).total_seconds() < VISITOR_ONLINE_SECONDS


def resume_key(conversation: Conversation) -> str:
    return signing.dumps(str(conversation.pk), salt=RESUME_SALT)


def conversation_for_resume_key(key: str) -> Conversation | None:
    try:
        pk = signing.loads(key, salt=RESUME_SALT, max_age=RESUME_MAX_AGE)
    except signing.BadSignature:  # includes SignatureExpired
        return None
    return Conversation.objects.filter(pk=pk).first()


def resume_url(conversation: Conversation) -> str:
    return f"{settings.PUBLIC_SITE_URL}/?chat={quote(resume_key(conversation))}"


def email_reply(message: ChatMessage) -> bool:
    """Email a staff reply to the visitor. Returns True if handed to the mail backend."""
    conversation = message.conversation
    config = EmailSettings.load()
    staff_name = message.staff.first_name if message.staff and message.staff.first_name else "The AEVANTA team"
    ctx = {
        "name": conversation.name,
        "reference": conversation.reference,
        "staff_name": staff_name,
        "body": message.body,
        "resume_url": resume_url(conversation),
        "support_email": config.support_email,
        "site_url": settings.PUBLIC_SITE_URL,
        "site_host": settings.PUBLIC_SITE_URL.split("://", 1)[-1],
        "previous": conversation.messages.filter(author=ChatMessage.Author.VISITOR, created_at__lte=message.created_at)
        .order_by("-created_at")
        .first(),
    }
    email = EmailMultiAlternatives(
        subject=f"Reply from AEVANTA Logistics – {conversation.reference}",
        body=render_to_string("logistics/emails/chat_reply.txt", ctx),
        from_email=config.from_address,
        to=[conversation.email],
        reply_to=[config.support_email],
    )
    email.attach_alternative(render_to_string("logistics/emails/chat_reply.html", ctx), "text/html")
    try:
        email.send()
        return True
    except Exception:  # noqa: BLE001 — the reply is saved either way
        log.exception("Could not email chat reply for %s", conversation.reference)
        return False
