# Hiking Camel — Deploy via Cloudflare Tunnel

**Zero code changes.** Your Next.js app runs on a VPS; Cloudflare handles DNS, SSL, WAF, DDoS, CDN, and Zero Trust.

---

## Architecture

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Visitor   │────▶│  Cloudflare Edge │────▶│  Your VPS       │
│             │     │  (WAF, DDoS,     │     │  ┌────────────┐ │
│  https://   │     │   CDN, Cache)    │     │  │ Docker     │ │
│  your.domain│     │                  │     │  │ hiking-    │ │
└─────────────┘     └──────────────────┘     │  │ camel:3000 │ │
                                             │  └────────────┘ │
                                             │  SQLite + Files │
                                             └─────────────────┘
```

---

## Prerequisites

| Item | Recommendation |
|------|----------------|
| **VPS** | Hetzner CX22 (€4.51/mo), DigitalOcean Basic ($6/mo), Linode Nanode ($5/mo) |
| **OS** | Ubuntu 22.04/24.04 LTS or Debian 12 |
| **Domain** | Managed by Cloudflare (nameservers pointing to Cloudflare) |
| **Local machine** | Git, SSH access to VPS |

---

## 1. Provision VPS

```bash
# On your local machine — SSH to VPS
ssh root@YOUR_VPS_IP

# On VPS — install Docker
curl -fsSL https://get.docker.com | sh
usermod -aG docker $USER
newgrp docker

# Install Docker Compose (v2 plugin)
apt update && apt install -y docker-compose-plugin

# Install git, jq, curl
apt install -y git jq curl wget
```

---

## 2. Clone & Configure

```bash
# On VPS
cd /opt
git clone https://github.com/kirollostharwat-glitch/hiking-camel.git
cd hiking-camel

# Copy production env template and EDIT IT
cp .env.production.example .env
# REQUIRED: Edit .env with your values (see below)
nano .env
```

### Required `.env` values (generate each):

```bash
# Generate secrets
openssl rand -base64 48  # For AUTH_SECRET
openssl rand -base64 48  # For SESSION_SECRET

# Generate admin password hash
cd /opt/hiking-camel
npm run admin:hash -- "YourStrongPassword123"
# Copy output to ADMIN_PASSWORD_HASH
```

---

## 3. Deploy App

```bash
# On VPS — from /opt/hiking-camel
./scripts/deploy-cloudflare-tunnel.sh hikingcamel.yourdomain.com
```

**What the script does:**
1. Creates persistent data directories (`/opt/hiking-camel/data`, `storage`, `backups`)
2. Builds Docker image (`docker compose build`)
3. Starts app (`docker compose up -d`)
4. Waits for health check (`/api/health`)
5. Installs `cloudflared`
6. Authenticates with Cloudflare (opens browser)
7. Creates tunnel `hiking-camel`
8. Routes DNS: `hikingcamel.yourdomain.com` → tunnel
9. Installs `cloudflared` as systemd service

---

## 4. Verify

```bash
# Check app logs
docker compose logs -f

# Check tunnel logs
sudo journalctl -u cloudflared -f

# Test health endpoint
curl https://hikingcamel.yourdomain.com/api/health
# {"ok":true,"db":"ok","timestamp":"..."}

# Test full site
open https://hikingcamel.yourdomain.com
```

---

## 5. Cloudflare Dashboard Configuration

### SSL/TLS
- **SSL/TLS mode**: Full (strict) — Cloudflare validates origin cert (self-signed OK with `noTLSVerify`)
- **Always Use HTTPS**: On
- **Automatic HTTPS Rewrites**: On

### WAF (Security → WAF)
- **Managed Ruleset**: Enable "Cloudflare Managed Ruleset" (OWASP Core Rule Set)
- **Zone Lockdown**: Protect `/admin/*` with Access policy (see below)

### Zero Trust Access (Optional — for admin protection)
1. Zero Trust → Access → Applications → Add application
2. **Application type**: Self-hosted
3. **Domain**: `hikingcamel.yourdomain.com/admin*`
4. **Policy**: Require email OTP / GitHub / Google / PIN
5. Now `/admin` requires authentication before reaching your app

### Caching (Speed → Optimization)
- **Cache Level**: Standard
- **Browser Cache TTL**: 4 hours
- **Always Online**: On

### DNS
- Only `hikingcamel` CNAME → tunnel (proxied)
- No A/AAAA records pointing to VPS IP

---

## 6. Updates

```bash
# On VPS
cd /opt/hiking-camel
git pull
docker compose build --pull
docker compose up -d
```

---

## 7. Backups

Automatic daily backups run via `/api/cron/backup` (protected by `CRON_SECRET`).

```bash
# Manual backup
curl -X POST "https://hikingcamel.yourdomain.com/api/cron/backup?secret=$CRON_SECRET"

# Backups stored in /opt/hiking-camel/backups (mounted to container)
# Also emailed to SUPPORT_EMAIL
```

---

## 8. Monitoring & Logs

| Component | Command |
|-----------|---------|
| App logs | `docker compose logs -f --tail=100` |
| Tunnel logs | `sudo journalctl -u cloudflared -f` |
| Health check | `curl -s https://hikingcamel.yourdomain.com/api/health` |
| Disk usage | `df -h /opt/hiking-camel` |
| DB size | `ls -lh /opt/hiking-camel/data/hiking-camel.db` |

---

## 9. Troubleshooting

| Issue | Fix |
|-------|-----|
| `502 Bad Gateway` | App not running: `docker compose ps`, `docker compose logs` |
| `SSL certificate problem` | Cloudflare SSL mode = Full (strict); tunnel uses `noTLSVerify: true` |
| `Database locked` | Increase `SQLITE_BUSY_TIMEOUT` in `.env` (default 5000ms) |
| `Permission denied` on volumes | `sudo chown -R 1001:1001 /opt/hiking-camel/data` |
| Tunnel not connecting | `sudo systemctl status cloudflared`, check `config.yml` |
| DNS not resolving | Wait 1-2 min; verify in Cloudflare DNS tab |

---

## 10. Security Checklist

- [ ] `AUTH_SECRET` and `SESSION_SECRET` are 32+ char random
- [ ] `ADMIN_PASSWORD_HASH` is bcrypt cost 12
- [ ] `GMAIL_APP_PASSWORD` is app-specific, not account password
- [ ] `CRON_SECRET` is set and not guessable
- [ ] Cloudflare WAF Managed Ruleset enabled
- [ ] Zero Trust Access on `/admin/*` (recommended)
- [ ] DNS only has proxied CNAME, no direct A record
- [ ] VPS firewall: only ports 22 (SSH) + 443/80 (Cloudflare IPs) open
- [ ] Automatic security updates: `apt install unattended-upgrades`

---

## File Structure on VPS

```
/opt/hiking-camel/
├── .env                    # Production secrets (gitignored)
├── docker-compose.yml
├── Dockerfile
├── data/                   # SQLite DB (persisted)
│   └── hiking-camel.db
├── storage/                # Uploaded receipts/product images
│   ├── receipts/
│   └── products/
├── backups/                # Daily backup snapshots
│   ├── hiking-camel-backup-*.db
│   └── hiking-camel-backup-*.xlsx
└── .cloudflared/           # Tunnel config (in ~root/)
    ├── config.yml
    ├── cert.pem
    └── <TUNNEL_ID>.json
```

---

## Cost Estimate (Monthly)

| Component | Cost |
|-----------|------|
| VPS (Hetzner CX22) | €4.51 / $4.90 |
| Domain | ~$1 |
| Cloudflare (Free tier) | $0 |
| **Total** | **~$6/mo** |

---

## Why Not Cloudflare Pages/Workers?

| Feature | Pages/Workers | Tunnel + VPS |
|---------|---------------|--------------|
| SQLite | ❌ (D1 only, async API) | ✅ Native |
| File uploads | ❌ (R2 only) | ✅ Local FS |
| Node.js APIs | ⚠️ Limited compat | ✅ Full |
| Email (Nodemailer) | ❌ | ✅ |
| Cron jobs | ⚠️ Cron Triggers | ✅ Native |
| Migration effort | 2-3 days | **0 days** |

---

## Support

- **App logs**: `docker compose logs -f`
- **Tunnel logs**: `sudo journalctl -u cloudflared -f`
- **Cloudflare Analytics**: dash.cloudflare.com → your zone → Analytics
- **Issues**: Check `DEPLOY_REMOTE.md` for Railway alternative