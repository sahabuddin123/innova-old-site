# Production Deployment Guide (Nginx + PHP 8.4-FPM + Next.js / PM2)

This guide deploys **`innova-next-laravel`** (`backend/` Laravel 13 API + `frontend/` Next.js 16.5) behind **Nginx** using the recommended **single-domain** setup (`innovacomputersbd.com`).

> Alternative split-domain config (`api.innovacomputersbd.com`): see `deploy/nginx/api-subdomain.example.conf`.

## 1. Server Requirements

- Ubuntu 22.04 / 24.04 LTS (or aaPanel VPS)
- **Nginx**
- **PHP 8.4-FPM** with extensions: `mbstring`, `xml`, `bcmath`, `curl`, `zip`, `gd`, `intl`, `mysql`, `sqlite3`, `openssl`, `fileinfo`
- **Composer 2**
- **Node.js 20 LTS or 22 LTS** + **PM2** (`sudo npm install -g pm2`)
- **MySQL 8 / MariaDB 10.6+**
- **Certbot** (`sudo apt install certbot python3-certbot-nginx`) — or aaPanel SSL

## 2. Clone Repository

```bash
sudo mkdir -p /var/www
cd /var/www
git clone https://github.com/sahabuddin123/innova-old-site.git innova-next-laravel
cd innova-next-laravel
```

*(aaPanel users: use `/www/wwwroot/innova-next-laravel` and adjust paths in Nginx/PM2/cron configs.)*

## 3. Configure Backend (`backend/`)

```bash
cd /var/www/innova-next-laravel/backend

# Copy and fill production environment (DB password, mail, secrets)
cp .env.example .env
nano .env

# Install production PHP dependencies
composer install --no-dev --optimize-autoloader

# Generate key (only on fresh install; keep existing APP_KEY when migrating DB)
php8.4 artisan key:generate

# Import your database backup separately (never commit *.sql to git)
# Then copy uploaded files into:
#   backend/storage/app/public/   (public uploads: logos, blogs, courses, banners)
#   backend/storage/app/private/  (private student photos if stored privately)

# Storage symlink & migrations
php8.4 artisan storage:link
php8.4 artisan migrate --force

# Cache config & routes for production
php8.4 artisan config:cache
php8.4 artisan route:cache

# Permissions
sudo chown -R www-data:www-data storage bootstrap/cache
sudo chmod -R ug+rwX storage bootstrap/cache
```

### Important Security Note on Student Photos
**Nginx ignores `.htaccess` files.** The included Nginx config explicitly blocks direct public access to `/storage/students/` (`403`) and denies script execution (`.php`, `.phar`, etc.) inside `/storage/` and `/backend/img/`. Student photos are served exclusively through signed URLs (`/api/v1/media/student-photo/{student}`).

## 4. Configure & Build Frontend (`frontend/`)

```bash
cd /var/www/innova-next-laravel/frontend

cp .env.example .env.production
nano .env.production
# Confirm:
#   NEXT_PUBLIC_SITE_URL=https://innovacomputersbd.com
#   NEXT_PUBLIC_API_BASE_URL=https://innovacomputersbd.com/api/v1
#   NEXT_PUBLIC_BACKEND_URL=https://innovacomputersbd.com
#   NEXT_PUBLIC_ASSET_URL=https://innovacomputersbd.com

npm ci
npm run build
```

> Rebuild (`npm run build`) whenever any `NEXT_PUBLIC_*` variable changes.

## 5. Start Next.js with PM2

```bash
sudo mkdir -p /var/log/pm2
sudo chown -R $USER:$USER /var/log/pm2

pm2 start /var/www/innova-next-laravel/deploy/ecosystem.config.cjs
pm2 save
pm2 startup
# Run the command printed by `pm2 startup`
```

Verify Next.js is bound only to loopback (never exposed publicly):
```bash
ss -tlnp | grep 3000
# Should show 127.0.0.1:3000
```

## 6. Configure Nginx & SSL

```bash
sudo mkdir -p /var/www/certbot
sudo cp /var/www/innova-next-laravel/deploy/nginx/innovacomputersbd.com.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/innovacomputersbd.com.conf /etc/nginx/sites-enabled/

# Test config and reload
sudo nginx -t && sudo systemctl reload nginx

# Issue SSL certificate (first time)
# If certs do not exist yet, temporarily comment ssl_ lines or run:
sudo certbot --nginx -d innovacomputersbd.com -d www.innovacomputersbd.com
```

### PHP Socket Paths
- **Ubuntu/Debian:** `unix:/run/php/php8.4-fpm.sock` (default in config)
- **aaPanel:** `unix:/tmp/php-cgi-84.sock`

### Nginx Version Check
If `nginx -t` complains about `http2 on;` (Nginx `< 1.25.1`), replace:
```nginx
listen 443 ssl;
listen [::]:443 ssl;
http2 on;
```
with:
```nginx
listen 443 ssl http2;
listen [::]:443 ssl http2;
```

### Optional: Cloudflare Orange-Cloud Proxy
`TrustProxies.php` intentionally trusts only `127.0.0.1` / `::1` so clients cannot spoof `X-Forwarded-For` to bypass login rate limits. If you enable Cloudflare proxy, create `/etc/nginx/snippets/cloudflare-real-ip.conf` with Cloudflare's official IP ranges plus:
```nginx
real_ip_header CF-Connecting-IP;
```
and uncomment `include /etc/nginx/snippets/cloudflare-real-ip.conf;` in the Nginx vhost.

## 7. Firewall (UFW)

```bash
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
# Do NOT expose 3000 or 3306 publicly
sudo ufw enable
```

## 8. Scheduler Cron (Loan EMI Auto-Generation)

Install the crontab from `deploy/cron.example`:
```bash
sudo crontab -u www-data -e
```
```cron
* * * * * cd /var/www/innova-next-laravel/backend && /usr/bin/php8.4 artisan schedule:run >> /dev/null 2>&1
```

## 9. Post-Deploy Smoke Checks

```bash
# 1. Next.js SSR homepage
curl -I https://innovacomputersbd.com/

# 2. Laravel API health
curl -s https://innovacomputersbd.com/api/v1/health

# 3. Student photo direct URL MUST be 403
curl -o /dev/null -s -w "%{http_code}\n" https://innovacomputersbd.com/storage/students/test.jpg
# Expected: 403

# 4. Dotfile protection MUST be 404
curl -o /dev/null -s -w "%{http_code}\n" https://innovacomputersbd.com/.env
# Expected: 404

# 5. PHP execution inside storage MUST be 403
curl -o /dev/null -s -w "%{http_code}\n" https://innovacomputersbd.com/storage/test.php
# Expected: 403

# 6. ZKTeco ADMS endpoint reachable
curl -s "https://innovacomputersbd.com/iclock/cdata?SN=TEST"

# 7. SEO sitemap & robots
curl -I https://innovacomputersbd.com/sitemap.xml
curl -s https://innovacomputersbd.com/robots.txt
```

## 10. Updating Later (Zero-Friction Redeploy)

```bash
cd /var/www/innova-next-laravel
git pull origin main

# Backend
cd backend
composer install --no-dev --optimize-autoloader
php8.4 artisan migrate --force
php8.4 artisan config:cache
php8.4 artisan route:cache

# Frontend
cd ../frontend
npm ci
npm run build
pm2 restart innova-frontend
```
