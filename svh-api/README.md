# SVH API Hub

This is the central API hub for the Scriptcase Versioning Hub (SVH) ecosystem. It handles snapshot persistence, deduplication, history management, and administrative tasks.

## 🚀 Features

- **Snapshots API**: REST endpoints for receiving and retrieving code snapshots.
- **Deduplication**: SHA-256 based content hashing to avoid redundant storage.
- **Admin Panel**: Built with Filament 3 for managing projects, API keys, and auditing.
- **Queue Processing**: Background jobs for processing snapshots without blocking the API.
- **High Performance**: Powered by FrankenPHP and Laravel Octane.

## 🛠️ Stack

- **Framework**: Laravel 12.x
- **Server**: FrankenPHP + Octane
- **DB**: PostgreSQL 16
- **Cache**: Redis 7
- **Admin**: Filament 3

## 📋 Requirements & Tools

This project requires the following tools for local development:

- **PHP**: `^8.4`
- **Composer**: `^2.x`
- **Node.js**: `^22.x`
- **PostgreSQL**: `^16.x` or `^17.x`
- **Redis**: `^7.x`

### 🛠️ Version Management with `mise`

To avoid version mismatches and conflicts on your host machine, we recommend using [mise-en-place (mise)](https://mise.jdx.dev/) to automatically manage your local runtime versions.

A `.mise.toml` configuration file is included in the project root. Once you have `mise` installed, you can automatically install and configure the correct versions of PHP, Composer, and Node.js by running:

```bash
mise install
```

### 🐳 Running PostgreSQL & Redis with Docker (Optional)

If you prefer not to install PostgreSQL and Redis directly on your host machine, you can run them using Docker via the [opencodeco/stack](https://github.com/opencodeco/stack) CLI tool:

1. **Install the `stack` CLI**:
   ```bash
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/opencodeco/stack/main/install.sh)"
   ```

2. **Start the specific services**:
   ```bash
   stack redis
   stack postgres
   ```

By default, this will spin up:
- **PostgreSQL** at `localhost:5432` (user `postgres`, password `opencodeco`) along with pgAdmin at `http://localhost:8039`.
- **Redis** at `localhost:6379` along with RedisInsight at `http://localhost:8032`.

---

## 📦 Setup

1. **Clone & Install**:
   Ensure that Laravel's storage directories have proper write permissions:
   ```bash
   chmod -R 775 storage bootstrap/cache
   
   composer install
   npm install
   npm run build
   ```

2. **Environment Configuration**:
   ```bash
   cp .env.example .env
   php artisan key:generate
   ```

3. **Generate Local SSL Certificates**:
   The API runs with HTTPS enabled on FrankenPHP / Caddy. Generate your local certificates before starting the container:
   ```bash
   # Default generates for: 172.16.1.80, 127.0.0.1, localhost, svh.local
   bash docker/certs/generate-certs.sh

   # Or specify custom IPs/hostnames:
   bash docker/certs/generate-certs.sh 192.168.1.100 127.0.0.1 localhost
   ```
   *(Uses `mkcert` if installed, or falls back automatically to `OpenSSL`).*

4. **Database Migration**:
   Ensure the target database (`svh_api`) is created, then run:
   ```bash
   php artisan migrate
   ```

5. **Filament Assets**:
   ```bash
   php artisan filament:assets
   ```

6. **Create Database**:
   If using the default `opencodeco-postgres` container, you can create the database with:
   ```bash
   docker exec -i opencodeco-postgres psql -U postgres -c "CREATE DATABASE svh_api;"
   ```

7. **Deploy Container**:
   ```bash
   docker compose up -d --build --force-recreate
   ```

8. **Create your admin user**:
   ```bash
   docker exec -it svh-api-app-1 filament:user
   ```

### 🔍 Health Check & Troubleshooting
The Dockerfile has a healthcheck querying the `/api/health` route on port 8080. If your container shows as `unhealthy`, ensure the database and redis dependencies are online and check container logs with:
```bash
docker compose logs -f app
```

### 🎨 Laravel Pint Customization (Optional)

By default, the PHP formatter uses the rules and preset defined in `pint.json`. If you want to customize the formatting preset or rules locally without committing them to the repository, you can create a `pint-overwrite.json` file in the root of the `svh-api` directory.

This file is automatically ignored by Git, and its configurations (such as `"preset"` or specific `"rules"`) will be recursively merged and take precedence over the base `pint.json` file during the formatting process.

Example `pint-overwrite.json`:
```json
{
    "preset": "symfony",
    "rules": {
        "concat_space": {
            "spacing": "one"
        }
    }
}
```

---

## 📋 API Endpoints

- `POST /api/v1/snapshots`: Send a new code snapshot.
- `GET /api/v1/snapshots/{id}`: Get full snapshot content.
- `POST /api/v1/presence`: Send developer presence heartbeat.
- `GET /api/v1/presence/conflicts`: Retrieve presence conflicts.
- `GET /api/v1/history`: Retrieve snapshot history for an application.
- `POST /api/v1/diff/raw`: Compare two raw code inputs and calculate diff.
- `GET /api/v1/diff/{a}/{b}`: Get a pre-calculated diff between two versions.
- `POST /api/v1/restore`: Restore a snapshot.
- `POST /api/v1/validate-php`: Validate PHP code syntax using standard linter.
- `POST /api/v1/format-php`: Format PHP code according to PSR-12 using Laravel Pint.
- `GET /api/health`: Retrieve the API application health status.
- `GET /api/metrics`: Retrieve real-time operational metrics.
