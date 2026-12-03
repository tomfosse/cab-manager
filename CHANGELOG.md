# Changelog

All notable changes to Cab Manager are listed here. Versions follow [Semantic Versioning](https://semver.org).

## [1.0.0] - 2026-03-20

The platform runs end to end on a public demo: a showcase page with both phones side by side, the cooperative back-office, and production images behind one compose file.

### Added

- Showcase page that opens a private demo and runs the passenger and driver apps side by side, then hands the operator session to the back-office.
- Cooperative back-office with live regulation: key figures, fleet map, rides to assign and rides in progress, phone bookings, manual assignment, drivers, rides and reports.
- In demos, the visitor's own driver receives the first offer so the ride shows up on the second phone.
- Production images and `compose.prod.yaml`: PostgreSQL, Redis, the API and a `web` container serving every app under one domain.
- Optional OSRM server built from a Geofabrik extract, so routes follow the same streets as the map tiles.
- Swipeable sheets in the passenger app, recent places in the destination search and a working "Ma position".

### Fixed

- Demo sessions stay alive past the first hour on the web.
- The showcase starts a demo even after the apps signed in on their own, and keeps the visitor on the demo they opened.
- Pages pick up a new build right away instead of serving a cached shell.
- Map credits stay reachable without covering the buttons on small screens.
- Swipes on the ride options sheet no longer get cancelled by text selection.
- Each app keeps its session in its own storage space.
- Docker images build without a database, and the meter example matches the ride estimate.

## [0.2.0] - 2026-02-28

Payments, the operator features of the API, the demo mode and the two mobile apps.

### Added

- Payments: the top of the estimate is held on the card, the meter amount is captured at the end, and every movement goes to a ledger. Simulated provider and Stripe test mode.
- Driver earnings per day, net of the cooperative's commission.
- Push notifications through Expo, text messages through Twilio, and an in-app inbox.
- Phone bookings taken by the dispatch office, confirmed by text message.
- Back-office API: analytics, driver review, support tickets, audit log and CSV export of the ledger.
- Demo mode: one private sandbox per visitor, with simulated taxis driving around the city and test rides for the demo driver.
- Passenger app: destination search, estimate by category, booking, live tracking with the pickup code, ride history.
- Driver app: going on duty, ride offers with a countdown, guidance to the pickup, start with the passenger's code, meter amount and earnings.
- Shared packages for the apps: API client, UI kit, maps, vehicle photos and map icons.
- Road routes on the maps, and category capacity and supplements in the fares.

### Fixed

- Demo sandboxes are purged even when they hold rides or ledger entries.
- Routes and taxis stay on the roads.

## [0.1.0] - 2026-01-29

The API foundations: accounts, fares, real time and dispatch.

### Added

- pnpm workspace with Turborepo, strict TypeScript, ESLint, Prettier and continuous integration.
- PostgreSQL schema with PostGIS and the Prisma client, plus local PostgreSQL and Redis with Docker Compose.
- NestJS API on Fastify with validated configuration, typed errors and a health check.
- Sign-in with one-time codes and revocable sessions.
- Taxi tariffs, routing providers and fare estimates.
- Event bus, delayed jobs and a Socket.IO gateway.
- Bookings, CabFair dispatch with a recorded decision for every round, and manual assignment.
- Driver availability, GPS positions and the full ride lifecycle.

[1.0.0]: https://github.com/tomfosse/cab-manager/compare/v0.2.0...v1.0.0
[0.2.0]: https://github.com/tomfosse/cab-manager/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/tomfosse/cab-manager/releases/tag/v0.1.0
