#!/usr/bin/env bash
# Hiking Camel — Cloudflare Tunnel Deployment Script
# Run on your VPS AFTER provisioning and cloning the repo.
# Usage: ./scripts/deploy-cloudflare-tunnel.sh yourdomain.com

set -euo pipefail

# ── Config ───────────────────────────────────────────────────────────────────
DOMAIN="${1:-}"
if [[ -z "$DOMAIN" ]]; then
  echo "Usage: $0 <your-domain.com>"
  echo "Example: $0 hikingcamel.example.com"
  exit 1
fi

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_USER="${APP_USER:-$(whoami)}"
DATA_DIR="/opt/hiking-camel/data"
STORAGE_DIR="/opt/hiking-camel/storage"
BACKUPS_DIR="/opt/hiking-camel/backups"

# ── Helpers ──────────────────────────────────────────────────────────────────
log()   { echo -e "\033[1;32m[$(date +'%H:%M:%S')]\033[0m $*"; }
warn()  { echo -e "\033[1;33m[WARN]\033[0m $*"; }
error() { echo -e "\033[1;31m[ERROR]\033[0m $*" >&2; }

# ── Pre-flight checks ────────────────────────────────────────────────────────
log "Checking prerequisites..."

command -v docker >/dev/null || { error "Docker not installed"; exit 1; }
command -v docker compose >/dev/null || { error "Docker Compose not installed"; exit 1; }
[[ -f "$REPO_DIR/.env" ]] || { error ".env not found in $REPO_DIR"; exit 1; }
[[ -f "$REPO_DIR/Dockerfile" ]] || { error "Dockerfile not found"; exit 1; }
[[ -f "$REPO_DIR/docker-compose.yml" ]] || { error "docker-compose.yml not found"; exit 1; }

# ── Create data directories ──────────────────────────────────────────────────
log "Creating persistent data directories..."
sudo mkdir -p "$DATA_DIR" "$STORAGE_DIR" "$BACKUPS_DIR"
sudo chown -R "$APP_USER:$APP_USER" /opt/hiking-camel

# ── Build and start app ──────────────────────────────────────────────────────
log "Building Docker image..."
cd "$REPO_DIR"
docker compose build --pull

log "Starting application..."
docker compose up -d

# Wait for health check
log "Waiting for app to be healthy..."
for i in {1..30}; do
  if curl -sf http://localhost:3000/api/health >/dev/null; then
    log "App is healthy!"
    break
  fi
  sleep 2
  [[ $i -eq 30 ]] && { error "App failed to start"; docker compose logs --tail=50; exit 1; }
done

# ── Cloudflare Tunnel setup ──────────────────────────────────────────────────
log "Setting up Cloudflare Tunnel..."

# Install cloudflared if not present
if ! command -v cloudflared >/dev/null; then
  log "Installing cloudflared..."
  wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
  sudo dpkg -i cloudflared-linux-amd64.deb
  rm cloudflared-linux-amd64.deb
fi

# Authenticate (interactive - opens browser)
if [[ ! -f "$HOME/.cloudflared/cert.pem" ]]; then
  log "Authenticating with Cloudflare (browser will open)..."
  cloudflared tunnel login
fi

# Create tunnel if not exists
TUNNEL_NAME="hiking-camel"
if ! cloudflared tunnel list --output json | jq -e ".[] | select(.name == \"$TUNNEL_NAME\")" >/dev/null; then
  log "Creating tunnel '$TUNNEL_NAME'..."
  cloudflared tunnel create "$TUNNEL_NAME"
fi

# Get tunnel ID
TUNNEL_ID=$(cloudflared tunnel list --output json | jq -r ".[] | select(.name == \"$TUNNEL_NAME\") | .id")
log "Tunnel ID: $TUNNEL_ID"

# Route DNS
log "Routing DNS: $DOMAIN -> tunnel"
cloudflared tunnel route dns "$TUNNEL_NAME" "$DOMAIN"

# Generate config.yml
log "Generating cloudflared config..."
mkdir -p "$HOME/.cloudflared"
cat > "$HOME/.cloudflared/config.yml" <<EOF
tunnel: $TUNNEL_ID
credentials-file: $HOME/.cloudflared/$TUNNEL_ID.json

ingress:
  - hostname: $DOMAIN
    service: http://localhost:3000
    originRequest:
      connectTimeout: 30s
      tcpKeepAlive: 30s
      noTLSVerify: true
      proxyHeaders:
        x-forwarded-for: true
        x-real-ip: true

  - service: http_status:404
EOF

# Install and start cloudflared as systemd service
log "Installing cloudflared systemd service..."
sudo cloudflared service install
sudo systemctl daemon-reload
sudo systemctl enable cloudflared
sudo systemctl restart cloudflared

# ── Final status ─────────────────────────────────────────────────────────────
log "Deployment complete!"
echo
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  Hiking Camel is now live at: https://$DOMAIN"
echo "║  Tunnel: $TUNNEL_NAME ($TUNNEL_ID)"
echo "║  App logs: docker compose logs -f"
echo "║  Tunnel logs: sudo journalctl -u cloudflared -f"
echo "╚══════════════════════════════════════════════════════════════╝"
echo
echo "Next steps:"
echo "  1. Verify the site loads at https://$DOMAIN"
echo "  2. Configure Cloudflare WAF/Access in dashboard if needed"
echo "  3. Set up monitoring (Cloudflare Analytics + your preferred APM)"
echo "  4. For updates: git pull && docker compose build && docker compose up -d"