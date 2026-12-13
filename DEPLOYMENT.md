# Deploying AEVANTA Logistics

Every merge (or push) to `main` deploys itself:

```
push / merge to main
  └─ GitHub Actions (.github/workflows/ci-cd.yml)
       1. Backend tests (PostgreSQL) + frontend lint, build, type-check
       2. Build the API and website Docker images → ghcr.io, tagged with the commit
       3. SSH to the VPS → deploy/deploy.sh:
            back up the database → pull the new images → restart
            (migrations run as the API starts) → wait for /healthz/
            → if unhealthy, roll back to the previous release automatically
       4. Check https://YOUR-DOMAIN/ and /healthz/ respond
```

Pull requests to `main` run step 1 only, so you see ✅ or ❌ before merging.

On the server, everything lives in `/opt/aevanta`:

```
Internet ─► :80/:443 Caddy (automatic HTTPS)
               ├─ /api/*  /admin/*  /static/*  /healthz/  → api (Django) ─► db (PostgreSQL), redis
               └─ everything else                         → web (Next.js)
```

Only Caddy is reachable from the internet. The database and Redis have no public port, and the database lives in the Docker volume `aevanta-prod_pgdata`, which deploys never touch.

---

## One-time setup

### 1. Push the code to GitHub

Create a **private** repository on GitHub, then:

```bash
git remote add origin git@github.com:YOUR-USER/YOUR-REPO.git
git push -u origin main
```

The first push runs CI. The deploy part fails with "Set the SITE_URL repository variable" until you finish step 4. That's expected.

### 2. Prepare the VPS (Ubuntu 24.04, 2 vCPU / 2–4 GB RAM)

Run these as root on a fresh server:

```bash
# Docker
curl -fsSL https://get.docker.com | sh

# A deploy user that can run Docker (CI logs in as this user)
adduser --disabled-password --gecos "" deploy
usermod -aG docker deploy
mkdir -p /opt/aevanta && chown deploy:deploy /opt/aevanta

# Firewall: SSH, HTTP, HTTPS only
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp && ufw --force enable

# Automatic security updates
apt-get install -y unattended-upgrades && dpkg-reconfigure -f noninteractive unattended-upgrades
```

Make sure your own login uses an SSH key, then turn off password and root logins in `/etc/ssh/sshd_config` (`PasswordAuthentication no`, `PermitRootLogin no`) and run `systemctl restart ssh`.

### 3. Point your domain at the VPS

At your DNS provider, create `A` records for `yourdomain.com` and `www.yourdomain.com` pointing to the VPS IP address. Caddy fetches the HTTPS certificate on the first deploy, which only works once DNS points at the server.

### 4. Create the production settings on the VPS

```bash
sudo -iu deploy
cd /opt/aevanta
nano .env          # paste deploy/.env.production.example from the repo and fill it in
chmod 600 .env
```

Generate the two secrets with `openssl rand -hex 32` (once for `POSTGRES_PASSWORD`, once for `DJANGO_SECRET_KEY`). Fill in the email settings too. Without `EMAIL_HOST`, no shipment or chat emails are sent. Use a transactional email service such as Postmark, Resend or Amazon SES, and add the SPF/DKIM records it gives you to your DNS so mail doesn't land in spam.

This file never goes into git or GitHub.

### 4b. (Optional) Deploy from a clone on the server, without CI

To launch before GitHub Actions is set up, or to build on the server instead, clone the repo next to the settings and build there:

```bash
# as deploy, once: give the server read access to the repo
ssh-keygen -t ed25519 -N "" -C "aevanta-vps" -f ~/.ssh/id_ed25519
cat ~/.ssh/id_ed25519.pub   # add it in GitHub → repo → Settings → Deploy keys (read-only)
git clone git@github.com:YOUR-USER/YOUR-REPO.git /opt/aevanta/repo

# each deploy
cd /opt/aevanta/repo && git pull && ./deploy/server-build.sh
```

The script builds both images (the website build needs about 2 GB of RAM, so add swap on small servers), copies the deploy files into `/opt/aevanta` and runs `deploy.sh`, so backups, health checks and rollback work the same as CI deploys. Both methods can be used on the same server.

### 4c. Sharing the server with other sites

If another Caddy (or reverse proxy) already owns ports 80/443, don't start a second one:

1. Set `PROXY_NETWORK=<that proxy's Docker network>` in `/opt/aevanta/.env`. All scripts then add `docker-compose.external-proxy.yml`, which turns off our Caddy and joins `api`/`web` to that network as `aevanta-api` / `aevanta-web`.
2. Append `deploy/Caddyfile.shared-proxy` to the shared Caddyfile (with your domain filled in) **after** the first deploy, then reload that Caddy.

### 5. Give GitHub a key to the server

On **your computer**:

```bash
ssh-keygen -t ed25519 -N "" -C "github-deploy" -f aevanta_deploy
ssh-copy-id -i aevanta_deploy.pub deploy@YOUR-VPS-IP     # or append the .pub to ~deploy/.ssh/authorized_keys
ssh-keyscan -H YOUR-VPS-IP                                # output = VPS_KNOWN_HOSTS below
```

### 6. GitHub settings

In the repository, open **Settings → Secrets and variables → Actions**.

**Secrets:**

| Name | Value |
|---|---|
| `VPS_HOST` | the VPS IP address (or hostname) |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | the whole contents of the private key file `aevanta_deploy` |
| `VPS_KNOWN_HOSTS` | the output of `ssh-keyscan` above |
| `VPS_PORT` | *(optional)* only if SSH isn't on port 22 |

**Variables:**

| Name | Value |
|---|---|
| `SITE_URL` | `https://yourdomain.com` (no trailing slash; must match `DOMAIN` in `.env`) |
| `MAP_TILE_URL`, `MAP_TILE_ATTRIBUTION` | *(optional)* another map tile provider |

Delete the local `aevanta_deploy` key files once the secret is saved.

**Optional approval step:** `Settings → Environments → production → Required reviewers`. Each deploy then waits for you to click *Approve*.

### 7. First deploy

Go to **Actions → CI/CD → Run workflow** (or push to `main`). When it's green:

```bash
ssh deploy@YOUR-VPS-IP
/opt/aevanta/compose.sh exec api python manage.py createsuperuser    # your staff login
```

The site is live at `https://yourdomain.com`, and the dashboard and admin are at `/admin/`.

### 8. Nightly backups

Still on the VPS as `deploy`, run `crontab -e` and add:

```
30 2 * * * /opt/aevanta/backup.sh >> /opt/aevanta/backups/cron.log 2>&1
```

**Copy backups off the server.** A backup that lives only on the VPS disappears with it. Install rclone (`curl https://rclone.org/install.sh | sudo bash`), run `rclone config` to connect cheap storage such as Backblaze B2 or S3, and set `RCLONE_REMOTE=b2:aevanta-backups` in `.env`.

### 9. Monitoring

Point a free uptime monitor (UptimeRobot, Better Stack) at `https://yourdomain.com/healthz/` so you're told when the site goes down.

---

## Day to day

All of these run on the VPS in `/opt/aevanta` as `deploy`.

| Task | Command |
|---|---|
| Status | `./compose.sh ps` |
| Logs | `./compose.sh logs -f api` (or `web`, `caddy`, `db`) |
| Django shell | `./compose.sh exec api python manage.py shell` |
| Database shell | `./compose.sh exec db psql -U aevanta aevanta` |
| Backup now | `./backup.sh manual` |
| Release history | `cat releases.log` |

### Rolling back

- **Automatic:** if a new release doesn't become healthy, `deploy.sh` switches back to the previous one and the GitHub run turns red.
- **By hand:** to go back to an older working release, open that release's run under **Actions**, then choose **Re-run jobs → Deploy to VPS**. It redeploys that run's images. The alternative is to revert the bad commit and merge, which deploys the reverted code.

### Restoring the database

Each deploy takes a `pre-deploy` dump first, and cron takes a `nightly` one. To restore:

```bash
ls backups/
./compose.sh stop web api
gunzip -c backups/aevanta-YYYYMMDD-HHMMSS-pre-deploy.sql.gz | ./compose.sh exec -T db psql -q -U aevanta aevanta
./compose.sh up -d
```

You need this after a rollback only if the failed release ran a database migration. Do one test restore before launch, so you know the backups work.

### Changing settings

- **Server-side settings** (`.env`: email, secrets): edit `/opt/aevanta/.env`, then run `./compose.sh up -d`.
- **Website build settings** (`SITE_URL`, map tiles): change the GitHub variable, then re-run the workflow. These values are compiled into the website.
