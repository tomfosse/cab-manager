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

## Apps

| Path             | What it is                                            | Local URL             |
| ---------------- | ----------------------------------------------------- | --------------------- |
| `apps/api`       | NestJS API, websockets on `/realtime`                 | http://localhost:3000 |
| `apps/passenger` | Passenger app (Expo, iOS, Android and web)            | http://localhost:8081 |
| `apps/driver`    | Driver app (Expo)                                     | http://localhost:8082 |
| `apps/admin`     | Cooperative back-office (Expo, web first)             | http://localhost:8083 |
| `apps/showcase`  | Web page that runs both apps side by side on one demo | http://localhost:5180 |

The showcase opens a demo sandbox and hands the passenger and driver sessions to the embedded apps, and the operator session to the back-office it opens in a new tab. Point it at the local apps in `apps/showcase/.env.local` and allow its origin in `EXPO_PUBLIC_SHOWCASE_ORIGIN` and in the API `CORS_ORIGINS`.

## Production

`compose.prod.yaml` runs PostgreSQL, Redis, the API and a `web` container that serves the showcase on `/`, the passenger app on `/client/`, the driver app on `/cab/` and the back-office on `/admin/`, and proxies `/api` and `/realtime` to the API. Put a `.env` next to it with the API settings plus:

```bash
POSTGRES_PASSWORD=a-long-random-password
PUBLIC_URL=https://cab.example.com
WEB_PORT=3030
```

```bash
docker compose -f compose.prod.yaml up -d --build
```

The API applies pending migrations when it starts. A reverse proxy with TLS in front of `127.0.0.1:WEB_PORT` completes the setup.
