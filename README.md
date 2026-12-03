<div align="center">

# Cab Manager

**Commander un taxi en trois gestes, et le confier au chauffeur qui l’attend depuis le plus longtemps.**

La plateforme de réservation des coopératives de taxis : une application client, une application chauffeur et une régulation reliées en temps réel.

[![Expo 54](https://img.shields.io/badge/Expo-54-000020?style=flat-square&logo=expo&logoColor=white)](https://expo.dev) [![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org) [![NestJS](https://img.shields.io/badge/NestJS-11-e0234e?style=flat-square&logo=nestjs&logoColor=white)](https://nestjs.com) [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20PostGIS-4169e1?style=flat-square&logo=postgresql&logoColor=white)](https://postgis.net) [![Redis](https://img.shields.io/badge/Redis-7-dc382d?style=flat-square&logo=redis&logoColor=white)](https://redis.io) [![Docker](https://img.shields.io/badge/Docker-Compose-2496ed?style=flat-square&logo=docker&logoColor=white)](https://docs.docker.com/compose/)

[**Voir la démo**](https://cab-manager.freelance.tomfosse.com) · [Fonctionnalités](#fonctionnalités) · [Cab Fair](#cab-fair--comment-le-taxi-est-choisi) · [Installation](#installation) · [API](#api)

<br />

<img src="docs/screenshots/hero.jpg" alt="Régulation de la coopérative sur ordinateur, offre de course dans l’application chauffeur et suivi du taxi dans l’application client" width="100%" />

</div>

<br />

## En bref

Une coopérative de taxis qui veut proposer la réservation par application dépend aujourd’hui d’une plateforme tierce, de ses commissions et de ses règles d’attribution. Cab Manager lui donne sa propre infrastructure : le client commande depuis son téléphone ou par téléphone à la centrale, la course est proposée aux chauffeurs à tour de rôle, et la régulation suit toute la flotte sur une carte.

- **Une attribution équitable et explicable** : chaque course va au chauffeur le mieux placé selon la proximité, son temps d’attente et le nombre de courses déjà faites, et le motif de chaque décision est enregistré.
- **Des prix de taxi, pas de VTC** : une fourchette estimée avant la commande, le prix du compteur à l’arrivée, jamais de hausse liée à la demande.
- **Une démo jouable sans installation** : deux téléphones côte à côte et le back-office sur la même ville simulée, avec huit taxis qui roulent.

## Fonctionnalités

### Application client

Le client saisit une adresse, une gare ou un lieu, compare les catégories de véhicule avec leur prix estimé et leur délai d’approche, choisit son moyen de paiement et commande. Il suit ensuite son taxi sur la carte, avec le nom du chauffeur, le véhicule, la plaque et un code à quatre chiffres à lui donner en montant.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/client-estimation.png" alt="Estimation du prix par catégorie de véhicule" /><br /><sub>Estimation par catégorie</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/client-suivi.png" alt="Suivi du taxi en route avec le code à donner au chauffeur" /><br /><sub>Taxi en route et code de prise en charge</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/client-courses.png" alt="Historique des courses du client" /><br /><sub>Mes courses</sub></td>
  </tr>
</table>

### Application chauffeur

Le chauffeur passe en service et reçoit les courses proches, une à la fois, avec 20 secondes pour accepter. Il est guidé jusqu’au client, démarre la course avec le code du client, saisit le montant du compteur à l’arrivée et retrouve ses gains, commission de la coopérative déduite.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/cab-offre.png" alt="Nouvelle course proposée au chauffeur avec compte à rebours" /><br /><sub>Course proposée</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/cab-course.png" alt="Course en cours avec saisie du montant du compteur" /><br /><sub>Fin de course au compteur</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/cab-gains.png" alt="Gains du chauffeur sur sept jours" /><br /><sub>Mes gains</sub></td>
  </tr>
</table>

### Régulation

Les indicateurs des dernières 24 heures, la carte de la flotte en direct (taxis libres, en course, clients en attente), les courses à attribuer et celles en cours, mises à jour par websocket.

<img src="docs/screenshots/regulation.jpg" alt="Régulation : indicateurs, carte de la flotte et courses en cours" width="100%" />

### Réservation téléphonique

L’opérateur prend une course pour un client sans application : nom, téléphone, adresses, véhicule, passagers, paiement à bord et indication pour le chauffeur. La course part dans la même file que celles de l’application, et un SMS de confirmation peut être envoyé.

<img src="docs/screenshots/reservation-telephonique.jpg" alt="Formulaire de réservation téléphonique" width="100%" />

### Attribution manuelle

Tant qu’une course cherche un taxi, l’opérateur peut la confier lui-même à un chauffeur, classés par distance, en choisissant un motif (taxi le plus proche, demandé par le client, équipement adapté). Le motif et l’opérateur restent dans l’historique.

<img src="docs/screenshots/attribution.jpg" alt="Fiche d’une course téléphonique avec l’itinéraire et la liste des chauffeurs à qui l’attribuer" width="100%" />

### Courses, chauffeurs et rapports

Toutes les courses filtrées par statut, les chauffeurs avec leur dossier, leur disponibilité et leurs pièces à renouveler, et les rapports sur 7, 30 ou 90 jours : taux d’attribution, annulations, encaissements, délai d’approche et répartition des courses entre chauffeurs. Le journal comptable s’exporte en CSV.

<img src="docs/screenshots/courses.jpg" alt="Liste des courses avec trajet, client, chauffeur, statut et prix" width="100%" />

<br />

<img src="docs/screenshots/chauffeurs.jpg" alt="Liste des chauffeurs de la coopérative" width="100%" />

<br />

<img src="docs/screenshots/rapports.jpg" alt="Rapports : indicateurs, courses par statut et répartition entre chauffeurs" width="100%" />

## Cab Fair : comment le taxi est choisi

Quand une course cherche un taxi, l’API retient d’abord les chauffeurs en service autour du point de prise en charge dont le véhicule convient (catégorie, nombre de places, équipement comme une rampe ou un siège enfant), puis écarte ceux qui sont à plus de 15 minutes. Chaque candidat reçoit quatre notes de 0 à 100 :

| Critère         | Poids | Calcul                                                                                       |
| --------------- | ----: | -------------------------------------------------------------------------------------------- |
| **Proximité**   |  40 % | Temps d’approche rapporté à l’approche maximale : 100 s’il est sur place, 0 à 15 minutes     |
| **Attente**     |  25 % | Temps sans course depuis la dernière, 100 au-delà d’une heure                                |
| **Équilibrage** |  25 % | Courses par heure de service sur 24 h, 100 pour aucune, 0 à partir de deux par heure         |
| **Déplacement** |  10 % | Distance d’approche rapportée à la longueur de la course, pour limiter les kilomètres à vide |

Le score est la somme pondérée. En cas d’égalité, le chauffeur qui attend depuis le plus longtemps passe devant. La course est proposée au premier du classement pendant 20 secondes ; s’il refuse ou ne répond pas, le tour suivant exclut les chauffeurs déjà sollicités et élargit la zone de 4 km d’un facteur 1,5, jusqu’à 12 km. Sans taxi après 4 minutes, la course passe en « Sans taxi » et l’empreinte de paiement est libérée.

Chaque tour enregistre le classement complet, les candidats écartés et le motif en clair, par exemple `proximité 92, attente 40, équilibrage 100, déplacements 85 : score 80.3`. Les poids, l’approche maximale, les délais et le rayon forment une politique versionnée par coopérative, avec sa date d’entrée en vigueur. L’acceptation est atomique : une course ne peut être confiée qu’à un seul chauffeur.

Le code se trouve dans [`apps/api/src/dispatch/cab-fair.ts`](apps/api/src/dispatch/cab-fair.ts) et [`apps/api/src/dispatch/dispatch.service.ts`](apps/api/src/dispatch/dispatch.service.ts).

## Cycle d’une course

```mermaid
stateDiagram-v2
    direction LR
    [*] --> REQUESTED
    REQUESTED --> SCHEDULED: course programmée
    REQUESTED --> SEARCHING: course immédiate
    SCHEDULED --> SEARCHING: 20 min avant
    SEARCHING --> ACCEPTED: chauffeur accepte
    SEARCHING --> NO_DRIVER: 4 min sans taxi
    ACCEPTED --> DRIVER_EN_ROUTE
    DRIVER_EN_ROUTE --> DRIVER_ARRIVED
    DRIVER_ARRIVED --> IN_PROGRESS: code du client
    DRIVER_ARRIVED --> NO_SHOW: client absent
    IN_PROGRESS --> COMPLETED: montant du compteur
    IN_PROGRESS --> INTERRUPTED: incident
```

Une course peut être annulée jusqu’à l’arrivée du taxi. L’API refuse toute transition absente de ce schéma ([`packages/types/src/ride.ts`](packages/types/src/ride.ts)), vérifie que la course n’a pas changé entre-temps et garde chaque changement de statut avec son auteur. La régulation peut démarrer une course sans code, et cette exception est enregistrée.

## Prix et paiement

| Étape             | Règle                                                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Estimation        | Prise en charge, plus la distance au tarif de jour ou de nuit, plus 15 % du temps de trajet au tarif horaire de marche lente. La fourchette va de −10 % à +15 %, arrondie aux 10 centimes, jamais sous la course minimum. |
| Suppléments       | Par passager à partir du cinquième, et par catégorie de véhicule.                                                                                                                                                         |
| Prix final        | Le montant affiché au compteur, saisi par le chauffeur en fin de course.                                                                                                                                                  |
| Carte             | Le haut de la fourchette est réservé à la commande, seul le prix du compteur est débité.                                                                                                                                  |
| Espèces, terminal | Réglés à bord, hors de la plateforme.                                                                                                                                                                                     |
| Comptabilité      | Chaque paiement crée des écritures pour le chauffeur et pour la commission de la coopérative, exportables en CSV. Les webhooks Stripe sont signés et dédupliqués.                                                         |

Les tarifs sont des règles versionnées par coopérative ([`apps/api/src/pricing/fare.ts`](apps/api/src/pricing/fare.ts)). Il n’y a pas de tarification dynamique.

## Rôles

Les clients et les chauffeurs se connectent avec un code à usage unique reçu par SMS ou par email. Chaque personne appartient à une coopérative avec un ou plusieurs rôles, et l’API vérifie la permission à chaque appel.

| Rôle                           | Ce qu’il peut faire                                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| **Passager**                   | Commander, suivre, payer et retrouver ses courses.                                                               |
| **Chauffeur**                  | Passer en service, accepter ou refuser les courses, les conduire et consulter ses gains.                         |
| **Opérateur**                  | Prendre des réservations téléphoniques, voir toutes les courses, les attribuer, les annuler, traiter le support. |
| **Gestionnaire**               | Valider ou suspendre les chauffeurs, gérer les véhicules et les zones, lire les rapports.                        |
| **Comptable**                  | Lire les courses et les rapports, exporter et passer les écritures.                                              |
| **Administrateur coopérative** | Tout ce qui précède, plus les tarifs, les membres et les réglages.                                               |

## Démo

Le mode `APP_MODE=demo` ouvre à chaque visiteur une coopérative isolée, copiée d’un modèle, effacée au bout de deux heures : une ville (Rennes), huit taxis simulés qui roulent le long de vrais itinéraires, un compte client, un compte chauffeur et un compte opérateur. La page vitrine ([`apps/showcase`](apps/showcase)) affiche les deux téléphones côte à côte et ouvre le back-office sur la même démo.

- Le chauffeur du visiteur reçoit les courses de son client en premier, puis Cab Fair répartit les autres entre les taxis simulés.
- « Recevoir une course d’essai » place un client fictif à quelques rues.
- Les SMS, les notifications et les paiements sont simulés. Une clé Stripe live est refusée en démo, et une clé de test est exigée hors production.
- Cinq démos par visiteur et par heure, 150 en même temps au plus.

## Architecture

```mermaid
flowchart LR
    client["Client<br/>Expo"] --> web
    cab["Chauffeur<br/>Expo"] --> web
    admin["Back-office<br/>Expo web"] --> web
    web["web<br/>nginx"] -->|"/api, /realtime"| api["api<br/>NestJS"]
    api --> db[("PostgreSQL 16<br/>PostGIS")]
    api --> redis[("Redis<br/>BullMQ")]
    api -.-> ext["Stripe, Brevo, Twilio,<br/>Expo Push, Géoplateforme"]
```

Les trois applications partagent les composants, les schémas zod, les types et le client HTTP du workspace. L’API publie chaque événement (course créée, offre envoyée, taxi arrivé, paiement réussi, position du chauffeur) sur Socket.IO, dans la salle de la coopérative, de la course ou du chauffeur concerné. Les échéances (expiration d’une offre, nouvel essai, libération d’une course programmée) passent par une file BullMQ.

| Couche       | Choix                                                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Applications | Expo 54, React Native 0.81, Expo Router, MapLibre (natif et web), tuiles OpenFreeMap                                    |
| API          | NestJS 11, zod, Socket.IO, BullMQ, sessions avec jeton d’accès d’une heure et jeton de renouvellement de 30 jours       |
| Données      | PostgreSQL 16 avec PostGIS, Prisma 7, Redis 7                                                                           |
| Services     | Stripe (paiement), Brevo et Twilio (codes et SMS), Expo Push, Géoplateforme de l’IGN (géocodage et itinéraires) ou OSRM |
| Tests        | Vitest, avec une base PostgreSQL de test pour l’API                                                                     |
| Outillage    | pnpm 10, Turborepo, ESLint, Prettier, GitHub Actions                                                                    |

Le cahier des charges fonctionnel et technique est dans [`docs/specifications/cahier-des-charges.md`](docs/specifications/cahier-des-charges.md).

## Installation

### En développement

Node.js 22.12 ou plus, pnpm 10 (`corepack enable`) et Docker avec Compose pour PostgreSQL et Redis (sur macOS, [Colima](https://github.com/abiosoft/colima) convient).

```bash
git clone https://github.com/tomfosse/cab-manager.git
cd cab-manager
docker compose up -d --wait
```

Le premier lancement construit une image PostgreSQL 16 avec PostGIS et crée les bases `cab_dev` et `cab_test`. Puis :

```bash
cp apps/api/.env.example apps/api/.env
cp packages/database/.env.example packages/database/.env
pnpm install
pnpm --filter @cab/database exec prisma migrate deploy
pnpm dev
```

| Application      | Rôle                                              | Adresse locale        |
| ---------------- | ------------------------------------------------- | --------------------- |
| `apps/api`       | API NestJS, websockets sur `/realtime`            | http://localhost:3000 |
| `apps/passenger` | Application client (iOS, Android et web)          | http://localhost:8081 |
| `apps/driver`    | Application chauffeur (iOS, Android et web)       | http://localhost:8082 |
| `apps/admin`     | Back-office de la coopérative (web d’abord)       | http://localhost:8083 |
| `apps/showcase`  | Page de démo avec les deux téléphones côte à côte | http://localhost:5180 |

Pour la vitrine en local, renseignez les adresses des applications dans `apps/showcase/.env.local` et autorisez son origine dans `EXPO_PUBLIC_SHOWCASE_ORIGIN` et dans `CORS_ORIGINS` de l’API.

| Script           | Rôle                                          |
| ---------------- | --------------------------------------------- |
| `pnpm dev`       | Toutes les applications et l’API en parallèle |
| `pnpm build`     | Build de tous les paquets et applications     |
| `pnpm test`      | Tests Vitest de tous les paquets              |
| `pnpm typecheck` | Vérification TypeScript                       |
| `pnpm lint`      | ESLint                                        |
| `pnpm format`    | Prettier                                      |

Les tests de l’API lisent `apps/api/.env.test`, qui pointe vers `cab_test` et la base Redis 1 :

```bash
DATABASE_URL=postgresql://cab:cab@localhost:5432/cab_test
REDIS_URL=redis://localhost:6379/1
SESSION_SECRET=test-secret-that-is-long-enough-for-hmac
CORS_ORIGINS=http://localhost:8081
JOBS_DRIVER=memory
```

`docker compose down` arrête les conteneurs et garde les données ; ajoutez `-v` pour repartir de bases vides.

### Configuration

Les variables de l’API, dans `apps/api/.env` :

| Variable                | Défaut      | Rôle                                                               |
| ----------------------- | ----------- | ------------------------------------------------------------------ |
| `DATABASE_URL`          |             | Connexion PostgreSQL                                               |
| `REDIS_URL`             |             | Connexion Redis                                                    |
| `JOBS_DRIVER`           | `bullmq`    | `bullmq` avec Redis, `memory` pour les tests                       |
| `SESSION_SECRET`        |             | Signature des jetons, 24 caractères minimum                        |
| `CORS_ORIGINS`          |             | Origines autorisées, séparées par des virgules                     |
| `APP_MODE`              | `standard`  | `standard` ou `demo`                                               |
| `OTP_SENDER`            | `log`       | Envoi des codes de connexion : `log`, `brevo` ou `twilio`          |
| `SMS_SENDER`            | `log`       | SMS de confirmation : `log` ou `twilio`                            |
| `PUSH_SENDER`           | `log`       | Notifications : `log` ou `expo`                                    |
| `ROUTING_PROVIDER`      | `straight`  | Itinéraires : `straight` (vol d’oiseau), `osrm` ou `geoplateforme` |
| `PAYMENT_PROVIDER`      | `simulated` | `simulated` ou `stripe`                                            |
| `STRIPE_SECRET_KEY`     |             | Clé Stripe, de test hors production                                |
| `STRIPE_WEBHOOK_SECRET` |             | Vérification des webhooks Stripe                                   |
| `DEMO_TICK_MS`          | `2000`      | Intervalle de déplacement des taxis simulés                        |

Les clés des services (`BREVO_*`, `TWILIO_*`, `EXPO_ACCESS_TOKEN`, `OSRM_URL`) sont listées dans [`apps/api/.env.example`](apps/api/.env.example). Côté applications, `EXPO_PUBLIC_API_URL` donne l’adresse de l’API et `EXPO_PUBLIC_COOPERATIVE` la coopérative servie.

### En production

`compose.prod.yaml` lance PostgreSQL, Redis, l’API et un conteneur `web` qui sert la vitrine sur `/`, l’application client sur `/client/`, l’application chauffeur sur `/cab/` et le back-office sur `/admin/`, et redirige `/api` et `/realtime` vers l’API. Placez à côté un `.env` avec les réglages de l’API et :

```bash
POSTGRES_PASSWORD=un-long-mot-de-passe-aleatoire
PUBLIC_URL=https://cab.exemple.fr
WEB_PORT=3030
```

```bash
docker compose -f compose.prod.yaml up -d --build
```

L’API applique les migrations en attente au démarrage. Un reverse proxy avec TLS devant `127.0.0.1:WEB_PORT` complète l’installation.

## API

| Route                                                        | Rôle                                           |
| ------------------------------------------------------------ | ---------------------------------------------- |
| `POST /auth/otp`, `POST /auth/verify`                        | Demande et vérification du code de connexion   |
| `POST /auth/refresh`, `POST /auth/logout`                    | Renouvellement et fin de session               |
| `GET /cooperatives/:slug`                                    | Coopérative, catégories et zone desservie      |
| `GET /cooperatives/:slug/drivers/nearby`                     | Taxis libres autour d’un point                 |
| `POST /rides/estimate`                                       | Estimation par catégorie                       |
| `POST /bookings`, `GET /bookings`, `GET /bookings/:id`       | Commande et suivi des courses du client        |
| `POST /bookings/:id/cancel`                                  | Annulation                                     |
| `POST /bookings/phone`                                       | Réservation téléphonique                       |
| `POST /drivers/availability`, `POST /drivers/location`       | Mise en service et position du chauffeur       |
| `GET /drivers/me/offer`                                      | Course proposée au chauffeur                   |
| `POST /dispatch/offers/:id/accept`, `/decline`               | Réponse à une offre                            |
| `POST /rides/:id/arrive`, `/start`, `/complete`, `/incident` | Étapes de la course côté chauffeur             |
| `GET /drivers/earnings`                                      | Gains du chauffeur                             |
| `POST /payments/intent`, `POST /payments/webhook`            | Paiement par carte et webhooks Stripe          |
| `GET /admin/analytics`, `/admin/bookings`, `/admin/drivers`  | Données du back-office                         |
| `POST /admin/bookings/:id/assign`                            | Attribution manuelle avec motif                |
| `POST /admin/drivers/:id/approve`, `/suspend`                | Validation et suspension des chauffeurs        |
| `GET /admin/audit`, `GET /admin/finance/ledger.csv`          | Historique des décisions et journal comptable  |
| `POST /support/tickets`, `GET /admin/support/tickets`        | Demandes de support                            |
| `GET /users/me/export`, `DELETE /users/me`                   | Export et suppression des données personnelles |
| `POST /demo/sandboxes`                                       | Ouverture d’une démo                           |
| `GET /health`                                                | État du service                                |

Le temps réel passe par Socket.IO sur `/realtime` : un client suit sa course avec `booking.follow` et reçoit `booking.driver_assigned`, `ride.driver_arrived`, `ride.started`, `ride.completed` et les positions du taxi.

## Organisation du code

```
apps/
  api/              API NestJS : auth, bookings, dispatch, pricing, payments, realtime, demo
  passenger/        application client Expo
  driver/           application chauffeur Expo
  admin/            back-office Expo web : régulation, courses, chauffeurs, support, rapports
  showcase/         page de démo Vite avec les deux téléphones
packages/
  database/         schéma Prisma et migrations
  schemas/          schémas zod partagés entre l’API et les applications
  types/            statuts, transitions, rôles et permissions, catégories de véhicule
  api-client/       client HTTP et websocket typé
  ui/               composants React Native partagés
  maps/             cartes MapLibre et géocodage
  design-tokens/    couleurs, échelle et contrastes
  utils/            géométrie, montants, idempotence
  vehicle-assets/   rendus des véhicules et icônes de carte
docker/             image PostgreSQL avec PostGIS, configuration nginx
docs/
  specifications/   cahier des charges
  screenshots/      captures utilisées dans ce README
```
