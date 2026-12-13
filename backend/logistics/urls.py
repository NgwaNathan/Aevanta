from django.urls import path

from . import chat_views, views

app_name = "public"

urlpatterns = [
    path("tracking/<str:reference>/", views.TrackingView.as_view(), name="tracking"),
    path("rate-requests/", views.RateRequestCreateView.as_view(), name="rate-requests"),
    path("contact/", views.ContactCreateView.as_view(), name="contact"),
    path("coverage/", views.CoverageListView.as_view(), name="coverage"),
    path("chat/", chat_views.ChatStartView.as_view(), name="chat-start"),
    path("chat/status/", chat_views.ChatStatusView.as_view(), name="chat-status"),
    path("chat/resume/", chat_views.ChatResumeView.as_view(), name="chat-resume"),
    path("chat/<uuid:pk>/", chat_views.ChatThreadView.as_view(), name="chat-thread"),
    path("chat/<uuid:pk>/messages/", chat_views.ChatVisitorMessageView.as_view(), name="chat-messages"),
]
