# INNOVA Computers BD — Next.js + Laravel API Monorepo

Clean production-ready split extracted from the legacy Laravel monolith (`innova-old` + `innova-frontend`).

## Structure

- **`backend/`** — API-only **Laravel 13 (PHP 8.4)** backend:
  - Keeps: `routes/api.php`, `routes/api_v1.php`, `routes/iclock.php` (ZKTeco ADMS), `Api/` controllers, `IclockController`, `BkashController`, `Models/`, `Services/`, `Middleware/`, `Helpers/`, `Console/`, `database/`, `storage/` uploads, DomPDF font caches, and the 4 certificate/ID-card images in `public/backend/img/`.
  - Removed: legacy Blade views (`resources/views/*`), legacy `Admin/` & `Frontend/` & `Auth/` web controllers, `routes/admin.php`, `app/Repositories/`, `app/Contracts/`, `RepositoryServiceProvider`, legacy `public/frontend/` & `public/backend/vendor/` themes, dev logs, and old scripts.
- **`frontend/`** — **Next.js 16.5 (React 19, TypeScript)** public site, Student Portal, and Admin Panel (P13–P23 UI + P22 Glass Login + P17 route-matching skeletons + P19 SEO).

## Quick Start

For full production deployment on **Nginx + PHP 8.4-FPM + PM2 + SSL**, see [`deploy/DEPLOY-NGINX.md`](deploy/DEPLOY-NGINX.md):
- `deploy/nginx/innovacomputersbd.com.conf` — single-domain Nginx config (recommended)
- `deploy/nginx/api-subdomain.example.conf` — optional split-domain (`api.*`) config
- `deploy/ecosystem.config.cjs` — PM2 process config for Next.js (`127.0.0.1:3000`)
- `deploy/cron.example` — Laravel scheduler cron (`loans:generate-installments`)

### Backend (`backend/`)
```bash
cd backend
composer install --no-dev --optimize-autoloader
# Configure .env (APP_URL, DB_*, CORS, SANCTUM, etc.)
php artisan storage:link
php artisan migrate --force
php artisan optimize
```

### Frontend (`frontend/`)
```bash
cd frontend
npm ci
# Configure .env.local / production env (NEXT_PUBLIC_API_BASE_URL, NEXT_PUBLIC_SITE_URL)
npm run build
npm run start
```
