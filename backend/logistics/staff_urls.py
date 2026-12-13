from django.urls import path

from . import staff_views as v

app_name = "staff"

urlpatterns = [
    path("auth/csrf/", v.CsrfView.as_view(), name="csrf"),
    path("auth/login/", v.LoginView.as_view(), name="login"),
    path("auth/logout/", v.LogoutView.as_view(), name="logout"),
    path("auth/me/", v.MeView.as_view(), name="me"),
    path("stats/", v.StatsView.as_view(), name="stats"),
    path("shipments/", v.ShipmentListCreateView.as_view(), name="shipments"),
    path("shipments/<uuid:pk>/", v.ShipmentDetailView.as_view(), name="shipment"),
    path("shipments/<uuid:pk>/events/", v.ShipmentEventCreateView.as_view(), name="shipment-events"),
    path("shipments/<uuid:pk>/events/<int:event_id>/", v.ShipmentEventDeleteView.as_view(), name="shipment-event"),
    path("shipments/<uuid:pk>/barcode.svg", v.ShipmentBarcodeView.as_view(), name="shipment-barcode"),
    path("shipments/<uuid:pk>/email/", v.ShipmentEmailView.as_view(), name="shipment-email"),
    path("parse-address/", v.AddressParseView.as_view(), name="parse-address"),
    path("geocode/reverse/", v.ReverseGeocodeView.as_view(), name="reverse-geocode"),
    path("settings/email/", v.EmailSettingsView.as_view(), name="email-settings"),
    path("settings/email/test/", v.TestEmailView.as_view(), name="email-test"),
    path("chats/", v.ChatListView.as_view(), name="chats"),
    path("chats/summary/", v.ChatSummaryView.as_view(), name="chat-summary"),
    path("chats/<uuid:pk>/", v.ChatDetailView.as_view(), name="chat"),
    path("chats/<uuid:pk>/messages/", v.ChatReplyView.as_view(), name="chat-reply"),
    path("rate-requests/", v.RateRequestListView.as_view(), name="rate-requests"),
    path("rate-requests/<int:pk>/", v.RateRequestUpdateView.as_view(), name="rate-request"),
    path("contact-messages/", v.ContactMessageListView.as_view(), name="contact-messages"),
    path("contact-messages/<int:pk>/", v.ContactMessageUpdateView.as_view(), name="contact-message"),
]
