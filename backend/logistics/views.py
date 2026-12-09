import logging

from django.db.models import Prefetch
from django.utils import timezone
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import CoverageRegion, Shipment, TrackingEvent
from .notifications import notify_team
from .references import new_message_reference, new_request_reference, normalize_tracking_reference
from .serializers import ContactMessageSerializer, CoverageSerializer, PublicShipmentSerializer, RateRequestSerializer

log = logging.getLogger("logistics")

NO_STORE = {"Cache-Control": "no-store"}


class TrackingView(APIView):
    """GET /api/public/tracking/<reference>/ — public, no account required."""

    throttle_scope = "tracking"

    def get(self, request, reference: str):
        normalized = normalize_tracking_reference(reference)
        # Malformed and unknown references get the same response, so the
        # endpoint doesn't reveal anything about reference structure or existence.
        not_found = Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND, headers=NO_STORE)
        if normalized is None:
            return not_found
        shipment = (
            Shipment.objects.filter(reference=normalized)
            .prefetch_related(Prefetch("events", queryset=TrackingEvent.objects.order_by("-occurred_at", "-id")))
            .first()
        )
        if shipment is None:
            return not_found
        return Response(PublicShipmentSerializer(shipment).data, headers=NO_STORE)


class _EnquiryCreateView(APIView):
    serializer_class: type
    fake_reference: staticmethod
    label: str

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.is_spam():
            # Look successful to bots, store nothing.
            log.info("Discarded %s submission (honeypot)", self.label)
            return Response(
                {"reference": self.fake_reference(), "created_at": timezone.now()},
                status=status.HTTP_201_CREATED,
                headers=NO_STORE,
            )
        obj = serializer.save()
        notify_team(self.label, obj)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=NO_STORE)


class RateRequestCreateView(_EnquiryCreateView):
    """POST /api/public/rate-requests/ — a request for a price, not a booking."""

    throttle_scope = "rate_requests"
    serializer_class = RateRequestSerializer
    fake_reference = staticmethod(new_request_reference)
    label = "rate request"


class ContactCreateView(_EnquiryCreateView):
    """POST /api/public/contact/"""

    throttle_scope = "contact"
    serializer_class = ContactMessageSerializer
    fake_reference = staticmethod(new_message_reference)
    label = "contact message"


class CoverageListView(ListAPIView):
    """GET /api/public/coverage/ — confirmed locations only."""

    throttle_scope = "coverage"
    serializer_class = CoverageSerializer
    pagination_class = None
    queryset = CoverageRegion.objects.filter(is_confirmed=True)
