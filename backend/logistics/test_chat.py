from urllib.parse import parse_qs, urlparse

from django.core import mail
from django.test import override_settings
from rest_framework.test import APIClient

from .models import ChatMessage, Conversation, Shipment
from .test_staff import SHIPMENT, StaffTestCase

PUBLIC = "/api/public/chat"

START = {"name": "Chad Jordan", "email": "chad@example.com", "message": "Where is my parcel?", "page": "/track"}


class ChatTests(StaffTestCase):
    def setUp(self):
        super().setUp()
        self.visitor = APIClient()

    def start(self, **extra):
        res = self.visitor.post(f"{PUBLIC}/", {**START, **extra}, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        return res.json()

    def thread(self, data, token=None, **params):
        return self.visitor.get(f"{PUBLIC}/{data['id']}/", params, HTTP_X_CHAT_TOKEN=token or data["token"])

    def test_start_and_poll(self):
        data = self.start(tracking_reference="aev ycg6 qgjz g53d")
        self.assertEqual(data["reference"][:4], "CHT-")
        self.assertEqual([m["body"] for m in data["messages"]], ["Where is my parcel?"])
        conv = Conversation.objects.get()
        self.assertNotEqual(conv.token_hash, data["token"])  # only the hash is stored
        self.assertEqual(conv.staff_unread, 1)
        self.assertEqual(conv.tracking_reference, "AEV-YCG6-QGJZ-G53D")
        self.assertEqual(self.thread(data).status_code, 200)

    def test_wrong_token_or_id_is_404(self):
        data = self.start()
        self.assertEqual(self.thread(data, token="nope").status_code, 404)
        self.assertEqual(self.visitor.get(f"{PUBLIC}/{data['id']}/").status_code, 404)
        res = self.visitor.post(f"{PUBLIC}/{data['id']}/messages/", {"body": "hi"}, format="json", HTTP_X_CHAT_TOKEN="x")
        self.assertEqual(res.status_code, 404)

    def test_bad_tracking_reference_and_honeypot(self):
        res = self.visitor.post(f"{PUBLIC}/", {**START, "tracking_reference": "hello"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("tracking_reference", res.json())
        res = self.visitor.post(f"{PUBLIC}/", {**START, "website": "spam.example"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertFalse(Conversation.objects.exists())

    def test_staff_reply_flow(self):
        data = self.start()
        self.assertFalse(self.visitor.get(f"{PUBLIC}/status/").json()["online"])
        self.assertEqual(self.client.get("/api/staff/chats/").status_code, 403)
        self.login()

        summary = self.client.get("/api/staff/chats/summary/").json()
        self.assertEqual(summary["unread"], 1)
        self.assertTrue(self.visitor.get(f"{PUBLIC}/status/").json()["online"])

        listing = self.client.get("/api/staff/chats/").json()
        self.assertEqual(listing["results"][0]["preview"], "Where is my parcel?")

        detail = self.client.get(f"/api/staff/chats/{data['id']}/").json()
        self.assertTrue(detail["visitor_online"])
        self.assertEqual(Conversation.objects.get().staff_unread, 0)

        res = self.post(f"/chats/{data['id']}/messages/", {"body": "It's in Lagos today."})
        self.assertEqual(res.status_code, 201)
        self.assertFalse(res.json()["emailed"])
        self.assertEqual(len(mail.outbox), 0)

        # The widget's closed-bubble check sees the reply without marking it read.
        last_id = data["messages"][-1]["id"]
        peek = self.thread(data, after=last_id, peek=1).json()
        self.assertEqual(peek["unread"], 1)
        self.assertEqual([m["body"] for m in peek["messages"]], ["It's in Lagos today."])
        self.assertEqual(peek["messages"][0]["author"], "staff")
        self.assertNotIn("ops", str(peek))  # no staff username leaks
        self.assertEqual(self.thread(data).json()["unread"], 0)

        res = self.visitor.post(
            f"{PUBLIC}/{data['id']}/messages/", {"body": "Thanks!"}, format="json", HTTP_X_CHAT_TOKEN=data["token"]
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Conversation.objects.get().staff_unread, 1)

    def test_close_and_reopen_by_visitor(self):
        data = self.start()
        self.login()
        res = self.patch(f"/chats/{data['id']}/", {"status": "closed", "name": "Changed"})
        self.assertEqual(res.json()["status"], "closed")
        self.assertEqual(res.json()["name"], "Chad Jordan")  # read-only
        self.assertEqual(self.client.get("/api/staff/chats/").json()["results"], [])
        self.assertEqual(len(self.client.get("/api/staff/chats/?status=closed").json()["results"]), 1)
        self.visitor.post(f"{PUBLIC}/{data['id']}/messages/", {"body": "One more thing"}, format="json", HTTP_X_CHAT_TOKEN=data["token"])
        self.assertEqual(Conversation.objects.get().status, "open")

    def test_shipment_link(self):
        self.login()
        shipment_id = self.post("/shipments/", SHIPMENT).json()["id"]
        reference = Shipment.objects.get().reference
        data = self.start(tracking_reference=reference)
        self.assertEqual(self.client.get(f"/api/staff/chats/{data['id']}/").json()["shipment_id"], shipment_id)

    @override_settings(PUBLIC_SITE_URL="https://aevanta.example")
    def test_reply_by_email_and_resume_link(self):
        data = self.start()
        self.login()
        mail.outbox.clear()
        res = self.post(f"/chats/{data['id']}/messages/", {"body": "We've rebooked delivery for Friday.", "send_email": True})
        self.assertTrue(res.json()["emailed"])
        self.assertTrue(ChatMessage.objects.get(author="staff").emailed)
        [email] = mail.outbox
        self.assertEqual(email.to, ["chad@example.com"])
        self.assertIn("rebooked delivery", email.body)
        self.assertIn("Where is my parcel?", email.body)  # quotes what they wrote
        html = email.alternatives[0].content
        self.assertIn("Continue the conversation", html)

        link = next(word for word in email.body.split() if word.startswith("https://aevanta.example/?chat="))
        key = parse_qs(urlparse(link).query)["chat"][0]
        resumed = self.visitor.post(f"{PUBLIC}/resume/", {"key": key}, format="json")
        self.assertEqual(resumed.status_code, 200)
        new = resumed.json()
        self.assertEqual(new["id"], data["id"])
        self.assertEqual(len(new["messages"]), 2)
        self.assertEqual(self.thread(new).status_code, 200)
        self.assertEqual(self.thread(data).status_code, 404)  # old token retired

        self.assertEqual(self.visitor.post(f"{PUBLIC}/resume/", {"key": key + "x"}, format="json").status_code, 404)
