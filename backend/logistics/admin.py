from django.contrib import admin

from .models import ChatMessage, ContactMessage, Conversation, CoverageRegion, EmailSettings, RateRequest, Shipment, TrackingEvent


class TrackingEventInline(admin.TabularInline):
    model = TrackingEvent
    extra = 1
    fields = ["status", "occurred_at", "location_address", "location_city", "location_country", "location_lat", "location_lng", "description"]
    ordering = ["-occurred_at"]


@admin.register(Shipment)
class ShipmentAdmin(admin.ModelAdmin):
    list_display = ["reference", "service", "origin_country", "destination_country", "status_display", "created_at"]
    list_filter = ["service", "created_at"]
    search_fields = ["reference", "sender_name", "recipient_name", "sender_email", "recipient_email", "origin_city", "destination_city"]
    readonly_fields = ["reference", "created_at", "updated_at"]
    inlines = [TrackingEventInline]
    fieldsets = [
        ("Shipment", {"fields": ["reference", "service", "created_at", "updated_at"]}),
        (
            "Route (public)",
            {
                "fields": [
                    ("origin_city", "origin_region", "origin_postal_code", "origin_country"),
                    ("destination_city", "destination_region", "destination_postal_code", "destination_country"),
                ],
            },
        ),
        ("Sender (private)", {"fields": ["sender_name", ("sender_email", "sender_phone"), "pickup_address"]}),
        (
            "Recipient (private — never shown on tracking)",
            {"fields": ["recipient_name", ("recipient_email", "recipient_phone"), "recipient_address"]},
        ),
        ("Package", {"fields": ["contents", ("pieces", "weight_kg", "parcel_size")]}),
        (
            "Map coordinates (exact — internal only)",
            {
                "fields": [("origin_lat", "origin_lng"), ("destination_lat", "destination_lng")],
                "description": "Filled automatically from the addresses. The public map shows these rounded to ~1 km. "
                "Edit only to correct a wrong pin.",
            },
        ),
        ("Internal", {"fields": ["internal_notes"]}),
    ]

    @admin.display(description="Status")
    def status_display(self, obj):
        return dict(TrackingEvent._meta.get_field("status").choices).get(obj.current_status, obj.current_status)


@admin.register(RateRequest)
class RateRequestAdmin(admin.ModelAdmin):
    list_display = ["reference", "name", "origin_country", "destination_country", "weight_kg", "parcel_size", "state", "created_at"]
    list_filter = ["state", "parcel_size", "service", "created_at"]
    list_editable = ["state"]
    search_fields = ["reference", "name", "email"]
    readonly_fields = [f.name for f in RateRequest._meta.fields if f.name != "state"]


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ["reference", "name", "topic", "handled", "created_at"]
    list_filter = ["handled", "topic", "created_at"]
    list_editable = ["handled"]
    search_fields = ["reference", "name", "email", "company"]
    readonly_fields = [f.name for f in ContactMessage._meta.fields if f.name != "handled"]


@admin.register(CoverageRegion)
class CoverageRegionAdmin(admin.ModelAdmin):
    list_display = ["country_code", "city", "is_confirmed", "sort_order"]
    list_filter = ["is_confirmed", "country_code"]
    list_editable = ["is_confirmed", "sort_order"]


class ChatMessageInline(admin.TabularInline):
    model = ChatMessage
    extra = 0
    fields = ["created_at", "author", "staff", "body", "emailed"]
    readonly_fields = ["created_at", "author", "staff", "body", "emailed"]
    can_delete = False


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    """Read-mostly: replies are sent from the /dashboard Messages inbox."""

    list_display = ["reference", "name", "email", "status", "staff_unread", "last_message_at"]
    list_filter = ["status"]
    search_fields = ["reference", "name", "email", "tracking_reference"]
    readonly_fields = ["reference", "name", "email", "tracking_reference", "page_url", "created_at", "last_message_at"]
    exclude = ["token_hash", "staff_unread", "visitor_unread", "visitor_last_seen_at"]
    inlines = [ChatMessageInline]


@admin.register(EmailSettings)
class EmailSettingsAdmin(admin.ModelAdmin):
    list_display = ["__str__", "from_email", "support_email", "notify_email", "shipment_emails_enabled", "updated_at"]
    readonly_fields = ["updated_at", "updated_by"]

    def has_add_permission(self, request):
        return not EmailSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
