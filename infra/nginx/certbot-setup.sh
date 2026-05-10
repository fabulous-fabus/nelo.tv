#!/usr/bin/env bash
# =============================================================================
# Nelo.tv — SSL certificate issuance for all domains
# Run AFTER setup.sh and AFTER DNS records point to this server
# Run as root: bash certbot-setup.sh
# =============================================================================
set -euo pipefail

YELLOW='\033[1;33m'; GREEN='\033[0;32m'; RED='\033[0;31m'; NC='\033[0m'
info()    { echo -e "${YELLOW}[INFO]${NC}  $*"; }
success() { echo -e "${GREEN}[OK]${NC}    $*"; }
die()     { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

[[ $EUID -ne 0 ]] && die "Run as root"

# =============================================================================
# Config — edit if needed
# =============================================================================
EMAIL="contact@nelo.tv"
DOMAINS=(
    "nelo.tv"
    "www.nelo.tv"
    "api.nelo.tv"
    "app.nelo.tv"
    "admin.nelo.tv"
    "dl.nelo.tv"
)

# =============================================================================
# Pre-flight: verify DNS resolves to this server
# =============================================================================
MY_IP=$(curl -s https://api.ipify.org || curl -s https://ifconfig.me)
info "Server public IP: $MY_IP"
echo ""

info "Checking DNS resolution for all domains..."
ALL_OK=true
for domain in "${DOMAINS[@]}"; do
    RESOLVED=$(dig +short "$domain" A 2>/dev/null | head -1 || true)
    if [[ "$RESOLVED" == "$MY_IP" ]]; then
        success "  $domain → $RESOLVED ✓"
    else
        echo -e "${RED}  [WARN]${NC} $domain → ${RESOLVED:-'(no A record)'} (expected $MY_IP)"
        ALL_OK=false
    fi
done
echo ""

if [[ "$ALL_OK" == false ]]; then
    read -r -p "DNS mismatches detected. Continue anyway? [y/N] " yn
    [[ "$yn" =~ ^[Yy]$ ]] || { info "Aborted."; exit 0; }
fi

# =============================================================================
# Temporary HTTP-only Nginx config for ACME challenge
# Nginx must serve /.well-known/acme-challenge/ on port 80 without SSL certs
# =============================================================================
info "Starting temporary HTTP Nginx (ACME challenge mode)..."

# Backup current configs
for conf in nelo-vitrine nelo-api nelo-app nelo-admin nelo-dl; do
    [[ -L "/etc/nginx/sites-enabled/$conf" ]] && \
        mv "/etc/nginx/sites-enabled/$conf" "/tmp/$conf.bak" || true
done

# Temporary minimal config for all domains
cat > /etc/nginx/sites-enabled/acme-temp <<EOF
server {
    listen 80;
    server_name $(IFS=' '; echo "${DOMAINS[*]}");
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    location / { return 200 "ACME"; }
}
EOF

nginx -t && systemctl reload nginx
success "Temporary ACME server running"

# =============================================================================
# Issue certificates
# =============================================================================
issue_cert() {
    local domain="$1"
    shift
    local extra_domains=("$@")

    local domain_args=("-d" "$domain")
    for d in "${extra_domains[@]}"; do
        domain_args+=("-d" "$d")
    done

    info "Issuing cert for $domain..."
    certbot certonly \
        --webroot \
        --webroot-path /var/www/certbot \
        --email "$EMAIL" \
        --agree-tos \
        --no-eff-email \
        --non-interactive \
        "${domain_args[@]}"
    success "Certificate issued for $domain"
}

# nelo.tv + www
issue_cert "nelo.tv" "www.nelo.tv"

# api, app, admin, dl — individual certs
for sub in api app admin dl; do
    issue_cert "${sub}.nelo.tv"
done

# =============================================================================
# Restore real Nginx configs
# =============================================================================
info "Restoring Nginx vhost configs..."
rm -f /etc/nginx/sites-enabled/acme-temp

for conf in nelo-vitrine nelo-api nelo-app nelo-admin nelo-dl; do
    [[ -f "/tmp/$conf.bak" ]] && \
        mv "/tmp/$conf.bak" "/etc/nginx/sites-enabled/$conf"
    [[ ! -L "/etc/nginx/sites-enabled/$conf" ]] && \
        ln -sf "/etc/nginx/sites-available/$conf" "/etc/nginx/sites-enabled/$conf"
done

nginx -t && systemctl reload nginx
success "Nginx reloaded with SSL configs"

# =============================================================================
# Verify certificates
# =============================================================================
echo ""
info "Certificate status:"
for domain in nelo.tv api.nelo.tv app.nelo.tv admin.nelo.tv dl.nelo.tv; do
    EXPIRY=$(certbot certificates 2>/dev/null | grep -A3 "Domains: $domain" | grep "Expiry Date" | awk '{print $3, $4}' || echo "unknown")
    echo "  $domain — expires $EXPIRY"
done

echo ""
echo "====================================================================="
success "SSL setup complete!"
echo ""
echo "  Test HTTPS: curl -I https://nelo.tv"
echo "  Check grade: https://www.ssllabs.com/ssltest/analyze.html?d=nelo.tv"
echo "  Auto-renew cron: crontab -l | grep certbot"
echo "====================================================================="
