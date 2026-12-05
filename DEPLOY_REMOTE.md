# Hiking Camel — Remote Deployment Guide (Railway)

This guide covers deploying the Hiking Camel app to **Railway** with a persistent volume for SQLite database, file storage, and backups.

---

## 1. Prerequisites

- GitHub account (repo must be private)
- Railway account (free tier works)
- Gmail App Password for SMTP (optional but recommended for order emails & daily backups)

---

## 2. Required Environment Variables on Railway

Set these in **Railway → Project → Variables** (all are required unless marked optional):

| Variable | Description | Example |
|----------|-------------|---------|
| `APP_URL` | Public URL of your deployed store (no trailing slash) | `https://hiking-camel.up.railway.app` |
| `DATABASE_PATH` | **Must point to the persistent volume** | `/data/hiking-camel.db` |
| `STORAGE_DIR` | **Must point to the persistent volume** | `/data/storage` |
| `BACKUP_DIR` | **Must point to the persistent volume** | `/data/backups` |
| `SESSION_SECRET` | 48+ char random string (auto-generated if missing) | `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `AUTH_SECRET` | 48+ char random string (used for JWT signing) | Same as above |
| `RECEIPT_LINK_SECRET` | 48+ char random string (auto-generated if missing) | `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `CRON_SECRET` | 48+ char random string for `/api/cron/backup` auth | `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `ADMIN_EMAIL` | Immutable owner email | `hikingcameleg@gmail.com` |
| `ADMIN_PASSWORD_HASH` | bcrypt hash of admin password (run `npm run admin:hash -- "your-password"`) | `$2b$12$...` |
| `GMAIL_USER` | Gmail address for SMTP | `hikingcameleg@gmail.com` |
| `GMAIL_APP_PASSWORD` | 16-char Gmail App Password (not your login password) | `abcd efgh ijkl mnop` |
| `STORE_EMAIL` | Where order notifications & backups go | `hikingcameleg@gmail.com` |
| `INSTAPAY_IPA` | Your InstaPay IPA address | `yourname@instapay` |
| `INSTAPAY_PHONE` | Your InstaPay phone number | `01273648772` |
| `NEXT_PUBLIC_GA_ID` | *(Optional)* Google Analytics 4 Measurement ID | `G-XXXXXXXXXX` |
| `NEXT_PUBLIC_META_PIXEL_ID` | *(Optional)* Meta Pixel ID | `1234567890123456` |
| `GOOGLE_CLIENT_ID` | *(Optional)* Google Sign-In client ID | `xxx.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | *(Optional)* Google Sign-In secret | `xxx` |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | *(Optional)* Google Sheets service account | `xxx@project.iam.gserviceaccount.com` |
| `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | *(Optional)* Private key (single line with `\n`) | `-----BEGIN PRIVATE KEY-----\nXXX\n-----END PRIVATE KEY-----\n` |
| `GOOGLE_SHEET_ID` | *(Optional)* Google Sheet ID for live sync | `xxx` |
| `AI_API_KEY` | *(Optional)* OpenAI-compatible API key | `sk-xxx` |
| `AI_BASE_URL` | *(Optional)* Custom AI endpoint | `https://api.openai.com/v1` |
| `AI_MODEL` | *(Optional)* Model name | `gpt-4o-mini` |

> **Important**: `DATABASE_PATH`, `STORAGE_DIR`, and `BACKUP_DIR` **must** point to `/data/...` because Railway mounts the persistent volume at `/data`.

---

## 3. Railway Setup Steps

### 3.1 Create a New Project
1. Go to [Railway Dashboard](https://railway.app/dashboard)
2. Click **New Project** → **Deploy from GitHub repo**
3. Select your private `hiking-camel` repo
4. Railway will detect `railway.json` and use it automatically

### 3.2 Add Persistent Volume
1. In your project, click **New** → **Volume**
2. Name: `hiking-camel-data`
3. Mount Path: `/data`
4. Size: Start with 1 GB (adjust as needed)

### 3.3 Set Environment Variables
Go to **Variables** tab and add all variables from the table above.

### 3.4 Deploy
- Railway will run `npm run build` then `npm run start`
- First deploy creates the SQLite database, seeds products, and provisions the admin account
- Health check at `/api/health` ensures zero-downtime deploys

---

## 4. Automated Daily Backups (Off-Site Email)

The app includes a secured cron endpoint that:
1. Creates a **verified SQLite snapshot** using `VACUUM INTO` (WAL-safe)
2. Runs `PRAGMA integrity_check` + row counts
3. Builds an Excel workbook (Inventory, Orders, Order Items, Users)
4. Emails **both** `.db` and `.xlsx` as attachments to `STORE_EMAIL`

### Trigger URL
```
POST https://your-app.up.railway.app/api/cron/backup
Authorization: Bearer <CRON_SECRET>
```

### Option A: Railway Cron (Recommended)
1. In Railway project → **Settings** → **Cron Jobs**
2. Add new cron:
   - **Schedule**: `0 2 * * *` (daily at 2 AM UTC — adjust timezone as needed)
   - **Command**: `curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://your-app.up.railway.app/api/cron/backup`
3. Save

### Option B: GitHub Actions
Create `.github/workflows/daily-backup.yml`:
```yaml
name: Daily Backup
on:
  schedule:
    - cron: '0 2 * * *'  # 2 AM UTC daily
  workflow_dispatch: {}

jobs:
  backup:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger backup
        run: |
          curl -X POST -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" \
            https://your-app.up.railway.app/api/cron/backup
```
Add `CRON_SECRET` to GitHub repo **Settings → Secrets → Actions**.

### Option C: External Cron (cron-job.org, EasyCron, etc.)
- URL: `POST https://your-app.up.railway.app/api/cron/backup`
- Headers: `Authorization: Bearer <CRON_SECRET>`
- Schedule: Daily at your preferred time

---

## 5. Health Check & Uptime Monitoring

- **Endpoint**: `GET https://your-app.up.railway.app/api/health`
- **Response**: `{ "ok": true, "db": "ok", "timestamp": "..." }`
- Railway uses this for zero-downtime deploys (configured in `railway.json`)
- Add to UptimeRobot, BetterStack, or any monitor for alerting

---

## 6. Admin Access After Deploy

1. Visit `https://your-app.up.railway.app/login`
2. Sign in with `ADMIN_EMAIL` and the password you hashed
3. Access `/admin` for:
   - **Team Management** (`/admin/team`) — create Manager/Orders Only accounts
   - **Backups** (`/admin/backups`) — create/download/restore verified snapshots
   - **Activity Log** (`/admin/activity`) — audit trail of all admin actions
   - **Store Controls** (Settings page) — maintenance mode, payment toggles
   - **Settings** — all store configuration

---

## 7. Volume Backup Strategy (Railway)

Railway volumes are **not automatically backed up**. Recommended:
- The app's **daily email backup** (`.db` + `.xlsx`) is your primary off-site backup
- For volume-level snapshots, use Railway's **Volume Snapshots** feature (manual or via API)
- Consider a weekly manual snapshot of the `/data` volume before major changes

---

## 8. Scaling Notes

- SQLite handles moderate traffic well (hundreds of concurrent users)
- For high traffic, consider:
  - Moving to PostgreSQL (Railway provides managed Postgres)
  - Adding Redis for session/cache (Railway provides managed Redis)
  - The app uses `node:sqlite` (built-in, no native deps) — works on any Node 22+ runtime

---

## 9. Troubleshooting

| Issue | Fix |
|-------|-----|
| Build fails | Check Node version (requires 22.5+), run `npm run build` locally first |
| Health check fails | Ensure `DATABASE_PATH=/data/hiking-camel.db` and volume is mounted |
| Emails not sending | Verify `GMAIL_APP_PASSWORD` is a 16-char App Password, not login password |
| Cron returns 401 | Check `CRON_SECRET` matches exactly in Railway Variables and cron job |
| Admin login fails | Verify `ADMIN_PASSWORD_HASH` is a valid bcrypt hash (`npm run admin:hash`) |

---

## 10. One-Line Commands

```bash
# Generate all required secrets locally
node -e "console.log('SESSION_SECRET:', require('crypto').randomBytes(48).toString('base64url'))"
node -e "console.log('AUTH_SECRET:', require('crypto').randomBytes(48).toString('base64url'))"
node -e "console.log('RECEIPT_LINK_SECRET:', require('crypto').randomBytes(48).toString('base64url'))"
node -e "console.log('CRON_SECRET:', require('crypto').randomBytes(48).toString('base64url'))"

# Hash admin password
npm run admin:hash -- "your-strong-password-here"

# Test cron endpoint locally (with .env CRON_SECRET set)
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/backup

# Test health endpoint
curl http://localhost:3000/api/health
```

---

## Summary Checklist

- [ ] Push repo to GitHub (private)
- [ ] Create Railway project from GitHub
- [ ] Add `/data` persistent volume
- [ ] Set all environment variables (table above)
- [ ] Deploy → verify `/api/health` returns `{ "ok": true, "db": "ok" }`
- [ ] Sign in at `/login` → access `/admin`
- [ ] Configure daily cron job (Railway Cron or GitHub Actions)
- [ ] Test backup: click **Create Verified Backup Now** in `/admin/backups`
- [ ] Verify email backup arrives at `STORE_EMAIL` with both `.db` and `.xlsx`