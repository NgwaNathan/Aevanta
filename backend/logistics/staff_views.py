"""
Staff API for the /dashboard. Every view requires an active staff user
(is_staff) authenticated by Django session; unsafe methods require a CSRF token.

Auth flow (frontend):
  1. GET  auth/csrf/   → {"csrfToken"} (also sets the csrftoken cookie)
  2. POST auth/login/  with header X-CSRFToken → {"user", "csrfToken"} (token rotates on login)
  3. Send X-CSRFToken on every POST/PATCH/DELETE; GET auth/me/ to restore a session.
"""

import logging
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.db.models import Count, F, OuterRef, Prefetch, Q, Subquery, Value
from django.db.models.functions import Coalesce, TruncDate
from django.http import HttpResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import generics, status
from rest_framework.authentication import CSRFCheck, SessionAuthentication
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from . import chat
from .barcodes import tracking_barcode_svg
from .address_parse import parse_address
from .emails import AUDIENCES, build_message, render_preview, send_shipment_emails
from .geocoding import reverse_geocode
from .notifications import send_test_email
from .models import (
    ChatMessage,
    ContactMessage,
    Conversation,
    EmailSettings,
    RateRequest,
    Service,
    Shipment,
    ShipmentStatus,
    TrackingEvent,
)
from .staff_serializers import (
    AddressParseSerializer,
    EmailSettingsSerializer,
    StaffChatMessageSerializer,
    StaffChatReplySerializer,
    StaffConversationListSerializer,
    StaffConversationSerializer,
    StaffContactMessageSerializer,
    StaffEventSerializer,
    StaffRateRequestSerializer,
    StaffShipmentListSerializer,
    StaffShipmentSerializer,
    TestEmailSerializer,
)

log = logging.getLogger("logistics")
NO_STORE = {"Cache-Control": "no-store"}
ACTIVE_EXCLUDED = [ShipmentStatus.DELIVERED]


def with_latest_status(queryset):
    """Annotate each shipment with the status of its newest event ("created" if none)."""
    latest = TrackingEvent.objects.filter(shipment=OuterRef("pk")).order_by("-occurred_at", "-id").values("status")[:1]
    return queryset.annotate(latest_status=Coalesce(Subquery(latest), Value(ShipmentStatus.CREATED.value)))


def user_payload(user) -> dict:
    return {
        "username": user.get_username(),
        "name": user.get_full_name() or user.get_username(),
        "email": user.email,
        # Only superusers may change settings (e.g. email addresses).
        "is_superuser": user.is_superuser,
    }


class StaffView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAdminUser]

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response.setdefault("Cache-Control", "no-store")
        return response


class StaffPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


# --- Auth ----------------------------------------------------------------------------


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    """GET auth/csrf/ — issue a CSRF token (and cookie) before logging in."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"csrfToken": get_token(request)}, headers=NO_STORE)


class LoginView(APIView):
    """POST auth/login/ {username, password} — staff only."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = "staff_login"

    def post(self, request):
        # DRF views are csrf_exempt; enforce it here so a third-party site can't log a browser in.
        check = CSRFCheck(lambda req: None)
        check.process_request(request._request)
        reason = check.process_view(request._request, None, (), {})
        if reason:
            raise PermissionDenied(f"CSRF Failed: {reason}")

        username = str(request.data.get("username", "")).strip()
        password = str(request.data.get("password", ""))
        user = authenticate(request._request, username=username, password=password) if username and password else None
        if user is None or not user.is_active or not user.is_staff:
            # One message for every failure — don't reveal which accounts exist.
            return Response({"detail": "Invalid username or password."}, status=status.HTTP_400_BAD_REQUEST, headers=NO_STORE)
        login(request._request, user)
        return Response({"user": user_payload(user), "csrfToken": get_token(request._request)}, headers=NO_STORE)


class LogoutView(StaffView):
    def post(self, request):
        logout(request._request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(StaffView):
    def get(self, request):
        return Response({"user": user_payload(request.user), "csrfToken": get_token(request._request)})


# --- Shipments -------------------------------------------------------------------------


class ShipmentListCreateView(StaffView, generics.ListCreateAPIView):
    """GET shipments/?q=&status=&service=&page= · POST shipments/"""

    pagination_class = StaffPagination

    def get_serializer_class(self):
        return StaffShipmentSerializer if self.request.method == "POST" else StaffShipmentListSerializer

    def get_queryset(self):
        qs = with_latest_status(Shipment.objects.all())
        params = self.request.query_params
        if q := params.get("q", "").strip():
            compact = q.upper().replace(" ", "")
            qs = qs.filter(
                Q(reference__icontains=compact)
                | Q(sender_name__icontains=q)
                | Q(recipient_name__icontains=q)
                | Q(sender_email__icontains=q)
                | Q(recipient_email__icontains=q)
                | Q(origin_city__icontains=q)
                | Q(destination_city__icontains=q)
            )
        if (st := params.get("status")) in ShipmentStatus.values:
            qs = qs.filter(latest_status=st)
        elif st == "active":
            qs = qs.exclude(latest_status__in=ACTIVE_EXCLUDED)
        if (svc := params.get("service")) in Service.values:
            qs = qs.filter(service=svc)
        return qs.order_by("-created_at")

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def create(self, request, *args, **kwargs):
        response = super().create(request, *args, **kwargs)
        # Label + tracking number email to the recipient and sender (where given).
        shipment = Shipment.objects.get(pk=response.data["id"])
        response.data["emails_sent"] = send_shipment_emails(shipment)
        response.data["email_delivery"] = email_delivery()
        return response


def shipment_detail_queryset():
    events = Prefetch("events", queryset=TrackingEvent.objects.order_by("-occurred_at", "-id"))
    return with_latest_status(Shipment.objects.select_related("created_by").prefetch_related(events))


class ShipmentDetailView(StaffView, generics.RetrieveUpdateDestroyAPIView):
    """GET/PATCH/DELETE shipments/<id>/"""

    serializer_class = StaffShipmentSerializer
    http_method_names = ["get", "patch", "delete", "options"]

    def get_queryset(self):
        return shipment_detail_queryset()

    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        # Re-read so annotated status and prefetched events reflect the save.
        response.data = self.get_serializer(self.get_object()).data
        return response


class ShipmentEventCreateView(StaffView):
    """POST shipments/<id>/events/ — record a tracking update."""

    def post(self, request, pk):
        shipment = get_object_or_404(Shipment, pk=pk)
        serializer = StaffEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(shipment=shipment)
        return Response(StaffShipmentSerializer(shipment_detail_queryset().get(pk=pk)).data, status=status.HTTP_201_CREATED)


class ShipmentEventDeleteView(StaffView):
    """DELETE shipments/<id>/events/<event_id>/ — remove an event recorded in error."""

    def delete(self, request, pk, event_id):
        get_object_or_404(TrackingEvent, pk=event_id, shipment_id=pk).delete()
        return Response(StaffShipmentSerializer(shipment_detail_queryset().get(pk=pk)).data)


class ReverseGeocodeView(StaffView):
    """GET geocode/reverse/?lat=&lng= — city/country for a point picked on the dashboard map."""

    throttle_scope = "staff_geocode"

    def get(self, request):
        try:
            lat, lng = float(request.query_params["lat"]), float(request.query_params["lng"])
        except (KeyError, TypeError, ValueError):
            return Response({"detail": "lat and lng are required."}, status=status.HTTP_400_BAD_REQUEST)
        if not (-90 <= lat <= 90 and -180 <= lng <= 180):
            return Response({"detail": "Coordinates out of range."}, status=status.HTTP_400_BAD_REQUEST)
        place = reverse_geocode(lat, lng)
        return Response(place or {"city": "", "country": "", "address": ""})


def email_delivery() -> str:
    """"console" until a real email service is configured, then "smtp" (or the backend's name)."""
    backend = settings.EMAIL_BACKEND.rsplit(".", 2)[-2]
    return "console" if backend in ("console", "locmem", "dummy") else backend


class ShipmentEmailPreviewView(StaffView):
    """GET shipments/<id>/email/?audience=recipient|sender — the customer email as HTML, for preview."""

    def get(self, request, pk):
        shipment = get_object_or_404(with_latest_status(Shipment.objects.all()), pk=pk)
        audience = request.query_params.get("audience", "recipient")
        if audience not in AUDIENCES:
            return Response({"detail": "audience must be recipient or sender."}, status=status.HTTP_400_BAD_REQUEST)
        address = shipment.recipient_email if audience == "recipient" else shipment.sender_email
        message = build_message(shipment, audience) if address else None
        return Response(
            {
                "audience": audience,
                "to": address,
                "subject": message.subject if message else "",
                "html": render_preview(shipment, audience),
                "delivery": email_delivery(),
                "enabled": EmailSettings.load().shipment_emails_enabled,
            }
        )


class ShipmentEmailSendView(StaffView):
    """POST shipments/<id>/email/ {audience: recipient|sender|both} — (re)send the label email."""

    throttle_scope = "staff_email"

    def post(self, request, pk):
        shipment = get_object_or_404(with_latest_status(Shipment.objects.all()), pk=pk)
        audience = request.data.get("audience", "both")
        audiences = AUDIENCES if audience == "both" else (audience,) if audience in AUDIENCES else None
        if audiences is None:
            return Response({"audience": ["Choose recipient, sender or both."]}, status=status.HTTP_400_BAD_REQUEST)
        if not any(shipment.recipient_email if a == "recipient" else shipment.sender_email for a in audiences):
            return Response({"non_field_errors": ["Add an email address to the shipment first."]}, status=status.HTTP_400_BAD_REQUEST)
        if not EmailSettings.load().shipment_emails_enabled:
            return Response({"non_field_errors": ["Shipment emails are turned off in Settings."]}, status=status.HTTP_400_BAD_REQUEST)
        sent = send_shipment_emails(shipment, audiences)
        if not sent:
            return Response({"non_field_errors": ["The email could not be sent. Check the email settings and server log."]}, status=status.HTTP_502_BAD_GATEWAY)
        return Response({"sent": sent, "delivery": email_delivery()})


class ShipmentEmailView(ShipmentEmailPreviewView, ShipmentEmailSendView):
    """GET previews, POST sends. Only sending is rate-limited."""

    def get_throttles(self):
        return super().get_throttles() if self.request.method == "POST" else []


class AddressParseView(StaffView):
    """POST parse-address/ {text} — split an address pasted from a customer into form fields."""

    throttle_scope = "staff_geocode"

    def post(self, request):
        serializer = AddressParseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(parse_address(serializer.validated_data["text"]))


class ShipmentBarcodeView(StaffView):
    """GET shipments/<id>/barcode.svg — Code 128 of the tracking reference."""

    def get(self, request, pk):
        shipment = get_object_or_404(Shipment, pk=pk)
        response = HttpResponse(tracking_barcode_svg(shipment.reference), content_type="image/svg+xml")
        response["Cache-Control"] = "private, max-age=86400"  # the reference never changes
        response["Content-Disposition"] = f'inline; filename="{shipment.reference}.svg"'
        return response


# --- Settings --------------------------------------------------------------------------------


def _settings_payload(request, config: EmailSettings) -> dict:
    return {
        **EmailSettingsSerializer(config).data,
        "delivery": email_delivery(),
        "can_edit": request.user.is_superuser,
    }


class EmailSettingsView(StaffView):
    """
    GET settings/email/ — the addresses on outgoing email (any staff).
    PATCH settings/email/ — change them (superusers only).
    """

    def get(self, request):
        return Response(_settings_payload(request, EmailSettings.load()))

    def patch(self, request):
        if not request.user.is_superuser:
            raise PermissionDenied("Only an administrator can change email settings.")
        config = EmailSettings.load()
        serializer = EmailSettingsSerializer(config, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        config = serializer.save(updated_by=request.user)
        return Response(_settings_payload(request, config))


class TestEmailView(StaffView):
    """POST settings/email/test/ {to} — send a test email with the saved settings."""

    throttle_scope = "staff_email"

    def post(self, request):
        serializer = TestEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        to = serializer.validated_data["to"]
        try:
            send_test_email(to, requested_by=request.user.get_username())
        except Exception as exc:  # noqa: BLE001 — show the email service's answer to staff
            log.exception("Test email to %s failed", to)
            return Response(
                {"non_field_errors": [f"The email service rejected the message: {exc}"[:300]]},
                status=status.HTTP_400_BAD_REQUEST,  # 400 so the dashboard shows the reason
            )
        return Response({"to": to, "delivery": email_delivery()})


# --- Overview / charts -----------------------------------------------------------------------


class StatsView(StaffView):
    """GET stats/?days=30 — everything the overview page charts."""

    def get(self, request):
        try:
            days = min(max(int(request.query_params.get("days", 30)), 7), 365)
        except ValueError:
            days = 30
        now = timezone.now()
        today = timezone.localdate()
        start = today - timedelta(days=days - 1)
        prev_start = start - timedelta(days=days)

        shipments = with_latest_status(Shipment.objects.all())
        by_status_rows = shipments.values("latest_status").annotate(n=Count("id"))
        by_status = {row["latest_status"]: row["n"] for row in by_status_rows}
        total = sum(by_status.values())

        created = Shipment.objects.filter(created_at__date__gte=start)
        daily = dict(created.annotate(day=TruncDate("created_at")).values("day").annotate(n=Count("id")).values_list("day", "n"))
        delivered_daily = dict(
            TrackingEvent.objects.filter(status=ShipmentStatus.DELIVERED, occurred_at__date__gte=start)
            .annotate(day=TruncDate("occurred_at"))
            .values("day")
            .annotate(n=Count("shipment", distinct=True))
            .values_list("day", "n")
        )
        series = []
        for i in range(days):
            day = start + timedelta(days=i)
            series.append({"date": day.isoformat(), "created": daily.get(day, 0), "delivered": delivered_daily.get(day, 0)})

        prev_created = Shipment.objects.filter(created_at__date__gte=prev_start, created_at__date__lt=start).count()

        by_service_rows = dict(created.values("service").annotate(n=Count("id")).values_list("service", "n"))
        routes = (
            created.values("origin_country", "destination_country")
            .annotate(n=Count("id"))
            .order_by("-n", "origin_country", "destination_country")[:5]
        )

        recent = StaffShipmentListSerializer(shipments.order_by("-created_at")[:6], many=True).data

        return Response(
            {
                "range": {"days": days, "start": start.isoformat(), "end": today.isoformat(), "generated_at": now},
                "kpis": {
                    "total": total,
                    "active": total - by_status.get(ShipmentStatus.DELIVERED, 0),
                    "delivered": by_status.get(ShipmentStatus.DELIVERED, 0),
                    "exceptions": by_status.get(ShipmentStatus.EXCEPTION, 0),
                    "created_in_range": sum(daily.values()),
                    "created_prev_range": prev_created,
                    "open_rate_requests": RateRequest.objects.filter(state=RateRequest.State.NEW).count(),
                    "unhandled_messages": ContactMessage.objects.filter(handled=False).count(),
                },
                "series": series,
                "by_status": [
                    {"status": s.value, "label": s.label, "count": by_status.get(s.value, 0)} for s in ShipmentStatus
                ],
                "by_service": [
                    {"service": s.value, "label": s.label, "count": by_service_rows.get(s.value, 0)} for s in Service
                ],
                "top_routes": [
                    {"origin": r["origin_country"], "destination": r["destination_country"], "count": r["n"]} for r in routes
                ],
                "recent": recent,
            }
        )


# --- Enquiries -------------------------------------------------------------------------------


class RateRequestListView(StaffView, generics.ListAPIView):
    """GET rate-requests/?state=new"""

    serializer_class = StaffRateRequestSerializer
    pagination_class = StaffPagination

    def get_queryset(self):
        qs = RateRequest.objects.all()
        if (state := self.request.query_params.get("state")) in RateRequest.State.values:
            qs = qs.filter(state=state)
        return qs


class RateRequestUpdateView(StaffView, generics.UpdateAPIView):
    """PATCH rate-requests/<id>/ {state}"""

    serializer_class = StaffRateRequestSerializer
    queryset = RateRequest.objects.all()
    http_method_names = ["patch", "options"]


class ContactMessageListView(StaffView, generics.ListAPIView):
    """GET contact-messages/?handled=false"""

    serializer_class = StaffContactMessageSerializer
    pagination_class = StaffPagination

    def get_queryset(self):
        qs = ContactMessage.objects.all()
        handled = self.request.query_params.get("handled")
        if handled in {"true", "false"}:
            qs = qs.filter(handled=handled == "true")
        return qs


class ContactMessageUpdateView(StaffView, generics.UpdateAPIView):
    """PATCH contact-messages/<id>/ {handled}"""

    serializer_class = StaffContactMessageSerializer
    queryset = ContactMessage.objects.all()
    http_method_names = ["patch", "options"]


# --- Website chat --------------------------------------------------------------------
# Every chat request from the dashboard marks the team as "online" for the widget.


class ChatSummaryView(StaffView):
    """GET chats/summary/ → {"unread", "open"} for the sidebar badge (polled by the dashboard)."""

    def get(self, request):
        chat.mark_staff_present()
        open_chats = Conversation.objects.filter(status=Conversation.Status.OPEN)
        unread = Conversation.objects.filter(staff_unread__gt=0).count()
        return Response({"unread": unread, "open": open_chats.count(), "online": True})


class ChatListView(StaffView):
    """GET chats/?status=open|closed|all&q= — newest activity first, with a preview of the last message."""

    def get(self, request):
        chat.mark_staff_present()
        last = ChatMessage.objects.filter(conversation=OuterRef("pk")).order_by("-created_at", "-id")
        qs = Conversation.objects.annotate(
            preview=Subquery(last.values("body")[:1]), preview_author=Subquery(last.values("author")[:1])
        )
        state = request.query_params.get("status", "open")
        if state in Conversation.Status.values:
            qs = qs.filter(status=state)
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(
                Q(name__icontains=q) | Q(email__icontains=q) | Q(reference__icontains=q) | Q(tracking_reference__icontains=q)
            )
        return Response(
            {
                "results": StaffConversationListSerializer(qs[:200], many=True).data,
                "unread": Conversation.objects.filter(staff_unread__gt=0).count(),
            }
        )


class ChatDetailView(StaffView):
    """GET chats/<id>/ (marks it read) · PATCH {"status": "open"|"closed"}."""

    def get_object(self, pk):
        return get_object_or_404(
            Conversation.objects.prefetch_related(
                Prefetch("messages", queryset=ChatMessage.objects.select_related("staff", "conversation"))
            ),
            pk=pk,
        )

    def get(self, request, pk):
        chat.mark_staff_present()
        conversation = self.get_object(pk)
        if conversation.staff_unread:
            Conversation.objects.filter(pk=pk).update(staff_unread=0)
            conversation.staff_unread = 0
        return Response(StaffConversationSerializer(conversation).data)

    def patch(self, request, pk):
        conversation = self.get_object(pk)
        serializer = StaffConversationSerializer(conversation, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(StaffConversationSerializer(self.get_object(pk)).data)


class ChatReplyView(StaffView):
    """
    POST chats/<id>/messages/ {"body", "send_email"} — reply in the chat; with
    send_email the reply is also emailed (with a link back into the chat).
    Response: {"message", "emailed", "email_delivery"}.
    """

    def get_throttles(self):
        # Only replies that send email count towards the email limit.
        if self.request.data.get("send_email") in (True, "true", "1", 1):
            self.throttle_scope = "staff_email"
            return super().get_throttles()
        return []

    def post(self, request, pk):
        conversation = get_object_or_404(Conversation, pk=pk)
        serializer = StaffChatReplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        chat.mark_staff_present()
        now = timezone.now()
        message = ChatMessage.objects.create(
            conversation=conversation,
            author=ChatMessage.Author.STAFF,
            staff=request.user,
            body=serializer.validated_data["body"],
        )
        Conversation.objects.filter(pk=pk).update(
            visitor_unread=F("visitor_unread") + 1, last_message_at=now, staff_unread=0, status=Conversation.Status.OPEN
        )
        emailed = False
        if serializer.validated_data["send_email"]:
            emailed = chat.email_reply(message)
            if emailed:
                message.emailed = True
                message.save(update_fields=["emailed"])
        return Response(
            {
                "message": StaffChatMessageSerializer(message).data,
                "emailed": emailed,
                "email_delivery": email_delivery(),
            },
            status=status.HTTP_201_CREATED,
        )
