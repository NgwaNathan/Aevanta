"""
AEVANTA backend settings. Everything environment-specific comes from env vars
(see .env.example). Defaults are safe for local development only.
"""

import os
from pathlib import Path

import dj_database_url
from corsheaders.defaults import default_headers
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_bool(name: str, default: bool = False) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str = "") -> list[str]:
    return [v.strip() for v in os.environ.get(name, default).split(",") if v.strip()]


DEBUG = env_bool("DJANGO_DEBUG", False)
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is off.")
    SECRET_KEY = "dev-only-insecure-key"  # noqa: S105 — local development only

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
    "logistics",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # Serves /static/ (Django admin CSS/JS) from the app container, no separate web server needed.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# SQLite for local development; set DATABASE_URL=postgres://… for PostgreSQL.
DATABASES = {
    "default": dj_database_url.config(
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
        conn_max_age=60,
    )
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {
        "BACKEND": (
            "django.contrib.staticfiles.storage.StaticFilesStorage"
            if DEBUG
            else "whitenoise.storage.CompressedManifestStaticFilesStorage"
        )
    },
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --- API ---------------------------------------------------------------------
# Throttle counters and chat presence live in the cache. LocMem is per-process,
# so set REDIS_URL whenever several workers run (Docker sets it for you).
REDIS_URL = os.environ.get("REDIS_URL", "")
CACHES = {
    "default": (
        {"BACKEND": "django.core.cache.backends.redis.RedisCache", "LOCATION": REDIS_URL}
        if REDIS_URL
        else {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}
    )
}

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    # Public endpoints are anonymous; no session auth means no CSRF requirement.
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "UNAUTHENTICATED_USER": None,
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.ScopedRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {
        "tracking": os.environ.get("THROTTLE_TRACKING", "30/min"),
        "rate_requests": os.environ.get("THROTTLE_RATE_REQUESTS", "10/hour"),
        "contact": os.environ.get("THROTTLE_CONTACT", "5/hour"),
        "coverage": os.environ.get("THROTTLE_COVERAGE", "60/min"),
        "staff_login": os.environ.get("THROTTLE_STAFF_LOGIN", "10/min"),
        "staff_geocode": os.environ.get("THROTTLE_STAFF_GEOCODE", "40/min"),
        "staff_email": os.environ.get("THROTTLE_STAFF_EMAIL", "20/hour"),
        # Website chat: starting chats, visitor messages, and the widget's polling.
        "chat_start": os.environ.get("THROTTLE_CHAT_START", "5/hour"),
        "chat_message": os.environ.get("THROTTLE_CHAT_MESSAGE", "30/hour"),
        "chat_poll": os.environ.get("THROTTLE_CHAT_POLL", "60/min"),
    },
    # Number of reverse proxies in front of Django, so client IPs are read correctly.
    "NUM_PROXIES": int(os.environ.get("NUM_PROXIES", "0")),  # 0 = trust REMOTE_ADDR only (X-Forwarded-For is spoofable)
}

# City-level geocoding for the tracking map (see logistics/geocoding.py).
GEOCODING_ENABLED = env_bool("GEOCODING_ENABLED", True)
GEOCODER_URL = os.environ.get("GEOCODER_URL", "https://nominatim.openstreetmap.org/search")
GEOCODER_USER_AGENT = os.environ.get("GEOCODER_USER_AGENT", "AEVANTA-Logistics-Backend/1.0")

# --- Email ---------------------------------------------------------------------------
# Shipment emails (tracking number + label) go to the sender and recipient when a
# shipment is created. Until EMAIL_HOST is set, emails are printed to the console
# instead of being sent, so nothing leaves the machine.
# The addresses below only seed the first EmailSettings row: after that, staff edit
# them in the dashboard (Settings). The email service (EMAIL_HOST…) stays here.
PUBLIC_SITE_URL = os.environ.get("PUBLIC_SITE_URL", "http://localhost:3000").rstrip("/")
EMAIL_HOST = os.environ.get("EMAIL_HOST", "")
EMAIL_BACKEND = os.environ.get(
    "EMAIL_BACKEND",
    "django.core.mail.backends.smtp.EmailBackend" if EMAIL_HOST else "django.core.mail.backends.console.EmailBackend",
)
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_TIMEOUT = 15
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "AEVANTA Logistics <tracking@aevantalogistics.com>")
SUPPORT_EMAIL = os.environ.get("SUPPORT_EMAIL", "support@aevantalogistics.com")
# Team alerts for new chats and enquiries (blank: none).
NOTIFY_EMAIL = os.environ.get("AEVANTA_NOTIFY_EMAIL", "")
SHIPMENT_EMAILS_ENABLED = env_bool("SHIPMENT_EMAILS_ENABLED", True)

CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", "http://localhost:3000")
CORS_ALLOW_METHODS = ["GET", "POST", "PATCH", "DELETE", "OPTIONS"]
# X-Chat-Token proves a visitor owns a website chat (see logistics/chat.py).
CORS_ALLOW_HEADERS = (*default_headers, "x-chat-token")
CORS_URLS_REGEX = r"^/api/(public|staff)/.*$"
# The staff dashboard (/dashboard on the website) authenticates with the Django
# session cookie, so cross-origin requests must carry credentials. The site and
# API must share a registrable domain (e.g. aevanta.com + api.aevanta.com) so the
# SameSite=Lax session cookie is sent.
CORS_ALLOW_CREDENTIALS = True
# Unsafe staff requests come from the website's origin; Django checks Origin against this.
CSRF_TRUSTED_ORIGINS = env_list("DJANGO_CSRF_TRUSTED_ORIGINS", ",".join(CORS_ALLOWED_ORIGINS))
SESSION_COOKIE_AGE = int(os.environ.get("DJANGO_SESSION_COOKIE_AGE", str(60 * 60 * 12)))  # 12 h staff sessions

# --- Security (production) ------------------------------------------------------
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", True)
    SECURE_REDIRECT_EXEMPT = [r"^healthz/$"]  # container health checks speak plain HTTP
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SESSION_COOKIE_HTTPONLY = True
    SECURE_HSTS_SECONDS = int(os.environ.get("DJANGO_HSTS_SECONDS", "31536000"))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_CONTENT_TYPE_NOSNIFF = True

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "loggers": {"logistics": {"handlers": ["console"], "level": "INFO"}},
}
