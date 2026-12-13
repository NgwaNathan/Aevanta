from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from .models import ContactMessage, EmailSettings, RateRequest, Shipment, TrackingEvent

API = "/api/staff"

SHIPMENT = {
    "service": "international",
    "origin_city": "London",
    "origin_country": "gb",
    "destination_city": "Lagos",
    "destination_country": "NG",
    "sender_name": "Ada Sender",
    "sender_email": "ada@example.com",
    "recipient_name": "Bola Recipient",
    "recipient_email": "bola@example.com",
    "recipient_phone": "+234 800 000 0000",
    "contents": "Documents",
    "pieces": 2,
    "weight_kg": "3.50",
    "parcel_size": "small",
}


@override_settings(GEOCODING_ENABLED=False)
class StaffTestCase(TestCase):
    def setUp(self):
        cache.clear()
        User = get_user_model()
        self.staff = User.objects.create_user("ops", "ops@example.com", "correct-horse-battery", is_staff=True)
        self.customer = User.objects.create_user("someone", "s@example.com", "correct-horse-battery")
        self.client = APIClient(enforce_csrf_checks=True)

    def login(self, username="ops"):
        token = self.client.get(f"{API}/auth/csrf/").json()["csrfToken"]
        res = self.client.post(
            f"{API}/auth/login/", {"username": username, "password": "correct-horse-battery"}, format="json", HTTP_X_CSRFTOKEN=token
        )
        if res.status_code == 200:
            self.csrf = res.json()["csrfToken"]
        return res

    def post(self, path, data):
        return self.client.post(f"{API}{path}", data, format="json", HTTP_X_CSRFTOKEN=self.csrf)

    def patch(self, path, data):
        return self.client.patch(f"{API}{path}", data, format="json", HTTP_X_CSRFTOKEN=self.csrf)

    def delete(self, path):
        return self.client.delete(f"{API}{path}", HTTP_X_CSRFTOKEN=self.csrf)


class StaffAuthTests(StaffTestCase):
    def test_everything_requires_staff_session(self):
        for path in ["/auth/me/", "/stats/", "/shipments/", "/rate-requests/", "/contact-messages/"]:
            self.assertIn(self.client.get(f"{API}{path}").status_code, {401, 403}, path)

    def test_non_staff_cannot_log_in(self):
        res = self.login("someone")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.json()["detail"], "Invalid username or password.")

    def test_wrong_password_same_message(self):
        token = self.client.get(f"{API}/auth/csrf/").json()["csrfToken"]
        res = self.client.post(f"{API}/auth/login/", {"username": "ops", "password": "nope"}, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(res.json()["detail"], "Invalid username or password.")

    def test_login_requires_csrf(self):
        res = self.client.post(f"{API}/auth/login/", {"username": "ops", "password": "correct-horse-battery"}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_login_me_logout(self):
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(self.client.get(f"{API}/auth/me/").json()["user"]["username"], "ops")
        self.assertEqual(self.post("/auth/logout/", {}).status_code, 204)
        self.assertIn(self.client.get(f"{API}/auth/me/").status_code, {401, 403})

    def test_unsafe_requests_need_csrf_header(self):
        self.login()
        res = self.client.post(f"{API}/shipments/", SHIPMENT, format="json")
        self.assertEqual(res.status_code, 403)

    def test_responses_not_cached(self):
        self.login()
        self.assertEqual(self.client.get(f"{API}/shipments/")["Cache-Control"], "no-store")


class StaffShipmentTests(StaffTestCase):
    def setUp(self):
        super().setUp()
        self.login()

    def create(self, **overrides):
        res = self.post("/shipments/", {**SHIPMENT, **overrides})
        self.assertEqual(res.status_code, 201, res.content)
        return res.json()

    def test_create_assigns_reference_creator_and_status(self):
        data = self.create()
        self.assertRegex(data["reference"], r"^AEV-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$")
        self.assertEqual(data["origin_country"], "GB")
        self.assertEqual(data["status"], "created")
        self.assertEqual(data["created_by"], "ops")
        self.assertEqual(Shipment.objects.get().recipient_email, "bola@example.com")

    def test_create_validates(self):
        res = self.post("/shipments/", {**SHIPMENT, "destination_country": "XX", "recipient_name": "", "pieces": 0})
        self.assertEqual(res.status_code, 400)
        self.assertEqual(set(res.json()), {"destination_country", "recipient_name", "pieces"})

    def test_barcode_is_svg_of_reference(self):
        data = self.create()
        res = self.client.get(f"{API}/shipments/{data['id']}/barcode.svg")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Content-Type"], "image/svg+xml")
        self.assertIn(b"<svg", res.content)
        self.assertIn(data["reference"], res["Content-Disposition"])

    def test_events_drive_status_and_filters(self):
        a, b = self.create(), self.create(service="express")
        now = timezone.now()
        res = self.post(f"/shipments/{a['id']}/events/", {"status": "in_transit", "occurred_at": now.isoformat(), "location_city": "Paris", "location_country": "fr"})
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.json()["status"], "in_transit")
        self.post(f"/shipments/{b['id']}/events/", {"status": "delivered", "occurred_at": now.isoformat()})

        ids = lambda q: [r["id"] for r in self.client.get(f"{API}/shipments/{q}").json()["results"]]
        self.assertEqual(ids("?status=in_transit"), [a["id"]])
        self.assertEqual(ids("?status=active"), [a["id"]])
        self.assertEqual(ids("?service=express"), [b["id"]])
        self.assertEqual(ids(f"?q={a['reference'][4:8].lower()}"), [a["id"]])
        self.assertEqual(ids("?q=bola"), [b["id"], a["id"]])

        event_id = TrackingEvent.objects.get(shipment_id=a["id"]).id
        res = self.delete(f"/shipments/{a['id']}/events/{event_id}/")
        self.assertEqual(res.json()["status"], "created")

    def test_event_keeps_point_picked_on_map(self):
        data = self.create()
        now = timezone.now().isoformat()
        res = self.post(
            f"/shipments/{data['id']}/events/",
            {"status": "in_transit", "occurred_at": now, "location_city": "Paris", "location_country": "FR", "location_lat": 48.8566123456, "location_lng": 2.3522219},
        )
        self.assertEqual(res.status_code, 201, res.content)
        event = TrackingEvent.objects.get()
        self.assertEqual((event.location_lat, event.location_lng), (Decimal("48.856612"), Decimal("2.352222")))
        self.assertEqual(res.json()["events"][0]["location_lat"], 48.856612)
        self.assertIn("destination_lat", res.json())

        half = self.post(f"/shipments/{data['id']}/events/", {"status": "in_transit", "occurred_at": now, "location_lat": 10})
        self.assertEqual(half.status_code, 400)
        self.assertIn("location_lat", half.json())
        bad = self.post(f"/shipments/{data['id']}/events/", {"status": "in_transit", "occurred_at": now, "location_lat": 95, "location_lng": 0})
        self.assertEqual(bad.status_code, 400)

    def test_reverse_geocode(self):
        place = {"city": "Paris", "country": "FR", "address": ""}
        with mock.patch("logistics.staff_views.reverse_geocode", return_value=place) as rg:
            res = self.client.get(f"{API}/geocode/reverse/?lat=48.85&lng=2.35")
        self.assertEqual(res.json(), place)
        rg.assert_called_once_with(48.85, 2.35)
        self.assertEqual(self.client.get(f"{API}/geocode/reverse/?lat=abc&lng=2").status_code, 400)
        self.assertEqual(self.client.get(f"{API}/geocode/reverse/?lat=91&lng=2").status_code, 400)
        self.assertEqual(APIClient().get(f"{API}/geocode/reverse/?lat=1&lng=2").status_code, 403)

    @override_settings(PUBLIC_SITE_URL="https://aevanta.com")
    def test_create_emails_label_to_recipient_and_sender(self):
        data = self.create()
        self.assertEqual(data["emails_sent"], ["recipient", "sender"])
        self.assertEqual([m.to for m in mail.outbox], [["bola@example.com"], ["ada@example.com"]])

        msg = mail.outbox[0]
        self.assertIn(data["reference"], msg.subject)
        html = msg.alternatives[0].content
        link = f"https://aevanta.com/tracking?ref={data['reference']}"
        for text in (data["reference"], link, "BOLA RECIPIENT".title(), "Ship to", "Track your shipment"):
            self.assertIn(text, html)
        self.assertIn(link, msg.body)
        self.assertIn("Lagos, Nigeria", msg.body)
        # Logo and barcode are embedded and referenced by Content-ID.
        raw = msg.message()
        images = [p for p in raw.walk() if p.get_content_type() == "image/png"]
        self.assertEqual(len(images), 2)
        for part in images:
            self.assertIn(f"cid:{part['Content-ID'].strip('<>')}", html)
        self.assertNotIn("internal", html.lower())

    def test_no_email_without_addresses_or_when_disabled(self):
        data = self.create(recipient_email="", sender_email="")
        self.assertEqual(data["emails_sent"], [])
        EmailSettings.objects.update_or_create(pk=1, defaults={"shipment_emails_enabled": False, "from_email": "t@x.com", "support_email": "s@x.com"})
        self.assertEqual(self.create()["emails_sent"], [])
        self.assertEqual(len(mail.outbox), 0)

    def test_email_preview_and_resend(self):
        data = self.create(sender_email="")
        mail.outbox.clear()
        res = self.client.get(f"{API}/shipments/{data['id']}/email/?audience=recipient")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["to"], "bola@example.com")
        self.assertIn("data:image/png;base64,", body["html"])
        self.assertIn(data["reference"], body["subject"])
        self.assertEqual(len(mail.outbox), 0)  # preview never sends

        self.assertEqual(self.post(f"/shipments/{data['id']}/email/", {"audience": "sender"}).status_code, 400)
        res = self.post(f"/shipments/{data['id']}/email/", {"audience": "both"})
        self.assertEqual(res.json()["sent"], ["recipient"])
        self.assertEqual(len(mail.outbox), 1)

    def test_parse_address_endpoint_and_region_fields(self):
        res = self.post("/parse-address/", {"text": "Chad Jordan\n1012 12th street\nLafayette OR 97127"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["region"], "OR")
        self.assertEqual(self.post("/parse-address/", {"text": ""}).status_code, 400)

        data = self.create(destination_city="Lafayette", destination_region="OR", destination_postal_code="97127", destination_country="US")
        self.assertEqual((data["destination_region"], data["destination_postal_code"]), ("OR", "97127"))
        self.assertIn("Lafayette, OR 97127, United States", mail.outbox[0].alternatives[0].content)

    def test_update_and_delete(self):
        data = self.create()
        res = self.patch(f"/shipments/{data['id']}/", {"recipient_phone": "+44 20 7946 0000", "reference": "AEV-HACK-HACK-HACK"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["recipient_phone"], "+44 20 7946 0000")
        self.assertEqual(res.json()["reference"], data["reference"])  # read-only
        self.assertEqual(self.delete(f"/shipments/{data['id']}/").status_code, 204)
        self.assertFalse(Shipment.objects.exists())

    def test_public_tracking_still_hides_private_fields(self):
        data = self.create()
        body = APIClient().get(f"/api/public/tracking/{data['reference']}/").json()
        for private in ["sender_email", "recipient_email", "sender_name", "recipient_name", "contents", "internal_notes"]:
            self.assertNotIn(private, body)
        self.assertEqual(body["package"], {"pieces": 2, "weight_kg": 3.5, "packaging": "Small box"})
        text = str(body)
        for secret in ("Ada Sender", "Bola Recipient", "bola@example.com", "Documents", "+234"):
            self.assertNotIn(secret, text)


class StaffStatsAndEnquiryTests(StaffTestCase):
    def setUp(self):
        super().setUp()
        self.login()

    def test_stats_shape_and_counts(self):
        for _ in range(3):
            self.post("/shipments/", SHIPMENT)
        old = Shipment.objects.create(**{**{k: v for k, v in SHIPMENT.items() if k not in {"weight_kg"}}, "service": "freight"})
        Shipment.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(days=40))
        TrackingEvent.objects.create(shipment=old, status="delivered", occurred_at=timezone.now())
        RateRequest.objects.create(origin_country="GB", destination_country="NG", weight_kg=1, parcel_size="small", name="Al", email="a@example.com")

        data = self.client.get(f"{API}/stats/?days=30").json()
        self.assertEqual(data["kpis"]["total"], 4)
        self.assertEqual(data["kpis"]["delivered"], 1)
        self.assertEqual(data["kpis"]["active"], 3)
        self.assertEqual(data["kpis"]["created_in_range"], 3)
        self.assertEqual(data["kpis"]["open_rate_requests"], 1)
        self.assertEqual(len(data["series"]), 30)
        self.assertEqual(sum(d["created"] for d in data["series"]), 3)
        self.assertEqual(sum(d["delivered"] for d in data["series"]), 1)
        self.assertEqual(next(s for s in data["by_service"] if s["service"] == "international")["count"], 3)
        self.assertEqual(data["top_routes"][0], {"origin": "GB", "destination": "NG", "count": 3})

    def test_enquiry_workflow(self):
        rr = RateRequest.objects.create(origin_country="GB", destination_country="NG", weight_kg=1, parcel_size="small", name="Al", email="a@example.com")
        msg = ContactMessage.objects.create(name="Al", email="a@example.com", message="Hello there team")
        self.assertEqual(self.client.get(f"{API}/rate-requests/?state=new").json()["count"], 1)
        res = self.patch(f"/rate-requests/{rr.id}/", {"state": "quoted", "name": "Changed"})
        self.assertEqual(res.json()["state"], "quoted")
        self.assertEqual(res.json()["name"], "Al")  # only state is writable
        self.patch(f"/contact-messages/{msg.id}/", {"handled": True})
        self.assertEqual(self.client.get(f"{API}/contact-messages/?handled=false").json()["count"], 0)


@override_settings(
    DEFAULT_FROM_EMAIL="AEVANTA Logistics <tracking@aevantalogistics.com>",
    SUPPORT_EMAIL="support@aevantalogistics.com",
    NOTIFY_EMAIL="",
)
class StaffEmailSettingsTests(StaffTestCase):
    def setUp(self):
        super().setUp()
        self.admin = get_user_model().objects.create_superuser("boss", "boss@example.com", "correct-horse-battery")

    def test_defaults_come_from_env_and_any_staff_can_read(self):
        self.login()
        res = self.client.get(f"{API}/settings/email/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["from_name"], "AEVANTA Logistics")
        self.assertEqual(body["from_email"], "tracking@aevantalogistics.com")
        self.assertEqual(body["support_email"], "support@aevantalogistics.com")
        self.assertEqual(body["notify_email"], "")
        self.assertFalse(body["can_edit"])
        self.assertEqual(body["delivery"], "console")  # test mail backend counts as "not connected"
        self.assertEqual(APIClient().get(f"{API}/settings/email/").status_code, 403)

    def test_only_superusers_can_change(self):
        self.login()
        self.assertEqual(self.patch("/settings/email/", {"support_email": "x@example.com"}).status_code, 403)
        self.client = APIClient(enforce_csrf_checks=True)
        self.login("boss")
        res = self.patch("/settings/email/", {"support_email": " Help@AevantaLogistics.com ", "from_name": "AEVANTA\nBcc: x"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["support_email"], "help@aevantalogistics.com")
        self.assertEqual(res.json()["from_name"], "AEVANTA Bcc: x")  # no header injection
        self.assertEqual(res.json()["updated_by"], "boss")
        self.assertTrue(res.json()["can_edit"])
        self.assertEqual(self.patch("/settings/email/", {"from_email": "not-an-email"}).status_code, 400)
        self.assertEqual(self.patch("/settings/email/", {"from_name": "  "}).status_code, 400)

    def test_saved_settings_are_used_on_outgoing_email(self):
        self.login("boss")
        self.patch(
            "/settings/email/",
            {"from_name": "AEVANTA Tracking", "from_email": "noreply@aevantalogistics.com", "support_email": "help@aevantalogistics.com"},
        )
        self.post("/shipments/", SHIPMENT)
        msg = mail.outbox[0]
        self.assertEqual(msg.from_email, "AEVANTA Tracking <noreply@aevantalogistics.com>")
        self.assertEqual(msg.reply_to, ["help@aevantalogistics.com"])
        self.assertIn("help@aevantalogistics.com", msg.alternatives[0].content)

    def test_team_alerts_go_to_notify_email(self):
        from .notifications import notify_team

        rr = mock.Mock(reference="RQ-TEST")
        notify_team("rate request", rr)
        self.assertEqual(len(mail.outbox), 0)  # blank: no alert
        EmailSettings.load()
        EmailSettings.objects.filter(pk=1).update(notify_email="ops@aevantalogistics.com")
        notify_team("rate request", rr)
        self.assertEqual(mail.outbox[0].to, ["ops@aevantalogistics.com"])
        self.assertEqual(mail.outbox[0].from_email, "AEVANTA Logistics <tracking@aevantalogistics.com>")

    def test_send_test_email(self):
        self.login()
        res = self.post("/settings/email/test/", {"to": "me@example.com"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(mail.outbox[0].to, ["me@example.com"])
        self.assertIn("support@aevantalogistics.com", mail.outbox[0].body)
        self.assertEqual(self.post("/settings/email/test/", {"to": "nope"}).status_code, 400)
        with mock.patch("logistics.staff_views.send_test_email", side_effect=OSError("auth failed")):
            res = self.post("/settings/email/test/", {"to": "me@example.com"})
        self.assertEqual(res.status_code, 400)
        self.assertIn("auth failed", res.json()["non_field_errors"][0])
