# Cab Manager

Booking and dispatch platform for urban taxi cooperatives: a passenger app, a driver app, an administration console and an API, in one pnpm workspace.

The functional specification (in French) lives in [docs/specifications/cahier-des-charges.md](docs/specifications/cahier-des-charges.md).

## Requirements

- Node.js 22.12 or later
- pnpm 10 (`corepack enable`)
- Docker with Compose, for PostgreSQL with PostGIS and Redis (on macOS, [Colima](https://github.com/abiosoft/colima) works well)

## Getting started

Start the databases. The first run builds a PostgreSQL 16 image with PostGIS and creates `cab_dev` and `cab_test`:

```bash
docker compose up -d --wait
```

Copy the environment files, apply the migrations and start everything:

```bash
cp apps/api/.env.example apps/api/.env
cp packages/database/.env.example packages/database/.env
pnpm install
pnpm --filter @cab/database exec prisma migrate deploy
pnpm dev
```

The API tests read `apps/api/.env.test`, which points to `cab_test` and Redis database 1:

```bash
DATABASE_URL=postgresql://cab:cab@localhost:5432/cab_test
REDIS_URL=redis://localhost:6379/1
SESSION_SECRET=test-secret-that-is-long-enough-for-hmac
CORS_ORIGINS=http://localhost:8081
JOBS_DRIVER=memory
```

`docker compose down` stops the containers and keeps the data; add `-v` to start from empty databases.
