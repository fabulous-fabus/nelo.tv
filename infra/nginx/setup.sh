#!/usr/bin/env bash
# =============================================================================
# Nelo.tv — VPS setup script for Ubuntu 24.04
# Run as root: bash setup.sh
# =============================================================================
set -euo pipefail

YELLOW='\033[1;33m'; GREEN='\033[0;32m'; RED='\033[0;31m'; NC='\033[0m'
info()    { echo -e "${YELLOW}[INFO]${NC}  $*"; }
success() { echo -e "${GREEN}[OK]${NC}    $*"; }
die()     { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

[[ $EUID -ne 0 ]] && die "Run as root"

# =============================================================================
# 1. System update
# =============================================================================
info "Updating system..."
apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get upgrade -y -qq
apt-get install -y -qq \
    curl wget gnupg2 ca-certificates lsb-release \
    software-properties-common apt-transport-https \
    ufw fail2ban htop vim git unzip \
    apache2-utils                   # htpasswd for admin basic auth

success "System updated"

# =============================================================================
# 2. Node.js 20 LTS
# =============================================================================
if ! command -v node &>/dev/null; then
    info "Installing Node.js 20..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y -qq nodejs
    success "Node.js $(node -v) installed"
else
    success "Node.js $(node -v) already present"
fi

# =============================================================================
# 3. Nginx + headers-more module
# =============================================================================
info "Installing Nginx..."
apt-get install -y -qq nginx libnginx-mod-http-headers-more-filter
systemctl enable nginx

success "Nginx $(nginx -v 2>&1 | cut -d/ -f2) installed"

# =============================================================================
# 4. Certbot
# =============================================================================
if ! command -v certbot &>/dev/null; then
    info "Installing Certbot..."
    apt-get install -y -qq certbot python3-certbot-nginx
    success "Certbot installed"
else
    success "Certbot already present"
fi

# =============================================================================
# 5. Diffie-Hellman params
# =============================================================================
if [[ ! -f /etc/nginx/dhparam.pem ]]; then
    info "Generating DH params (2048-bit)..."
    openssl dhparam -out /etc/nginx/dhparam.pem 2048
    success "DH params generated"
else
    success "DH params already exist"
fi

# =============================================================================
# 6. Web root directories
# =============================================================================
info "Creating web roots..."
declare -A WEB_ROOTS=(
    ["/var/www/nelo.tv"]="www-data"
    ["/var/www/nelo-app"]="www-data"
    ["/var/www/dl.nelo.tv"]="www-data"
    ["/var/www/certbot"]="www-data"
)
for dir in "${!WEB_ROOTS[@]}"; do
    mkdir -p "$dir"
    chown "${WEB_ROOTS[$dir]}:${WEB_ROOTS[$dir]}" "$dir"
done
success "Web roots created"

# =============================================================================
# 7. Copy Nginx configs
# =============================================================================
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

info "Deploying Nginx configs..."

cp "$SCRIPT_DIR/nginx.conf" /etc/nginx/nginx.conf

for conf in nelo-vitrine nelo-api nelo-app nelo-admin nelo-dl; do
    cp "$SCRIPT_DIR/sites-available/$conf" "/etc/nginx/sites-available/$conf"
done

mkdir -p /etc/nginx/snippets
cp "$SCRIPT_DIR/snippets/security-headers.conf" /etc/nginx/snippets/
cp "$SCRIPT_DIR/snippets/ssl-params.conf"       /etc/nginx/snippets/

# Disable default site
rm -f /etc/nginx/sites-enabled/default

# Enable all nelo sites
for conf in nelo-vitrine nelo-api nelo-app nelo-admin nelo-dl; do
    ln -sf "/etc/nginx/sites-available/$conf" "/etc/nginx/sites-enabled/$conf"
done

# Logrotate
cp "$SCRIPT_DIR/logrotate/nginx" /etc/logrotate.d/nginx

success "Nginx configs deployed"

# =============================================================================
# 8. HTTP Basic Auth for admin
# =============================================================================
if [[ ! -f /etc/nginx/.htpasswd-admin ]]; then
    info "Creating admin HTTP basic auth..."
    read -r -p "  Admin username: " ADMIN_USER
    htpasswd -c /etc/nginx/.htpasswd-admin "$ADMIN_USER"
    chmod 640 /etc/nginx/.htpasswd-admin
    chown root:www-data /etc/nginx/.htpasswd-admin
    success "htpasswd created for $ADMIN_USER"
else
    success "htpasswd-admin already exists"
fi

# =============================================================================
# 9. UFW firewall
# =============================================================================
info "Configuring UFW..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp    comment "SSH"
ufw allow 80/tcp    comment "HTTP"
ufw allow 443/tcp   comment "HTTPS"
ufw --force enable
success "UFW configured"

# =============================================================================
# 10. Fail2ban
# =============================================================================
info "Configuring fail2ban..."
cat > /etc/fail2ban/jail.local <<'EOF'
[DEFAULT]
bantime  = 3600
findtime = 600
maxretry = 5
backend  = systemd

[sshd]
enabled = true
port    = 22

[nginx-http-auth]
enabled  = true
filter   = nginx-http-auth
logpath  = /var/log/nginx/*error.log
maxretry = 3

[nginx-limit-req]
enabled  = true
filter   = nginx-limit-req
logpath  = /var/log/nginx/*error.log
maxretry = 10

[nginx-botsearch]
enabled  = true
filter   = nginx-botsearch
logpath  = /var/log/nginx/*access.log
maxretry = 2
EOF

systemctl enable fail2ban
systemctl restart fail2ban
success "fail2ban configured"

# =============================================================================
# 11. Certbot renew cron
# =============================================================================
info "Setting up certbot auto-renew cron..."
CRON_LINE="0 3 * * * certbot renew --quiet --nginx --post-hook 'systemctl reload nginx'"
(crontab -l 2>/dev/null | grep -v certbot; echo "$CRON_LINE") | crontab -
success "Certbot renew cron added (daily 03:00)"

# =============================================================================
# 12. Test Nginx config (skip cert check before SSL is set up)
# =============================================================================
info "Testing Nginx config (pre-SSL — some cert errors expected)..."
nginx -t 2>&1 || true

echo ""
echo "====================================================================="
success "Setup complete!"
echo ""
echo "  NEXT STEP: Run ./certbot-setup.sh to issue SSL certificates,"
echo "  then: systemctl restart nginx"
echo ""
echo "  Admin IP allowlist: edit /etc/nginx/sites-available/nelo-admin"
echo "  Replace '203.0.113.1' with your actual static IP."
echo "====================================================================="
