import uuid

from django.core.validators import MinValueValidator
from django.db import models

from .geocoding import geocode
from .references import new_message_reference, new_request_reference, new_tracking_reference


def _coord_field(label: str):
    return models.DecimalField(
        max_digits=9,
        decimal_places=6,
        null=True,
        blank=True,
        help_text=f"{label}. Filled automatically from the address; recalculated when the address changes.",
    )


class _Geo:
    """Describes one geocoded location on a model: its address parts and coordinate fields."""

    def __init__(self, address: str | None, city: str, country: str, lat: str, lng: str):
        self.address, self.city, self.country, self.lat, self.lng = address, city, country, lat, lng

    def parts(self, obj):
        return (getattr(obj, self.address) if self.address else "", getattr(obj, self.city), getattr(obj, self.country))


def _sync_coords(obj, previous, geo: _Geo):
    """
    Geocode when coordinates are missing, or when the address changed but the
    coordinates were not edited by hand at the same time.
    """
    lat, lng = getattr(obj, geo.lat), getattr(obj, geo.lng)
    if previous is not None and geo.parts(obj) != geo.parts(previous):
        coords_untouched = (lat, lng) == (getattr(previous, geo.lat), getattr(previous, geo.lng))
        if coords_untouched:
            lat = lng = None
    if lat is None or lng is None:
        point = geocode(*geo.parts(obj))
        lat, lng = point if point else (None, None)
    setattr(obj, geo.lat, lat)
    setattr(obj, geo.lng, lng)


def _previous(obj):
    if obj._state.adding or obj.pk is None:
        return None
    return type(obj).objects.filter(pk=obj.pk).first()


class Service(models.TextChoices):
    EXPRESS = "express", "AEVANTA Express"
    INTERNATIONAL = "international", "AEVANTA International"
    FREIGHT = "freight", "AEVANTA Freight"
    BUSINESS = "business", "AEVANTA Business"


class ShipmentStatus(models.TextChoices):
    CREATED = "created", "Shipment Created"
    PICKED_UP = "picked_up", "Picked Up"
    AT_FACILITY = "at_facility", "At Sorting Facility"
    IN_TRANSIT = "in_transit", "In Transit"
    CUSTOMS = "customs", "Customs Processing"
    OUT_FOR_DELIVERY = "out_for_delivery", "Out for Delivery"
    DELIVERED = "delivered", "Delivered"
    EXCEPTION = "exception", "Delivery Exception"


def _unique_reference(model, field: str, factory):
    for _ in range(10):
        ref = factory()
        if not model.objects.filter(**{field: ref}).exists():
            return ref
    raise RuntimeError("Could not allocate a unique reference")


class Shipment(models.Model):
    """
    A shipment registered by AEVANTA operations. Only the fields listed in
    PublicShipmentSerializer are ever exposed publicly; recipient details and
    notes stay internal.

    Future customer accounts can attach via a nullable FK without changing the
    public tracking contract.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference = models.CharField(max_length=20, unique=True, editable=False, db_index=True)
    service = models.CharField(max_length=20, choices=Service.choices)

    origin_city = models.CharField(max_length=120)
    origin_country = models.CharField(max_length=2, help_text="ISO 3166-1 alpha-2, e.g. GB")
    destination_city = models.CharField(max_length=120)
    destination_country = models.CharField(max_length=2, help_text="ISO 3166-1 alpha-2, e.g. NG")

    # Private — never serialised publicly.
    pickup_address = models.TextField(blank=True, help_text="Sender's street address (private).")
    recipient_name = models.CharField(max_length=160, blank=True)
    recipient_address = models.TextField(blank=True, help_text="Street address (private).")
    recipient_phone = models.CharField(max_length=40, blank=True)
    internal_notes = models.TextField(blank=True)

    # Exact coordinates (internal). Published only in rounded form — see serializers.public_point.
    origin_lat = _coord_field("Origin latitude")
    origin_lng = _coord_field("Origin longitude")
    destination_lat = _coord_field("Destination latitude")
    destination_lng = _coord_field("Destination longitude")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    GEO = (
        _Geo("pickup_address", "origin_city", "origin_country", "origin_lat", "origin_lng"),
        _Geo("recipient_address", "destination_city", "destination_country", "destination_lat", "destination_lng"),
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.reference

    def save(self, *args, **kwargs):
        if not self.reference:
            self.reference = _unique_reference(Shipment, "reference", new_tracking_reference)
        self.origin_country = self.origin_country.upper()
        self.destination_country = self.destination_country.upper()
        previous = _previous(self)
        for geo in self.GEO:
            _sync_coords(self, previous, geo)
        super().save(*args, **kwargs)

    @property
    def current_status(self) -> str:
        """Status is derived from the latest recorded event — one source of truth."""
        latest = self.events.order_by("-occurred_at", "-id").first()
        return latest.status if latest else ShipmentStatus.CREATED


class TrackingEvent(models.Model):
    shipment = models.ForeignKey(Shipment, related_name="events", on_delete=models.CASCADE)
    status = models.CharField(max_length=20, choices=ShipmentStatus.choices)
    description = models.CharField(max_length=255, blank=True, help_text="Shown publicly. Do not include personal data.")
    location_address = models.CharField(
        max_length=255, blank=True, help_text="Optional street address of the scan point (e.g. depot). Not shown publicly."
    )
    location_city = models.CharField(max_length=120, blank=True)
    location_country = models.CharField(max_length=2, blank=True)
    location_lat = _coord_field("Latitude")
    location_lng = _coord_field("Longitude")
    occurred_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    GEO = _Geo("location_address", "location_city", "location_country", "location_lat", "location_lng")

    class Meta:
        ordering = ["-occurred_at", "-id"]

    def __str__(self):
        return f"{self.shipment.reference} · {self.get_status_display()}"

    def save(self, *args, **kwargs):
        self.location_country = self.location_country.upper()
        _sync_coords(self, _previous(self), self.GEO)
        super().save(*args, **kwargs)
        Shipment.objects.filter(pk=self.shipment_id).update(updated_at=self.created_at)


class ParcelSize(models.TextChoices):
    ENVELOPE = "envelope", "Envelope"
    SMALL = "small", "Small box"
    MEDIUM = "medium", "Medium box"
    LARGE = "large", "Large box"
    PALLET = "pallet", "Pallet"


class RateRequest(models.Model):
    """A request for a price. An enquiry — never a booking."""

    class State(models.TextChoices):
        NEW = "new", "New"
        QUOTED = "quoted", "Price sent"
        CLOSED = "closed", "Closed"

    reference = models.CharField(max_length=20, unique=True, editable=False)
    origin_country = models.CharField(max_length=2)
    origin_city = models.CharField(max_length=120, blank=True)
    destination_country = models.CharField(max_length=2)
    destination_city = models.CharField(max_length=120, blank=True)
    weight_kg = models.DecimalField(max_digits=9, decimal_places=2, validators=[MinValueValidator(0.01)])
    parcel_size = models.CharField(max_length=10, choices=ParcelSize.choices)
    quantity = models.PositiveIntegerField(null=True, blank=True)
    service = models.CharField(max_length=20, choices=Service.choices, blank=True)

    name = models.CharField(max_length=120)
    email = models.EmailField(max_length=254)
    phone = models.CharField(max_length=40, blank=True)
    notes = models.TextField(blank=True)

    state = models.CharField(max_length=10, choices=State.choices, default=State.NEW)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.reference} · {self.origin_country}→{self.destination_country}"

    def save(self, *args, **kwargs):
        if not self.reference:
            self.reference = _unique_reference(RateRequest, "reference", new_request_reference)
        super().save(*args, **kwargs)


class ContactMessage(models.Model):
    class Topic(models.TextChoices):
        GENERAL = "general", "General enquiry"
        TRACKING = "tracking", "Tracking"
        SHIPPING = "shipping", "Sending a shipment"
        BUSINESS = "business", "Business or freight"
        PARTNERSHIP = "partnership", "Partnership"
        OTHER = "other", "Other"

    reference = models.CharField(max_length=20, unique=True, editable=False)
    name = models.CharField(max_length=120)
    email = models.EmailField(max_length=254)
    phone = models.CharField(max_length=40, blank=True)
    company = models.CharField(max_length=160, blank=True)
    topic = models.CharField(max_length=20, choices=Topic.choices, default=Topic.GENERAL)
    message = models.TextField()
    handled = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.reference} · {self.get_topic_display()}"

    def save(self, *args, **kwargs):
        if not self.reference:
            self.reference = _unique_reference(ContactMessage, "reference", new_message_reference)
        super().save(*args, **kwargs)


class CoverageRegion(models.Model):
    """
    Locations AEVANTA publishes as served. Only rows with is_confirmed=True are
    exposed — keep unverified coverage unconfirmed.
    """

    country_code = models.CharField(max_length=2)
    city = models.CharField(max_length=120, blank=True, help_text="Leave blank for country-wide coverage.")
    services = models.JSONField(default=list, blank=True, help_text='e.g. ["express", "international"]')
    notes = models.CharField(max_length=200, blank=True, help_text="Shown publicly.")
    is_confirmed = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "country_code", "city"]
        constraints = [models.UniqueConstraint(fields=["country_code", "city"], name="unique_coverage_location")]

    def __str__(self):
        return f"{self.country_code} {self.city or '(country-wide)'}"

    def save(self, *args, **kwargs):
        self.country_code = self.country_code.upper()
        super().save(*args, **kwargs)
