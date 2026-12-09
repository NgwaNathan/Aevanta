from datetime import timedelta
from decimal import Decimal as D

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from logistics.models import Shipment, TrackingEvent

DEMO_MARKER = "Seeded by seed_dev_data for local testing."


class Command(BaseCommand):
    help = "Create a DEMO shipment (London → Lagos) for local testing. Refuses to run unless DEBUG is on."

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_dev_data only runs with DJANGO_DEBUG=true — never seed demo data in production.")

        removed, _ = Shipment.objects.filter(internal_notes=DEMO_MARKER).delete()
        if removed:
            self.stdout.write(f"Removed previous demo data ({removed} rows).")

        now = timezone.now()
        # Coordinates are set explicitly so the demo works without network geocoding.
        shipment = Shipment.objects.create(
            service="international",
            origin_city="London",
            origin_country="GB",
            destination_city="Lagos",
            destination_country="NG",
            pickup_address="DEMO — 1 Example Street, London",
            origin_lat=D("51.515500"),
            origin_lng=D("-0.092200"),
            recipient_name="DEMO — not a real customer",
            recipient_address="DEMO — 2 Sample Avenue, Ikoyi, Lagos",
            recipient_phone="+00 000 0000",
            destination_lat=D("6.452000"),
            destination_lng=D("3.435000"),
            internal_notes=DEMO_MARKER,
        )
        steps = [
            # status, hours ago, city, country, lat, lng, description
            ("created", 74, "", "", None, None, "Shipment registered."),
            # Collected at the sender's door — the public map blurs this (~1 km).
            ("picked_up", 70, "London", "GB", D("51.515700"), D("-0.092600"), "Collected from sender."),
            ("at_facility", 60, "London Heathrow", "GB", D("51.470000"), D("-0.454300"), "Processed at AEVANTA hub."),
            ("in_transit", 48, "", "", None, None, "Departed on international linehaul."),
            ("customs", 20, "Lagos", "NG", D("6.577400"), D("3.321200"), "Arrived at destination — with customs for clearance."),
        ]
        for status, hours_ago, city, country, lat, lng, description in steps:
            TrackingEvent.objects.create(
                shipment=shipment,
                status=status,
                occurred_at=now - timedelta(hours=hours_ago),
                location_city=city,
                location_country=country,
                location_lat=lat,
                location_lng=lng,
                description=description,
            )
        # Backdate the demo record so "Created" matches its first event.
        Shipment.objects.filter(pk=shipment.pk).update(
            created_at=now - timedelta(hours=steps[0][1]),
            updated_at=now - timedelta(hours=steps[-1][1]),
        )
        self.stdout.write(self.style.SUCCESS(f"Demo shipment created: {shipment.reference}"))
