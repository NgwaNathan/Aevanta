from datetime import timedelta
from decimal import Decimal as D
from unittest import mock

from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.settings import api_settings
from rest_framework.test import APIClient

from .geocoding import geocode
from .models import ContactMessage, CoverageRegion, RateRequest, Shipment, TrackingEvent
from .references import CROCKFORD, new_tracking_reference, normalize_tracking_reference


class ReferenceTests(TestCase):
    def test_format_and_alphabet(self):
        ref = new_tracking_reference()
        self.assertRegex(ref, r"^AEV-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$")
        self.assertTrue(all(c in CROCKFORD for c in ref[4:].replace("-", "")))

    def test_references_are_unpredictable(self):
        self.assertEqual(len({new_tracking_reference() for _ in range(500)}), 500)

    def test_normalisation(self):
        self.assertEqual(normalize_tracking_reference(" aev 7k2m-9qxa 41hd "), "AEV-7K2M-9QXA-41HD")
        self.assertEqual(normalize_tracking_reference("7K2M9QXA41HO"), "AEV-7K2M-9QXA-41H0")  # O → 0
        self.assertIsNone(normalize_tracking_reference("AEV-123"))
        self.assertIsNone(normalize_tracking_reference("'; DROP TABLE--"))


@override_settings(GEOCODING_ENABLED=False)  # tests never call the real geocoder
class ApiTestCase(TestCase):
    def setUp(self):
        cache.clear()  # reset throttle counters
        self.client = APIClient()


class TrackingTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.shipment = Shipment.objects.create(
            service="express",
            origin_city="Leeds",
            origin_country="gb",
            destination_city="Lagos",
            destination_country="ng",
            recipient_name="Secret Person",
            recipient_address="1 Private Road",
            recipient_phone="+44 7000 000000",
            internal_notes="fragile — handle with care",
        )
        now = timezone.now()
        TrackingEvent.objects.create(shipment=self.shipment, status="picked_up", occurred_at=now - timedelta(hours=5), location_city="Leeds", location_country="gb")
        TrackingEvent.objects.create(shipment=self.shipment, status="in_transit", occurred_at=now - timedelta(hours=1))

    def url(self, ref):
        return f"/api/public/tracking/{ref}/"

    def test_returns_public_shipment(self):
        res = self.client.get(self.url(self.shipment.reference))
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["reference"], self.shipment.reference)
        self.assertEqual(body["status"], "in_transit")  # latest event wins
        self.assertEqual(body["origin"], {"city": "Leeds", "country": "GB", "region": "", "lat": None, "lng": None})
        self.assertEqual(body["package"], {"pieces": 1, "weight_kg": None, "packaging": ""})
        self.assertEqual([e["status"] for e in body["events"]], ["in_transit", "picked_up"])
        self.assertIsNone(body["events"][0]["location"])
        self.assertEqual(res["Cache-Control"], "no-store")

    def test_never_exposes_private_fields(self):
        body = self.client.get(self.url(self.shipment.reference)).content.decode()
        for secret in ["Secret Person", "1 Private Road", "7000", "fragile", str(self.shipment.id)]:
            self.assertNotIn(secret, body)
        self.assertEqual(
            set(self.client.get(self.url(self.shipment.reference)).json()),
            {"reference", "status", "service", "origin", "destination", "package", "created_at", "updated_at", "events"},
        )

    def test_accepts_loosely_typed_reference(self):
        loose = self.shipment.reference.lower().replace("-", " ")
        self.assertEqual(self.client.get(self.url(loose)).status_code, 200)

    def test_unknown_reference_404(self):
        self.assertEqual(self.client.get(self.url("AEV-0000-0000-0000")).status_code, 404)

    def test_malformed_reference_404_without_query(self):
        with self.assertNumQueries(0):
            res = self.client.get(self.url("not-a-reference"))
        self.assertEqual(res.status_code, 404)

    def test_new_shipment_without_events_is_created(self):
        s = Shipment.objects.create(service="freight", origin_city="A", origin_country="GB", destination_city="B", destination_country="FR")
        body = self.client.get(self.url(s.reference)).json()
        self.assertEqual(body["status"], "created")
        self.assertEqual(body["events"], [])

    def test_throttled(self):
        rates = {**api_settings.DEFAULT_THROTTLE_RATES, "tracking": "2/min"}
        with mock.patch("rest_framework.throttling.ScopedRateThrottle.THROTTLE_RATES", rates):
            codes = [self.client.get(self.url("AEV-0000-0000-0000")).status_code for _ in range(3)]
        self.assertEqual(codes, [404, 404, 429])


VALID_RATE = {
    "origin_country": "GB",
    "destination_country": "NG",
    "weight_kg": 2.5,
    "parcel_size": "small",
    "name": "Ada Customer",
    "email": "ada@example.com",
}


class RateRequestTests(ApiTestCase):
    url = "/api/public/rate-requests/"

    def test_creates_request_and_returns_receipt_only(self):
        res = self.client.post(self.url, VALID_RATE, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        body = res.json()
        self.assertEqual(set(body), {"reference", "created_at"})
        self.assertRegex(body["reference"], r"^RQ-")
        self.assertEqual(RateRequest.objects.get().email, "ada@example.com")

    def test_validation_errors(self):
        res = self.client.post(self.url, {**VALID_RATE, "origin_country": "XX", "email": "nope", "weight_kg": 0, "parcel_size": "crate"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertTrue({"origin_country", "email", "weight_kg", "parcel_size"} <= set(res.json()))
        self.assertFalse(RateRequest.objects.exists())

    def test_heavy_shipments_must_be_pallet(self):
        res = self.client.post(self.url, {**VALID_RATE, "weight_kg": 1500}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("weight_kg", res.json())
        self.assertEqual(self.client.post(self.url, {**VALID_RATE, "weight_kg": 1500, "parcel_size": "pallet"}, format="json").status_code, 201)

    def test_honeypot_is_accepted_but_not_stored(self):
        res = self.client.post(self.url, {**VALID_RATE, "website": "http://spam.example"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertFalse(RateRequest.objects.exists())


class ContactTests(ApiTestCase):
    url = "/api/public/contact/"
    valid = {"name": "Ada", "email": "ada@example.com", "topic": "partnership", "message": "We'd like to discuss a partnership."}

    def test_creates_message(self):
        res = self.client.post(self.url, self.valid, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(ContactMessage.objects.get().topic, "partnership")

    def test_short_message_rejected(self):
        res = self.client.post(self.url, {**self.valid, "message": "hi"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("message", res.json())

    def test_honeypot(self):
        self.assertEqual(self.client.post(self.url, {**self.valid, "website": "x"}, format="json").status_code, 201)
        self.assertFalse(ContactMessage.objects.exists())


class CoverageTests(ApiTestCase):
    def test_only_confirmed_coverage_is_listed(self):
        CoverageRegion.objects.create(country_code="gb", city="London", services=["express"], is_confirmed=True)
        CoverageRegion.objects.create(country_code="fr", city="Paris", is_confirmed=False)
        body = self.client.get("/api/public/coverage/").json()
        self.assertEqual(body, [{"country_code": "GB", "city": "London", "services": ["express"], "notes": ""}])


@override_settings(CORS_ALLOWED_ORIGINS=["http://localhost:3000"])
class CorsTests(ApiTestCase):
    def test_allowed_origin(self):
        res = self.client.get("/api/public/coverage/", HTTP_ORIGIN="http://localhost:3000")
        self.assertEqual(res["Access-Control-Allow-Origin"], "http://localhost:3000")

    def test_other_origin_not_allowed(self):
        res = self.client.get("/api/public/coverage/", HTTP_ORIGIN="https://evil.example")
        self.assertNotIn("Access-Control-Allow-Origin", res)


class MapPrivacyTests(ApiTestCase):
    """Exact coordinates are internal; customer premises are published at ~1 km precision."""

    def setUp(self):
        super().setUp()
        self.s = Shipment.objects.create(
            service="international", origin_city="London", origin_country="GB", destination_city="Lagos", destination_country="NG",
            origin_lat="51.515512", origin_lng="-0.092233", destination_lat="6.452045", destination_lng="3.435078",
            recipient_address="2 Sample Avenue",
        )
        now = timezone.now()
        # At the recipient's door (≈50 m away) → must be blurred.
        TrackingEvent.objects.create(shipment=self.s, status="delivered", occurred_at=now, location_city="Lagos", location_country="NG",
                                     location_lat="6.452300", location_lng="3.435300")
        # At a hub far from either premises → exact.
        TrackingEvent.objects.create(shipment=self.s, status="at_facility", occurred_at=now - timedelta(hours=9),
                                     location_city="Heathrow", location_country="GB", location_lat="51.470022", location_lng="-0.454295")

    def test_rounding(self):
        body = self.client.get(f"/api/public/tracking/{self.s.reference}/").json()
        self.assertEqual((body["origin"]["lat"], body["origin"]["lng"]), (51.52, -0.09))
        self.assertEqual((body["destination"]["lat"], body["destination"]["lng"]), (6.45, 3.44))
        delivered, hub = body["events"]
        self.assertEqual((delivered["location"]["lat"], delivered["location"]["lng"]), (6.45, 3.44))
        self.assertEqual((hub["location"]["lat"], hub["location"]["lng"]), (51.470022, -0.454295))
        raw = str(body)
        for exact in ["6.452045", "3.435078", "51.515512", "6.4523", "2 Sample Avenue"]:
            self.assertNotIn(exact, raw)



@override_settings(GEOCODING_ENABLED=True, GEOCODER_URL="https://geocoder.test/search")
class GeocodingTests(TestCase):
    def setUp(self):
        cache.clear()

    def _respond(self, mapping):
        """Patch urlopen: return a result when the request URL contains a key of `mapping`."""
        def fake_urlopen(request, timeout):
            for needle, result in mapping.items():
                if needle in request.full_url:
                    return mock.MagicMock(__enter__=lambda s: mock.Mock(read=lambda *a: result.encode()), __exit__=lambda *a: False)
            return mock.MagicMock(__enter__=lambda s: mock.Mock(read=lambda *a: b"[]"), __exit__=lambda *a: False)
        return mock.patch("logistics.geocoding.urllib.request.urlopen", side_effect=fake_urlopen)

    def test_street_address_preferred_then_city_fallback(self):
        with self._respond({"q=2+Sample": '[{"lat": "6.452045", "lon": "3.435078"}]', "city=Leeds": '[{"lat": "53.8", "lon": "-1.55"}]'}):
            self.assertEqual(geocode("2 Sample Avenue", "Lagos", "NG"), (D("6.452045"), D("3.435078")))
            self.assertEqual(geocode("Unknown Road", "Leeds", "GB"), (D("53.800000"), D("-1.550000")))

    def test_shipment_geocodes_and_regeocodes_when_address_changes(self):
        with self._respond({"q=Old": '[{"lat": "1", "lon": "1"}]', "q=New": '[{"lat": "2", "lon": "2"}]'}):
            s = Shipment.objects.create(service="express", origin_city="A", origin_country="GB", destination_city="B",
                                        destination_country="GB", recipient_address="Old Road")
            self.assertEqual(s.destination_lat, D("1"))
            s.recipient_address = "New Road"
            s.save()
            self.assertEqual(s.destination_lat, D("2"))

    def test_manual_coordinates_are_kept(self):
        with self._respond({"q=": '[{"lat": "9", "lon": "9"}]'}):
            s = Shipment.objects.create(service="express", origin_city="A", origin_country="GB", destination_city="B",
                                        destination_country="GB", recipient_address="Road", destination_lat=D("5"), destination_lng=D("5"))
            self.assertEqual(s.destination_lat, D("5"))

    def test_network_failure_is_tolerated(self):
        with mock.patch("logistics.geocoding.urllib.request.urlopen", side_effect=OSError("offline")):
            self.assertIsNone(geocode("1 Road", "Leeds", "GB"))
