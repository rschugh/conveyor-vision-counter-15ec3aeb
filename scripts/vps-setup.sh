#!/usr/bin/env bash
# One-shot setup for Conveyor Vision Counter on a fresh Ubuntu 22.04 / 24.04 VPS.
#
#   sudo bash scripts/vps-setup.sh <domain> <source> [email]
#
#   <domain>  e.g. conveyor.example.com — must already point at this server's IP
#   <source>  path to conveyor-vision-source.zip, or a git URL
#   [email]   used for the Let's Encrypt certificate; optional
#
# Safe to run twice: an existing install at /var/www/conveyor is kept and rebuilt.
# It never touches /workspace and needs no credentials for the app itself.
set -euo pipefail

APP_DIR=/var/www/conveyor
APP_NAME=conveyor
PORT=3000

say() { printf '\n== %s\n' "$1"; }
die() { printf '\nError: %s\n' "$1" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "run it with sudo: sudo bash $0 <domain> <source>"
[ $# -ge 2 ] || die "usage: sudo bash $0 <domain> <source-zip-or-git-url> [email]"

DOMAIN="$1"
SOURCE="$2"
EMAIL="${3:-}"

case "$DOMAIN" in
  *.*) ;;
  *) die "'$DOMAIN' does not look like a domain name" ;;
esac

export DEBIAN_FRONTEND=noninteractive

say "Installing system packages"
apt-get update -qq
apt-get install -y -qq nginx certbot python3-certbot-nginx unzip curl git ca-certificates >/dev/null

say "Checking Node.js"
need_node=1
if command -v node >/dev/null 2>&1; then
  ver="$(node -v | sed 's/^v//')"
  major="${ver%%.*}"
  rest="${ver#*.}"
  minor="${rest%%.*}"
  if [ "$major" -gt 20 ] || { [ "$major" -eq 20 ] && [ "$minor" -ge 9 ]; }; then
    need_node=0
    printf 'Node %s is new enough\n' "$ver"
  fi
fi
if [ "$need_node" -eq 1 ]; then
  # Ubuntu's own nodejs is 12.x (22.04) or 18.x (24.04) — below Next 16's
  # minimum of 20.9, so install Node 22 from NodeSource instead.
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
  printf 'Installed Node %s\n' "$(node -v)"
fi

say "Checking bun"
export PATH="/root/.bun/bin:$PATH"
if ! command -v bun >/dev/null 2>&1; then
  curl -fsSL https://bun.sh/install | bash >/dev/null
fi
export PATH="/root/.bun/bin:$PATH"
command -v bun >/dev/null 2>&1 || die "bun did not install into /root/.bun/bin"
printf 'bun %s\n' "$(bun --version)"

say "Putting the code in $APP_DIR"
if [ -f "$APP_DIR/package.json" ]; then
  printf 'Existing install found — keeping it and rebuilding\n'
else
  mkdir -p "$APP_DIR"
  case "$SOURCE" in
    *.zip)
      [ -f "$SOURCE" ] || die "zip not found: $SOURCE"
      tmp="$(mktemp -d)"
      unzip -q "$SOURCE" -d "$tmp"
      inner="$(find "$tmp" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
      [ -n "$inner" ] || die "the zip has no top-level folder"
      cp -a "$inner/." "$APP_DIR/"
      rm -rf "$tmp"
      ;;
    *)
      git clone --depth 1 "$SOURCE" "$APP_DIR"
      ;;
  esac
fi

say "Configuring and building"
cd "$APP_DIR"
printf 'APP_BASE_URL=https://%s\n' "$DOMAIN" > .env
bun install
# Next 16 must be built with node, never bun.
node node_modules/.bin/next build

say "Starting the app under pm2"
command -v pm2 >/dev/null 2>&1 || npm install -g pm2 >/dev/null 2>&1
pm2 delete "$APP_NAME" >/dev/null 2>&1 || true
pm2 start "node node_modules/.bin/next start -p $PORT -H 127.0.0.1" --name "$APP_NAME" >/dev/null
pm2 save >/dev/null
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

say "Configuring nginx"
cat > /etc/nginx/sites-available/conveyor <<NGINX
server {
    listen 80;
    server_name $DOMAIN;

    location / {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGINX
ln -sf /etc/nginx/sites-available/conveyor /etc/nginx/sites-enabled/conveyor
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

say "Requesting the HTTPS certificate"
if [ -n "$EMAIL" ]; then
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --redirect -m "$EMAIL" \
    || printf '\ncertbot failed — is %s pointing at this server? Re-run it after fixing DNS.\n' "$DOMAIN"
else
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --redirect \
    --register-unsafely-without-email \
    || printf '\ncertbot failed — is %s pointing at this server? Re-run it after fixing DNS.\n' "$DOMAIN"
fi

say "Done"
printf 'Open https://%s and click "Start camera".\n' "$DOMAIN"
printf 'Logs: pm2 logs %s    Restart: pm2 restart %s\n' "$APP_NAME" "$APP_NAME"
printf 'HTTPS is required: browsers only allow the camera on a secure address.\n'
