"""
Staff (dashboard) serializers. Separate from the public serializers on purpose:
these expose private fields and must only ever be used behind IsAdminUser.
"""

from decimal import Decimal

from rest_framework import serializers

from .models import ChatMessage, ContactMessage, Conversation, EmailSettings, RateRequest, Shipment, ShipmentStatus, TrackingEvent
from .serializers import validate_country, validate_phone


def _coord(limit: int):
    return serializers.DecimalField(
        max_digits=9,
        decimal_places=6,
        min_value=Decimal(-limit),
        max_value=Decimal(limit),
        required=False,
        allow_null=True,
        coerce_to_string=False,
    )


class StaffEventSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    # Exact point picked on the dashboard map. When omitted, the address/city is geocoded on save.
    location_lat = _coord(90)
    location_lng = _coord(180)

    class Meta:
        model = TrackingEvent
        fields = [
            "id",
            "status",
            "status_display",
            "description",
            "location_address",
            "location_city",
            "location_country",
            "location_lat",
            "location_lng",
            "occurred_at",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_location_country(self, value: str) -> str:
        return validate_country(value) if value else value

    def to_internal_value(self, data):
        # Round map clicks to the field's 6 decimals (~0.1 m) instead of rejecting them.
        if hasattr(data, "copy"):
            data = data.copy()
            for key in ("location_lat", "location_lng"):
                if isinstance(data.get(key), float):
                    data[key] = round(data[key], 6)
        return super().to_internal_value(data)

    def validate(self, attrs):
        if (attrs.get("location_lat") is None) != (attrs.get("location_lng") is None):
            raise serializers.ValidationError({"location_lat": ["Provide both latitude and longitude, or neither."]})
        return attrs


class StaffShipmentListSerializer(serializers.ModelSerializer):
    status = serializers.CharField(source="latest_status", read_only=True)
    status_display = serializers.SerializerMethodField()
    service_display = serializers.CharField(source="get_service_display", read_only=True)

    class Meta:
        model = Shipment
        fields = [
            "id",
            "reference",
            "service",
            "service_display",
            "status",
            "status_display",
            "origin_city",
            "origin_country",
            "destination_city",
            "destination_country",
            "sender_name",
            "recipient_name",
            "created_at",
            "updated_at",
        ]

    def get_status_display(self, obj) -> str:
        return ShipmentStatus(obj.latest_status).label


class StaffShipmentSerializer(serializers.ModelSerializer):
    """Full read/write representation for the dashboard."""

    status = serializers.SerializerMethodField()
    status_display = serializers.SerializerMethodField()
    service_display = serializers.CharField(source="get_service_display", read_only=True)
    created_by = serializers.SerializerMethodField()
    events = StaffEventSerializer(many=True, read_only=True)
    weight_kg = serializers.DecimalField(
        max_digits=9, decimal_places=2, min_value=Decimal("0.01"), max_value=Decimal("30000"), required=False, allow_null=True
    )
    pieces = serializers.IntegerField(min_value=1, max_value=10000, required=False)
    origin_lat = serializers.DecimalField(max_digits=9, decimal_places=6, read_only=True, coerce_to_string=False)
    origin_lng = serializers.DecimalField(max_digits=9, decimal_places=6, read_only=True, coerce_to_string=False)
    destination_lat = serializers.DecimalField(max_digits=9, decimal_places=6, read_only=True, coerce_to_string=False)
    destination_lng = serializers.DecimalField(max_digits=9, decimal_places=6, read_only=True, coerce_to_string=False)

    class Meta:
        model = Shipment
        fields = [
            "id",
            "reference",
            "service",
            "service_display",
            "status",
            "status_display",
            "origin_city",
            "origin_region",
            "origin_postal_code",
            "origin_country",
            "destination_city",
            "destination_region",
            "destination_postal_code",
            "destination_country",
            "origin_lat",
            "origin_lng",
            "destination_lat",
            "destination_lng",
            "sender_name",
            "sender_email",
            "sender_phone",
            "pickup_address",
            "recipient_name",
            "recipient_email",
            "recipient_phone",
            "recipient_address",
            "contents",
            "pieces",
            "weight_kg",
            "parcel_size",
            "internal_notes",
            "created_by",
            "created_at",
            "updated_at",
            "events",
        ]
        read_only_fields = ["id", "reference", "created_at", "updated_at"]
        extra_kwargs = {
            "service": {"error_messages": {"invalid_choice": "Select a service.", "required": "Select a service."}},
            "sender_name": {"required": True, "allow_blank": False},
            "recipient_name": {"required": True, "allow_blank": False},
        }

    validate_origin_country = staticmethod(validate_country)
    validate_destination_country = staticmethod(validate_country)
    validate_sender_phone = staticmethod(validate_phone)
    validate_recipient_phone = staticmethod(validate_phone)

    def _status(self, obj) -> str:
        # Annotated on list/detail querysets; fall back to the model property.
        return getattr(obj, "latest_status", None) or obj.current_status

    def get_status(self, obj) -> str:
        return self._status(obj)

    def get_status_display(self, obj) -> str:
        return ShipmentStatus(self._status(obj)).label

    def get_created_by(self, obj) -> str | None:
        user = obj.created_by
        if user is None:
            return None
        return user.get_full_name() or user.get_username()


class AddressParseSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=1000, trim_whitespace=True)


class StaffRateRequestSerializer(serializers.ModelSerializer):
    service_display = serializers.CharField(source="get_service_display", read_only=True)
    parcel_size_display = serializers.CharField(source="get_parcel_size_display", read_only=True)

    class Meta:
        model = RateRequest
        fields = [
            "id",
            "reference",
            "origin_country",
            "origin_city",
            "destination_country",
            "destination_city",
            "weight_kg",
            "parcel_size",
            "parcel_size_display",
            "quantity",
            "service",
            "service_display",
            "name",
            "email",
            "phone",
            "notes",
            "state",
            "created_at",
        ]
        # Staff can only move a request through its workflow, not rewrite it.
        read_only_fields = [f for f in fields if f != "state"]


class StaffContactMessageSerializer(serializers.ModelSerializer):
    topic_display = serializers.CharField(source="get_topic_display", read_only=True)

    class Meta:
        model = ContactMessage
        fields = ["id", "reference", "name", "email", "phone", "company", "topic", "topic_display", "message", "handled", "created_at"]
        read_only_fields = [f for f in fields if f != "handled"]


# --- Website chat ---------------------------------------------------------------------


class StaffChatMessageSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()

    class Meta:
        model = ChatMessage
        fields = ["id", "author", "name", "body", "emailed", "created_at"]

    def get_name(self, obj) -> str:
        if obj.author == ChatMessage.Author.VISITOR:
            return obj.conversation.name
        return (obj.staff.get_full_name() or obj.staff.get_username()) if obj.staff else "AEVANTA team"


class StaffConversationListSerializer(serializers.ModelSerializer):
    preview = serializers.CharField(read_only=True)
    preview_author = serializers.CharField(read_only=True)

    class Meta:
        model = Conversation
        fields = [
            "id",
            "reference",
            "name",
            "email",
            "tracking_reference",
            "status",
            "staff_unread",
            "last_message_at",
            "created_at",
            "preview",
            "preview_author",
        ]


class StaffConversationSerializer(serializers.ModelSerializer):
    messages = StaffChatMessageSerializer(many=True, read_only=True)
    visitor_online = serializers.SerializerMethodField()
    shipment_id = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = [
            "id",
            "reference",
            "name",
            "email",
            "tracking_reference",
            "shipment_id",
            "page_url",
            "status",
            "staff_unread",
            "visitor_online",
            "visitor_last_seen_at",
            "last_message_at",
            "created_at",
            "messages",
        ]
        read_only_fields = [f for f in fields if f != "status"]

    def get_visitor_online(self, obj) -> bool:
        from .chat import visitor_online

        return visitor_online(obj)

    def get_shipment_id(self, obj):
        if not obj.tracking_reference:
            return None
        return Shipment.objects.filter(reference=obj.tracking_reference).values_list("id", flat=True).first()


class StaffChatReplySerializer(serializers.Serializer):
    body = serializers.CharField(min_length=1, max_length=4000, trim_whitespace=True)
    send_email = serializers.BooleanField(default=False)


class EmailSettingsSerializer(serializers.ModelSerializer):
    updated_by = serializers.SerializerMethodField()

    class Meta:
        model = EmailSettings
        fields = ["from_name", "from_email", "support_email", "notify_email", "shipment_emails_enabled", "updated_at", "updated_by"]
        read_only_fields = ["updated_at", "updated_by"]

    def get_updated_by(self, obj):
        user = obj.updated_by
        return (user.get_full_name() or user.get_username()) if user else None

    def validate_from_name(self, value):
        value = " ".join(value.split())  # no line breaks in an email header
        if not value:
            raise serializers.ValidationError("Enter the sender name customers should see.")
        return value

    def _address(self, value):
        return value.strip().lower()

    validate_from_email = validate_support_email = validate_notify_email = _address


class TestEmailSerializer(serializers.Serializer):
    to = serializers.EmailField(max_length=254)
