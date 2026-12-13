"""
Public API serializers. Field lists are explicit allow-lists: adding a model
field never exposes it publicly by accident.
"""

import re
from decimal import Decimal

from rest_framework import serializers

from .countries import COUNTRY_CODES
from .geocoding import distance_km
from .references import normalize_tracking_reference
from .models import ContactMessage, CoverageRegion, ParcelSize, RateRequest, Shipment, TrackingEvent

PHONE_RE = re.compile(r"^[+()\d\s-]{6,24}$")


# Customer premises are published at 2 decimal places (~1 km), never exactly.
PUBLIC_DECIMALS = 2
# Event scans this close to the sender/recipient are treated as "at the premises".
PREMISES_RADIUS_KM = 1.0


def public_point(lat, lng, *, approximate: bool):
    if lat is None or lng is None:
        return None, None
    if approximate:
        return round(float(lat), PUBLIC_DECIMALS), round(float(lng), PUBLIC_DECIMALS)
    return float(lat), float(lng)


def _place(city: str, country: str, lat=None, lng=None, *, approximate: bool):
    lat, lng = public_point(lat, lng, approximate=approximate)
    return {"city": city, "country": country, "lat": lat, "lng": lng}


def _premises(shipment):
    """Exact origin/destination points — used only to decide what to blur."""
    points = [(shipment.origin_lat, shipment.origin_lng), (shipment.destination_lat, shipment.destination_lng)]
    return [p for p in points if None not in p]


# --- Tracking (read-only) --------------------------------------------------------


class PublicTrackingEventSerializer(serializers.ModelSerializer):
    location = serializers.SerializerMethodField()

    class Meta:
        model = TrackingEvent
        fields = ["status", "description", "location", "occurred_at"]

    def get_location(self, obj):
        if not (obj.location_city or obj.location_country):
            return None
        near_premises = obj.location_lat is not None and any(
            distance_km((obj.location_lat, obj.location_lng), p) <= PREMISES_RADIUS_KM for p in _premises(obj.shipment)
        )
        return _place(obj.location_city, obj.location_country, obj.location_lat, obj.location_lng, approximate=near_premises)


class PublicShipmentSerializer(serializers.ModelSerializer):
    """
    Route-level data plus the package facts carriers normally publish (pieces,
    weight, packaging). No names, street addresses, postcodes, contact details,
    contents, notes or internal ids.
    """

    status = serializers.SerializerMethodField()
    service = serializers.CharField(source="get_service_display")
    origin = serializers.SerializerMethodField()
    destination = serializers.SerializerMethodField()
    package = serializers.SerializerMethodField()
    events = PublicTrackingEventSerializer(many=True)

    class Meta:
        model = Shipment
        fields = ["reference", "status", "service", "origin", "destination", "package", "created_at", "updated_at", "events"]

    def get_status(self, obj):
        events = list(obj.events.all())  # prefetched, newest first
        return events[0].status if events else "created"

    def get_origin(self, obj):
        place = _place(obj.origin_city, obj.origin_country, obj.origin_lat, obj.origin_lng, approximate=True)
        return {**place, "region": obj.origin_region}

    def get_destination(self, obj):
        place = _place(obj.destination_city, obj.destination_country, obj.destination_lat, obj.destination_lng, approximate=True)
        return {**place, "region": obj.destination_region}

    def get_package(self, obj):
        return {
            "pieces": obj.pieces,
            "weight_kg": float(obj.weight_kg) if obj.weight_kg is not None else None,
            "packaging": obj.get_parcel_size_display() if obj.parcel_size else "",
        }


# --- Enquiries (write-only) ----------------------------------------------------------


class HoneypotMixin(serializers.Serializer):
    """`website` is a hidden field; people leave it empty, naive bots fill it."""

    website = serializers.CharField(required=False, allow_blank=True, write_only=True, max_length=200)

    def is_spam(self) -> bool:
        return bool(str(self.initial_data.get("website", "")).strip())


def validate_country(value: str) -> str:
    code = value.upper()
    if code not in COUNTRY_CODES:
        raise serializers.ValidationError("Select a valid country.")
    return code


def validate_phone(value: str) -> str:
    if value and not PHONE_RE.match(value):
        raise serializers.ValidationError("Enter a valid phone number.")
    return value


class RateRequestSerializer(HoneypotMixin, serializers.ModelSerializer):
    weight_kg = serializers.DecimalField(max_digits=9, decimal_places=2, min_value=Decimal("0.01"), max_value=Decimal("30000"), write_only=True)
    quantity = serializers.IntegerField(required=False, allow_null=True, min_value=1, max_value=10000, write_only=True)
    notes = serializers.CharField(required=False, allow_blank=True, max_length=2000, write_only=True)

    class Meta:
        model = RateRequest
        fields = [
            "reference",
            "created_at",
            "origin_country",
            "origin_city",
            "destination_country",
            "destination_city",
            "weight_kg",
            "parcel_size",
            "quantity",
            "service",
            "name",
            "email",
            "phone",
            "notes",
            "website",
        ]
        read_only_fields = ["reference", "created_at"]
        # Inputs are accepted but never echoed back — the response is a receipt.
        # (Explicitly declared fields above set write_only themselves.)
        extra_kwargs = {
            **{f: {"write_only": True} for f in ["origin_country", "origin_city", "destination_country", "destination_city",
                                                 "parcel_size", "service", "email", "phone"]},
            "name": {"write_only": True, "min_length": 2},
        }

    validate_origin_country = staticmethod(validate_country)
    validate_destination_country = staticmethod(validate_country)
    validate_phone = staticmethod(validate_phone)

    def validate(self, attrs):
        if attrs.get("parcel_size") != ParcelSize.PALLET and attrs.get("weight_kg", 0) > 1000:
            raise serializers.ValidationError({"weight_kg": "Over 1,000 kg? Choose Pallet, or contact our freight team."})
        attrs.pop("website", None)
        return attrs


class ContactMessageSerializer(HoneypotMixin, serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ["reference", "created_at", "name", "email", "phone", "company", "topic", "message", "website"]
        read_only_fields = ["reference", "created_at"]
        extra_kwargs = {
            "name": {"write_only": True, "min_length": 2},
            "email": {"write_only": True},
            "phone": {"write_only": True},
            "company": {"write_only": True},
            "topic": {"write_only": True},
            "message": {"write_only": True, "min_length": 10, "max_length": 4000},
        }

    validate_phone = staticmethod(validate_phone)

    def validate(self, attrs):
        attrs.pop("website", None)
        return attrs


# --- Coverage (read-only) ------------------------------------------------------------


class CoverageSerializer(serializers.ModelSerializer):
    class Meta:
        model = CoverageRegion
        fields = ["country_code", "city", "services", "notes"]


# --- Website chat ---------------------------------------------------------------------


def chat_author_name(message) -> str:
    if message.author == "visitor":
        return message.conversation.name
    if message.staff and message.staff.first_name:
        return message.staff.first_name
    return "AEVANTA team"


class PublicChatMessageSerializer(serializers.Serializer):
    """What the visitor sees: no staff usernames or emails, only a first name."""

    id = serializers.IntegerField()
    author = serializers.CharField()
    name = serializers.SerializerMethodField()
    body = serializers.CharField()
    created_at = serializers.DateTimeField()

    def get_name(self, obj) -> str:
        return chat_author_name(obj)


class ChatStartSerializer(HoneypotMixin, serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120, trim_whitespace=True)
    email = serializers.EmailField(max_length=254)
    tracking_reference = serializers.CharField(required=False, allow_blank=True, max_length=40)
    message = serializers.CharField(min_length=2, max_length=4000, trim_whitespace=True)
    page = serializers.CharField(required=False, allow_blank=True, max_length=300)

    def validate_tracking_reference(self, value: str) -> str:
        if not value.strip():
            return ""
        normalized = normalize_tracking_reference(value)
        if normalized is None:
            raise serializers.ValidationError("That doesn't look like an AEVANTA tracking number (AEV-…).")
        return normalized


class ChatMessageInputSerializer(serializers.Serializer):
    body = serializers.CharField(min_length=1, max_length=4000, trim_whitespace=True)
