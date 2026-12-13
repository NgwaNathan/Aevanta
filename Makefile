# AEVANTA Logistics — common commands. Run `make` (or `make help`) to list them.

COMPOSE ?= docker compose
PYTHON  ?= python3
VENV    := backend/.venv
PY      := $(abspath $(VENV))/bin/python
BACKUPS := backups

.DEFAULT_GOAL := help
.PHONY: help env build up start down stop restart ps logs logs-api logs-web \
        migrate makemigrations superuser seed shell bash dbshell test \
        backup restore clean prune \
        install dev dev-api dev-web test-local lint typecheck check

help: ## Show this list
	@awk 'BEGIN {FS = ":.*## "} \
	  /^## / {printf "\n\033[1m%s\033[0m\n", substr($$0, 4)} \
	  /^[a-zA-Z_-]+:.*## / {printf "  \033[38;5;208m%-16s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo

## Docker — run the whole stack (website :3000, API :8000, PostgreSQL, Redis)

env: ## Create .env from .env.example with random secrets (never overwrites)
	@if [ -f .env ]; then \
	  echo ".env already exists — leaving it alone."; \
	else \
	  sed -e "s|^POSTGRES_PASSWORD=$$|POSTGRES_PASSWORD=$$(openssl rand -hex 24)|" \
	      -e "s|^DJANGO_SECRET_KEY=$$|DJANGO_SECRET_KEY=$$(openssl rand -hex 40)|" \
	      .env.example > .env; \
	  echo "Created .env with fresh secrets. Review it before deploying."; \
	fi

.env:
	@$(MAKE) --no-print-directory env

build: .env ## Build the images (needed after changing NEXT_PUBLIC_* settings)
	$(COMPOSE) build

up: .env ## Build if needed and start everything in the background
	$(COMPOSE) up -d --build
	@echo ""
	@echo "  Website   http://localhost:$${WEB_PORT:-3000}"
	@echo "  API       http://localhost:$${API_PORT:-8000}/api/public/"
	@echo "  Admin     http://localhost:$${API_PORT:-8000}/admin/   (create a login: make superuser)"
	@echo ""

start: .env ## Start existing containers without rebuilding
	$(COMPOSE) up -d

down: ## Stop and remove the containers (the database is kept)
	$(COMPOSE) down

stop: ## Stop the containers without removing them
	$(COMPOSE) stop

restart: ## Restart all containers
	$(COMPOSE) restart

ps: ## Show container status and health
	$(COMPOSE) ps

logs: ## Follow logs from every container
	$(COMPOSE) logs -f --tail=100

logs-api: ## Follow API logs (emails are printed here until EMAIL_HOST is set)
	$(COMPOSE) logs -f --tail=100 api

logs-web: ## Follow website logs
	$(COMPOSE) logs -f --tail=100 web

## Docker — database and Django

migrate: ## Apply database migrations (also runs automatically on start)
	$(COMPOSE) exec api python manage.py migrate

makemigrations: ## Create migrations after changing models
	$(COMPOSE) exec api python manage.py makemigrations

superuser: ## Create a staff login for /dashboard and /admin
	$(COMPOSE) exec api python manage.py createsuperuser

seed: ## Add a demo shipment (only when DJANGO_DEBUG=true)
	$(COMPOSE) exec api python manage.py seed_dev_data

shell: ## Django shell inside the API container
	$(COMPOSE) exec api python manage.py shell

bash: ## Shell inside the API container
	$(COMPOSE) exec api sh

dbshell: ## psql inside the database container
	$(COMPOSE) exec db sh -c 'psql -U "$$POSTGRES_USER" "$$POSTGRES_DB"'

test: .env ## Run the backend tests in Docker (against PostgreSQL)
	$(COMPOSE) run --rm -e RUN_MIGRATIONS=0 api python manage.py test logistics

backup: ## Dump the database to backups/aevanta-<date>.sql
	@mkdir -p $(BACKUPS)
	$(COMPOSE) exec -T db sh -c 'pg_dump -U "$$POSTGRES_USER" --clean --if-exists "$$POSTGRES_DB"' \
	  > $(BACKUPS)/aevanta-$$(date +%Y%m%d-%H%M%S).sql
	@ls -t $(BACKUPS)/*.sql | head -1 | xargs -I{} echo "Saved {}"

restore: ## Restore a dump: make restore FILE=backups/aevanta-….sql (replaces current data)
	@test -n "$(FILE)" || (echo "Usage: make restore FILE=backups/aevanta-YYYYMMDD-HHMMSS.sql" && exit 1)
	@read -p "Replace the current database with $(FILE)? [y/N] " ok && [ "$$ok" = "y" ]
	$(COMPOSE) exec -T db sh -c 'psql -q -U "$$POSTGRES_USER" "$$POSTGRES_DB"' < $(FILE)

clean: ## Remove containers AND the database volume (asks first)
	@read -p "This deletes all shipments, chats and users in Docker. Continue? [y/N] " ok && [ "$$ok" = "y" ]
	$(COMPOSE) down -v --remove-orphans

prune: ## Remove this project's images (frees disk space)
	$(COMPOSE) down --rmi local --remove-orphans

## Local development without Docker (SQLite, hot reload)

install: ## Create the Python venv and install backend + frontend dependencies
	test -d $(VENV) || $(PYTHON) -m venv $(VENV)
	$(PY) -m pip install -r backend/requirements.txt
	cd frontend && npm ci
	@test -f backend/.env || (cp backend/.env.example backend/.env && echo "Created backend/.env")
	@test -f frontend/.env.local || (cp frontend/.env.example frontend/.env.local && echo "Created frontend/.env.local")

dev: ## Run API (:8000) and website (:3000) with hot reload — Ctrl+C stops both
	@$(MAKE) --no-print-directory -j2 dev-api dev-web

dev-api: ## Run only the Django dev server
	cd backend && $(PY) manage.py migrate && $(PY) manage.py runserver

dev-web: ## Run only the Next.js dev server
	cd frontend && npm run dev

test-local: ## Run the backend tests locally
	cd backend && $(PY) manage.py test logistics

lint: ## Lint the frontend
	cd frontend && npm run lint

typecheck: ## Type-check the frontend
	cd frontend && npm run typecheck

check: lint typecheck test-local ## Lint, type-check and test everything locally
