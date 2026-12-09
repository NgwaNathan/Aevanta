from django.urls import path

from . import views

app_name = "public"

urlpatterns = [
    path("tracking/<str:reference>/", views.TrackingView.as_view(), name="tracking"),
    path("rate-requests/", views.RateRequestCreateView.as_view(), name="rate-requests"),
    path("contact/", views.ContactCreateView.as_view(), name="contact"),
    path("coverage/", views.CoverageListView.as_view(), name="coverage"),
]
