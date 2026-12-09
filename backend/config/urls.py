from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "AEVANTA Operations"
admin.site.site_title = "AEVANTA Operations"
admin.site.index_title = "Shipments, enquiries and coverage"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/public/", include("logistics.urls")),
]
