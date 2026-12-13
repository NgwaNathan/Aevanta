from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path

admin.site.site_header = "AEVANTA Operations"
admin.site.site_title = "AEVANTA Operations"
admin.site.index_title = "Shipments, enquiries and coverage"


def healthz(request):
    """Liveness check for Docker / load balancers."""
    return HttpResponse("ok", content_type="text/plain")


urlpatterns = [
    path("healthz/", healthz),
    path("admin/", admin.site.urls),
    path("api/public/", include("logistics.urls")),
    path("api/staff/", include("logistics.staff_urls")),
]
