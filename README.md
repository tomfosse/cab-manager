<div align="center">

# Cab Manager

**Book a taxi in three taps, and hand it to the driver who has been waiting longest.**

The booking platform for taxi cooperatives: a passenger app, a driver app and a dispatch console, connected in real time.

[![Expo 54](https://img.shields.io/badge/Expo-54-000020?style=flat-square&logo=expo&logoColor=white)](https://expo.dev) [![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org) [![NestJS](https://img.shields.io/badge/NestJS-11-e0234e?style=flat-square&logo=nestjs&logoColor=white)](https://nestjs.com) [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20PostGIS-4169e1?style=flat-square&logo=postgresql&logoColor=white)](https://postgis.net) [![Redis](https://img.shields.io/badge/Redis-7-dc382d?style=flat-square&logo=redis&logoColor=white)](https://redis.io) [![Docker](https://img.shields.io/badge/Docker-Compose-2496ed?style=flat-square&logo=docker&logoColor=white)](https://docs.docker.com/compose/)

[**Try the demo**](https://cab-manager.freelance.tomfosse.com) · [Features](#features) · [Cab Fair](#cab-fair-how-the-taxi-is-chosen) · [Installation](#installation) · [API](#api)

<br />

<img src="docs/screenshots/hero.jpg" alt="Cooperative dispatch console on a desktop, a ride offer in the driver app and taxi tracking in the passenger app" width="100%" />

</div>

<br />

## At a glance

A taxi cooperative that wants to offer app booking today depends on a third-party platform, its commissions and its dispatch rules. Cab Manager gives it its own infrastructure: passengers book from their phone or by calling the dispatch centre, rides are offered to drivers in turn, and the dispatch console follows the whole fleet on a map.

- **Fair, explainable dispatch**: each ride goes to the best-placed driver based on proximity, waiting time and rides already done, and the reason for every decision is recorded.
- **Taxi fares, not ride-hailing fares**: an estimated range before booking, the meter price on arrival, never a surge driven by demand.
- **A playable demo with nothing to install**: two phones side by side and the back-office on the same simulated city, with eight taxis driving around.

## Features

### Passenger app

The passenger enters an address, a station or a place, compares vehicle categories with their estimated price and pickup time, picks a payment method and books. They then follow their taxi on the map, with the driver’s name, the vehicle, the plate and a four-digit code to give the driver when getting in.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/client-estimation.png" alt="Price estimate by vehicle category" /><br /><sub>Estimate by category</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/client-suivi.png" alt="Taxi on its way with the code to give the driver" /><br /><sub>Taxi on its way and pickup code</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/client-courses.png" alt="Passenger ride history" /><br /><sub>My rides</sub></td>
  </tr>
</table>

### Driver app

The driver goes on duty and receives nearby rides one at a time, with 20 seconds to accept. They are guided to the passenger, start the ride with the passenger’s code, enter the meter amount on arrival and see their earnings, net of the cooperative’s commission.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/cab-offre.png" alt="New ride offered to the driver with a countdown" /><br /><sub>Ride offer</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/cab-course.png" alt="Ride in progress with the meter amount field" /><br /><sub>Ending the ride at the meter price</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/cab-gains.png" alt="Driver earnings over seven days" /><br /><sub>My earnings</sub></td>
  </tr>
</table>

### Dispatch console

Key figures for the last 24 hours, a live fleet map (free taxis, taxis on a ride, passengers waiting), rides to assign and rides in progress, all updated over websockets.

<img src="docs/screenshots/regulation.jpg" alt="Dispatch console: key figures, fleet map and rides in progress" width="100%" />

### Phone bookings

The operator books a ride for a passenger without the app: name, phone number, addresses, vehicle, passengers, payment on board and a note for the driver. The ride joins the same queue as app bookings, and a confirmation text message can be sent.

<img src="docs/screenshots/reservation-telephonique.jpg" alt="Phone booking form" width="100%" />

### Manual assignment

While a ride is looking for a taxi, the operator can hand it to a driver directly, picked from a list sorted by distance, with a reason (nearest taxi, requested by the passenger, suitable equipment). The reason and the operator are kept in the history.

<img src="docs/screenshots/attribution.jpg" alt="Phone booking details with the route and the list of drivers to assign it to" width="100%" />

### Rides, drivers and reports

All rides filtered by status; drivers with their file, availability and documents due for renewal; and reports over 7, 30 or 90 days: assignment rate, cancellations, revenue, pickup time and how rides are spread across drivers. The accounting ledger exports to CSV.

<img src="docs/screenshots/courses.jpg" alt="Ride list with route, passenger, driver, status and price" width="100%" />

<br />

<img src="docs/screenshots/chauffeurs.jpg" alt="The cooperative’s drivers" width="100%" />

<br />

<img src="docs/screenshots/rapports.jpg" alt="Reports: key figures, rides by status and distribution across drivers" width="100%" />

## Cab Fair: how the taxi is chosen

When a ride needs a taxi, the API first keeps the on-duty drivers around the pickup point whose vehicle fits (category, number of seats, equipment such as a ramp or a child seat), then drops those more than 15 minutes away. Each candidate gets four scores from 0 to 100:

| Criterion      | Weight | Calculation                                                                        |
| -------------- | -----: | ---------------------------------------------------------------------------------- |
| **Proximity**  |    40% | Pickup time against the maximum pickup time: 100 when on the spot, 0 at 15 minutes |
| **Waiting**    |    25% | Time since the last ride, 100 beyond one hour                                      |
| **Balance**    |    25% | Rides per hour on duty over 24 h, 100 for none, 0 from two per hour                |
| **Efficiency** |    10% | Pickup distance against the ride length, to limit empty kilometres                 |

The score is the weighted sum. On a tie, the driver who has been waiting longest goes first. The ride is offered to the top-ranked driver for 20 seconds; if they decline or do not answer, the next round skips drivers already asked and widens the 4 km radius by a factor of 1.5, up to 12 km. With no taxi after 4 minutes, the ride moves to “No driver” and the card hold is released.

Each round records the full ranking, the excluded candidates and a plain-language reason, such as `proximité 92, attente 40, équilibrage 100, déplacements 85 : score 80.3`. The weights, maximum pickup time, timeouts and radius form a policy versioned per cooperative, with its effective date. Acceptance is atomic: a ride can only go to one driver.

The code lives in [`apps/api/src/dispatch/cab-fair.ts`](apps/api/src/dispatch/cab-fair.ts) and [`apps/api/src/dispatch/dispatch.service.ts`](apps/api/src/dispatch/dispatch.service.ts).

## Ride lifecycle

```mermaid
stateDiagram-v2
    direction LR
    [*] --> REQUESTED
    REQUESTED --> SCHEDULED: scheduled ride
    REQUESTED --> SEARCHING: immediate ride
    SCHEDULED --> SEARCHING: 20 min before
    SEARCHING --> ACCEPTED: driver accepts
    SEARCHING --> NO_DRIVER: 4 min without a taxi
    ACCEPTED --> DRIVER_EN_ROUTE
    DRIVER_EN_ROUTE --> DRIVER_ARRIVED
    DRIVER_ARRIVED --> IN_PROGRESS: passenger code
    DRIVER_ARRIVED --> NO_SHOW: passenger absent
    IN_PROGRESS --> COMPLETED: meter amount
    IN_PROGRESS --> INTERRUPTED: incident
```

A ride can be cancelled until the taxi arrives. The API rejects any transition missing from this diagram ([`packages/types/src/ride.ts`](packages/types/src/ride.ts)), checks that the ride has not changed in the meantime and keeps every status change with its author. The dispatch console can start a ride without the code, and that exception is recorded.

## Fares and payment

| Step           | Rule                                                                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Estimate       | Pickup charge, plus distance at the day or night rate, plus 15% of the trip time at the slow-traffic hourly rate. The range runs from −10% to +15%, rounded to 10 cents, never below the minimum fare. |
| Supplements    | Per passenger from the fifth one, and per vehicle category.                                                                                                                                            |
| Final price    | The amount shown on the meter, entered by the driver at the end of the ride.                                                                                                                           |
| Card           | The top of the range is held at booking; only the meter price is charged.                                                                                                                              |
| Cash, terminal | Paid on board, outside the platform.                                                                                                                                                                   |
| Accounting     | Each payment creates ledger entries for the driver and for the cooperative’s commission, exportable to CSV. Stripe webhooks are signed and deduplicated.                                               |

Tariffs are rules versioned per cooperative ([`apps/api/src/pricing/fare.ts`](apps/api/src/pricing/fare.ts)). There is no dynamic pricing.

## Roles

Passengers and drivers sign in with a one-time code sent by text message or email. Each person belongs to a cooperative with one or more roles, and the API checks the permission on every call.

| Role                  | What they can do                                                            |
| --------------------- | --------------------------------------------------------------------------- |
| **Passenger**         | Book, track, pay for and look back on their rides.                          |
| **Driver**            | Go on duty, accept or decline rides, drive them and check their earnings.   |
| **Operator**          | Take phone bookings, see all rides, assign and cancel them, handle support. |
| **Manager**           | Approve or suspend drivers, manage vehicles and zones, read reports.        |
| **Accountant**        | Read rides and reports, export and post ledger entries.                     |
| **Cooperative admin** | Everything above, plus tariffs, members and settings.                       |

## Demo

`APP_MODE=demo` gives each visitor an isolated cooperative, copied from a template and deleted after two hours: a city (Rennes), eight simulated taxis driving along real routes, a passenger account, a driver account and an operator account. The showcase page ([`apps/showcase`](apps/showcase)) shows both phones side by side and opens the back-office on the same demo.

- The visitor’s driver gets their own passenger’s rides first, then Cab Fair spreads the others across the simulated taxis.
- “Recevoir une course d’essai” (get a test ride) places a fictional passenger a few streets away.
- Text messages, notifications and payments are simulated. A live Stripe key is refused in demo mode, and a test key is required outside production.
- Five demos per visitor per hour, at most 150 at the same time.

## Architecture

```mermaid
flowchart LR
    client["Passenger<br/>Expo"] --> web
    cab["Driver<br/>Expo"] --> web
    admin["Back-office<br/>Expo web"] --> web
    web["web<br/>nginx"] -->|"/api, /realtime"| api["api<br/>NestJS"]
    api --> db[("PostgreSQL 16<br/>PostGIS")]
    api --> redis[("Redis<br/>BullMQ")]
    api -.-> ext["Stripe, Brevo, Twilio,<br/>Expo Push, Géoplateforme"]
```

The three apps share the workspace’s components, zod schemas, types and HTTP client. The API publishes every event (ride created, offer sent, taxi arrived, payment succeeded, driver position) over Socket.IO, to the room of the cooperative, ride or driver concerned. Deadlines (offer expiry, retry, release of a scheduled ride) go through a BullMQ queue.

| Layer    | Choice                                                                                                                      |
| -------- | --------------------------------------------------------------------------------------------------------------------------- |
| Apps     | Expo 54, React Native 0.81, Expo Router, MapLibre (native and web), OpenFreeMap tiles                                       |
| API      | NestJS 11, zod, Socket.IO, BullMQ, sessions with a one-hour access token and a 30-day refresh token                         |
| Data     | PostgreSQL 16 with PostGIS, Prisma 7, Redis 7                                                                               |
| Services | Stripe (payments), Brevo and Twilio (codes and text messages), Expo Push, IGN Géoplateforme (geocoding and routing) or OSRM |
| Tests    | Vitest, with a test PostgreSQL database for the API                                                                         |
| Tooling  | pnpm 10, Turborepo, ESLint, Prettier, GitHub Actions                                                                        |

The functional and technical specification (in French) is in [`docs/specifications/cahier-des-charges.md`](docs/specifications/cahier-des-charges.md).

## Installation

### Development

Node.js 22.12 or later, pnpm 10 (`corepack enable`) and Docker with Compose for PostgreSQL and Redis (on macOS, [Colima](https://github.com/abiosoft/colima) works well).

```bash
git clone https://github.com/tomfosse/cab-manager.git
cd cab-manager
docker compose up -d --wait
```

The first run builds a PostgreSQL 16 image with PostGIS and creates the `cab_dev` and `cab_test` databases. Then:

```bash
cp apps/api/.env.example apps/api/.env
cp packages/database/.env.example packages/database/.env
pnpm install
pnpm --filter @cab/database exec prisma migrate deploy
pnpm dev
```

| App              | What it is                              | Local URL             |
| ---------------- | --------------------------------------- | --------------------- |
| `apps/api`       | NestJS API, websockets on `/realtime`   | http://localhost:3000 |
| `apps/passenger` | Passenger app (iOS, Android and web)    | http://localhost:8081 |
| `apps/driver`    | Driver app (iOS, Android and web)       | http://localhost:8082 |
| `apps/admin`     | Cooperative back-office (web first)     | http://localhost:8083 |
| `apps/showcase`  | Demo page with both phones side by side | http://localhost:5180 |

To run the showcase locally, set the app URLs in `apps/showcase/.env.local` and allow its origin in `EXPO_PUBLIC_SHOWCASE_ORIGIN` and in the API’s `CORS_ORIGINS`.

| Script           | What it does                     |
| ---------------- | -------------------------------- |
| `pnpm dev`       | All apps and the API in parallel |
| `pnpm build`     | Builds every package and app     |
| `pnpm test`      | Vitest tests for every package   |
| `pnpm typecheck` | TypeScript check                 |
| `pnpm lint`      | ESLint                           |
| `pnpm format`    | Prettier                         |

The API tests read `apps/api/.env.test`, which points to `cab_test` and Redis database 1:

```bash
DATABASE_URL=postgresql://cab:cab@localhost:5432/cab_test
REDIS_URL=redis://localhost:6379/1
SESSION_SECRET=test-secret-that-is-long-enough-for-hmac
CORS_ORIGINS=http://localhost:8081
JOBS_DRIVER=memory
```

`docker compose down` stops the containers and keeps the data; add `-v` to start again from empty databases.

### Configuration

API settings, in `apps/api/.env`:

| Variable                | Default     | Purpose                                                            |
| ----------------------- | ----------- | ------------------------------------------------------------------ |
| `DATABASE_URL`          |             | PostgreSQL connection                                              |
| `REDIS_URL`             |             | Redis connection                                                   |
| `JOBS_DRIVER`           | `bullmq`    | `bullmq` with Redis, `memory` for tests                            |
| `SESSION_SECRET`        |             | Token signing secret, at least 24 characters                       |
| `CORS_ORIGINS`          |             | Allowed origins, comma-separated                                   |
| `APP_MODE`              | `standard`  | `standard` or `demo`                                               |
| `OTP_SENDER`            | `log`       | Sign-in codes: `log`, `brevo` or `twilio`                          |
| `SMS_SENDER`            | `log`       | Confirmation text messages: `log` or `twilio`                      |
| `PUSH_SENDER`           | `log`       | Notifications: `log` or `expo`                                     |
| `ROUTING_PROVIDER`      | `straight`  | Routing: `straight` (as the crow flies), `osrm` or `geoplateforme` |
| `PAYMENT_PROVIDER`      | `simulated` | `simulated` or `stripe`                                            |
| `STRIPE_SECRET_KEY`     |             | Stripe key, a test key outside production                          |
| `STRIPE_WEBHOOK_SECRET` |             | Stripe webhook verification                                        |
| `DEMO_TICK_MS`          | `2000`      | How often simulated taxis move                                     |

Service keys (`BREVO_*`, `TWILIO_*`, `EXPO_ACCESS_TOKEN`, `OSRM_URL`) are listed in [`apps/api/.env.example`](apps/api/.env.example). In the apps, `EXPO_PUBLIC_API_URL` sets the API URL and `EXPO_PUBLIC_COOPERATIVE` the cooperative served.

### Production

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

### Road routing

Routes drawn on the maps come from the same OpenStreetMap data as the map tiles, through an [OSRM](https://project-osrm.org) server in the `routing` profile. Build its data once from a [Geofabrik](https://download.geofabrik.de) extract, then rerun the script to refresh it:

```bash
OSRM_DATA=/srv/cab/osrm OSRM_REGION=europe/france/bretagne ./docker/osrm/prepare.sh
```

and add to `.env`:

```bash
COMPOSE_PROFILES=routing
OSRM_DATA=/srv/cab/osrm
ROUTING_PROVIDER=osrm
OSRM_URL=http://osrm:5000
```

After a refresh, `docker compose -f compose.prod.yaml restart osrm` loads the new data. `ROUTING_PROVIDER=geoplateforme` uses the IGN routing service instead, without a server to run.

## API

| Route                                                        | Purpose                                  |
| ------------------------------------------------------------ | ---------------------------------------- |
| `POST /auth/otp`, `POST /auth/verify`                        | Request and verify a sign-in code        |
| `POST /auth/refresh`, `POST /auth/logout`                    | Refresh and end a session                |
| `GET /cooperatives/:slug`                                    | Cooperative, categories and service area |
| `GET /cooperatives/:slug/drivers/nearby`                     | Free taxis around a point                |
| `POST /rides/estimate`                                       | Estimate by category                     |
| `POST /bookings`, `GET /bookings`, `GET /bookings/:id`       | Passenger booking and tracking           |
| `POST /bookings/:id/cancel`                                  | Cancellation                             |
| `POST /bookings/phone`                                       | Phone booking                            |
| `POST /drivers/availability`, `POST /drivers/location`       | Driver duty status and position          |
| `GET /drivers/me/offer`                                      | Ride currently offered to the driver     |
| `POST /dispatch/offers/:id/accept`, `/decline`               | Answer an offer                          |
| `POST /rides/:id/arrive`, `/start`, `/complete`, `/incident` | Ride steps on the driver side            |
| `GET /drivers/earnings`                                      | Driver earnings                          |
| `POST /payments/intent`, `POST /payments/webhook`            | Card payment and Stripe webhooks         |
| `GET /admin/analytics`, `/admin/bookings`, `/admin/drivers`  | Back-office data                         |
| `POST /admin/bookings/:id/assign`                            | Manual assignment with a reason          |
| `POST /admin/drivers/:id/approve`, `/suspend`                | Approve and suspend drivers              |
| `GET /admin/audit`, `GET /admin/finance/ledger.csv`          | Decision history and accounting ledger   |
| `POST /support/tickets`, `GET /admin/support/tickets`        | Support requests                         |
| `GET /users/me/export`, `DELETE /users/me`                   | Personal data export and deletion        |
| `POST /demo/sandboxes`                                       | Open a demo                              |
| `GET /health`                                                | Service health                           |

Real-time updates go through Socket.IO on `/realtime`: a passenger follows their ride with `booking.follow` and receives `booking.driver_assigned`, `ride.driver_arrived`, `ride.started`, `ride.completed` and the taxi’s positions.

## Project structure

```
apps/
  api/              NestJS API: auth, bookings, dispatch, pricing, payments, realtime, demo
  passenger/        Expo passenger app
  driver/           Expo driver app
  admin/            Expo web back-office: dispatch, rides, drivers, support, reports
  showcase/         Vite demo page with both phones
packages/
  database/         Prisma schema and migrations
  schemas/          zod schemas shared by the API and the apps
  types/            statuses, transitions, roles and permissions, vehicle categories
  api-client/       typed HTTP and websocket client
  ui/               shared React Native components
  maps/             MapLibre maps and geocoding
  design-tokens/    colours, scale and contrast
  utils/            geometry, money, idempotency
  vehicle-assets/   vehicle renders and map icons
docker/             PostgreSQL image with PostGIS, nginx configuration
docs/
  specifications/   specification (in French)
  screenshots/      screenshots used in this README
```
