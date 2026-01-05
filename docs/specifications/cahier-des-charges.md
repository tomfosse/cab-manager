# Cab Manager — Cahier des charges fonctionnel et technique

> **Version :** 1.0 — 5 janvier 2026  
> **Statut :** spécification initiale, à valider avant mise en production  
> **Repository :** `cab-manager`  
> **Périmètre :** applications iOS, Android, Web, back-office et API  
> **Marché initial :** France — coopératives de taxis urbains

## Sommaire

1. [Présentation et objectifs](#1-présentation-et-objectifs)
2. [Périmètre et priorités](#2-périmètre-et-priorités)
3. [Identité visuelle et expérience utilisateur](#3-identité-visuelle-et-expérience-utilisateur)
4. [Application passager](#4-application-passager)
5. [Application chauffeur](#5-application-chauffeur)
6. [Fonctionnalités différenciantes](#6-fonctionnalités-différenciantes)
7. [Back-office et centrale téléphonique](#7-back-office-et-centrale-téléphonique)
8. [Règles métier](#8-règles-métier)
9. [Stack technique](#9-stack-technique)
10. [Architecture et repository](#10-architecture-et-repository)
11. [Modèle de données](#11-modèle-de-données)
12. [API et temps réel](#12-api-et-temps-réel)
13. [Sécurité et conformité](#13-sécurité-et-conformité)
14. [Exigences non fonctionnelles](#14-exigences-non-fonctionnelles)
15. [Mode démonstration](#15-mode-démonstration)
16. [Roadmap et livrables](#16-roadmap-et-livrables)
17. [Recette et tests](#17-recette-et-tests)
18. [Points à arbitrer](#18-points-à-arbitrer)

---

## 1. Présentation et objectifs

### 1.1. Concept

Cab Manager est une plateforme de mobilité urbaine destinée aux coopératives de chauffeurs de taxi indépendants. Elle combine une expérience de réservation comparable à celle des grandes applications de ride-hailing (Uber, Bolt) avec les principes de gouvernance, d'équité et de transparence financière propres au modèle coopératif.

La plateforme doit permettre à une coopérative de disposer de sa propre infrastructure numérique, sans dépendre d'un opérateur de réservation tiers. Il ne s'agit pas de reproduire l'identité visuelle, les ressources propriétaires ou les règles tarifaires d'Uber.

### 1.2. Objectifs

- Simplifier la réservation immédiate et programmée de taxis.
- Optimiser l'attribution des courses et réduire les kilomètres à vide.
- Garantir une expérience passager moderne, accessible et sécurisée.
- Fournir aux chauffeurs des outils opérationnels et financiers transparents.
- Préserver les canaux traditionnels de réservation, notamment le téléphone.
- Permettre à la coopérative de gérer sa flotte, ses membres, ses finances et sa qualité de service.
- Anticiper une commercialisation en SaaS multi-coopératives et en marque blanche.
- Constituer un démonstrateur portfolio crédible et utilisable depuis un navigateur.

### 1.3. Utilisateurs et rôles

| Rôle | Interface | Responsabilité |
|---|---|---|
| Passager | Cab Passenger | Réserver, suivre, payer et évaluer une course |
| Chauffeur | Cab Driver | Gérer sa disponibilité, ses courses et ses revenus |
| Opérateur | Cab Administration | Réservations téléphoniques, dispatch et suivi opérationnel |
| Gestionnaire | Cab Administration | Flotte, adhérents, justificatifs et zones |
| Comptable | Cab Administration | Rapprochements, écritures et reversements |
| Administrateur coopérative | Cab Administration | Configuration, permissions et pilotage |
| Super-administrateur SaaS | Interface restreinte | Gestion des organisations et exploitation technique |

## 2. Périmètre et priorités

| Composant | Support | Description |
|---|---|---|
| Cab Passenger | iOS, Android, Web | Application de réservation passager |
| Cab Driver | iOS, Android | Application opérationnelle chauffeur ; consultation web facultative |
| Cab Administration | Web responsive | Back-office, centrale de réservation et gestion de la coopérative |
| Cab API | Serveur | API métier, dispatch, paiements et événements temps réel |
| Cab Demo | Web | Démonstration isolée sans trajet ni paiement réel |

**Priorités :** P0 = indispensable au MVP ; P1 = extension du pilote ; P2 = évolution avancée. Une fonctionnalité P0 nécessitant un prestataire externe peut être simulée dans le démonstrateur, mais doit être réellement intégrée et validée avant exploitation commerciale.

- Langues initiales : français, anglais.
- Devise : EUR ; montants stockés en centimes entiers.
- Dates : stockage UTC, affichage dans le fuseau local (Europe/Paris par défaut).
- Les règles de tarification, de zone et de disponibilité sont configurables par coopérative.

## 3. Identité visuelle et expérience utilisateur

### 3.1. Direction artistique proposée

| Token | Valeur | Usage |
|---|---|---|
| `color.primary` | `#101114` | Anthracite, actions principales |
| `color.background` | `#FFFFFF` | Fond clair |
| `color.surface` | `#F3F4F6` | Surfaces secondaires |
| `color.accent` | `#F5C542` | Accent taxi |
| `color.success` | `#16A34A` | Confirmation et disponibilité |
| `font.family` | Inter | Typographie principale |

Interface premium, minimaliste, responsive, avec carte interactive, bottom sheets, animations fluides, retours haptiques, squelettes de chargement, états vides et mode sombre. Le design doit rester propre à Cab Manager.

Respecter les contrastes, la taille dynamique des textes, les lecteurs d'écran, les zones tactiles confortables et les préférences de réduction des animations. Ne pas communiquer un état uniquement par sa couleur.

### 3.2. Navigation

- Passager : Accueil, Services, Activité, Compte.
- Chauffeur : Activité, Courses, Revenus, Compte.
- Administration : navigation latérale, recherche, filtres, raccourcis et alertes.

### 3.3. Rendus automobiles 3D — exigence centrale

La sélection d'un véhicule doit afficher une illustration automobile photoréaliste, dans l'esprit des cartes de catégories de véhicules des grandes applications de mobilité.

| Catégorie | Représentation | Capacité indicative |
|---|---|---|
| Cab Standard | Berline urbaine avec lumineux TAXI | 4 passagers |
| Cab Comfort | Berline spacieuse | 4 passagers |
| Cab Electric | Véhicule électrique | Selon véhicule |
| Cab XL | Monospace ou van | 6 à 7 passagers |
| Cab Access | Véhicule adapté au transport de personnes à mobilité réduite | Selon aménagement |
| Cab Family | Véhicule équipé selon les besoins enfant | Selon véhicule |
| Cab Pet | Véhicule acceptant les animaux | Selon véhicule |

Les catégories sont des filtres de capacité, d'équipement et de disponibilité ; elles ne justifient pas automatiquement un supplément tarifaire.

**Spécifications graphiques :**

- Rendu 3D réaliste, matériaux crédibles, lumineux TAXI, éclairage studio et ombre douce.
- Angle trois-quarts avant homogène, orientation et cadrage cohérents entre tous les véhicules.
- Fond transparent, compatibilité avec les modes clair et sombre.
- Ressources originales ou sous licence compatible ; aucune réutilisation d'assets propriétaires d'Uber.
- Images WebP avec transparence, PNG en repli si nécessaire, résolutions adaptées à la densité d'écran.
- Budget indicatif : 200 Ko par image de catégorie optimisée ; ajustable selon qualité et mesure réelle.
- Afficher le modèle et la couleur réels après attribution lorsque l'asset correspondant existe ; sinon, indiquer clairement que l'illustration est générique.
- Animation légère de transition entre catégories, désactivable via les préférences d'accessibilité.
- Icônes de véhicules vues du dessus sur la carte, distinctes des illustrations de sélection ; rotation selon le cap GPS.

**Implémentation :** Blender pour la production des rendus, `expo-image` pour leur diffusion et leur cache, Reanimated pour les transitions. Les modèles GLB/glTF et une vue interactive à 360° constituent une extension P2, après preuve de compatibilité Three.js / React Three Fiber / Expo GL sur les plateformes cibles. Le MVP privilégie les rendus pré-calculés afin de limiter les coûts GPU et les temps de chargement.

**Livrables graphiques attendus :**

```text
packages/vehicle-assets/
  renders/
    standard.webp
    comfort.webp
    electric.webp
    xl.webp
    access.webp
    family.webp
    pet.webp
  map-icons/
    taxi-top.webp
  manifest.json
  LICENSES.md
```

Le manifeste associe catégorie, modèle éventuel, couleur, dimensions, chemin et droits d'utilisation. Les images doivent être produites séparément : ce document ne fournit pas les assets eux-mêmes.

## 4. Application passager

### 4.1. Compte et authentification

| ID | Exigence | Priorité |
|---|---|---|
| PAS-01 | Inscription par e-mail ou téléphone, vérification OTP selon le parcours | P0 |
| PAS-02 | Connexion, déconnexion, récupération de compte | P0 |
| PAS-03 | Modification du profil, langue, coordonnées et préférences | P0 |
| PAS-04 | Connexion Apple et Google, biométrie locale | P1 |
| PAS-05 | Suppression de compte et demande d'export des données | P0 |
| PAS-06 | Gestion des appareils et sessions actives | P1 |

### 4.2. Accueil et recherche

| ID | Exigence | Priorité |
|---|---|---|
| PAS-07 | Carte interactive avec position du passager après autorisation | P0 |
| PAS-08 | Affichage indicatif et non identifiant des taxis disponibles | P0 |
| PAS-09 | Recherche d'adresses avec autocomplétion et sélection sur carte | P0 |
| PAS-10 | Adresses favorites (domicile, travail, autres) et historique | P1 |
| PAS-11 | Informations de la coopérative et zone desservie | P0 |
| PAS-12 | Réservation immédiate ou programmée | P0 |

Le refus de géolocalisation ne doit pas bloquer la réservation : la saisie manuelle d'une adresse reste disponible.

### 4.3. Parcours de réservation

1. Renseigner ou confirmer le point de prise en charge.
2. Rechercher la destination et, si nécessaire, ajouter des arrêts.
3. Calculer l'itinéraire, une durée et une estimation tarifaire indicative.
4. Présenter les catégories compatibles : rendu 3D, capacité, équipement, attente et estimation.
5. Sélectionner la catégorie, le nombre de passagers, les besoins particuliers et les instructions de prise en charge.
6. Choisir le paiement et confirmer après affichage des conditions.
7. Créer une réservation idempotente et rechercher un chauffeur.
8. Confirmer l'attribution et afficher le suivi en temps réel.

| ID | Exigence | Priorité |
|---|---|---|
| PAS-13 | Estimation du trajet, de la durée et du tarif | P0 |
| PAS-14 | Sélection de catégorie avec illustrations 3D | P0 |
| PAS-15 | Instructions de prise en charge et nombre de passagers | P0 |
| PAS-16 | Recherche, attribution, échec explicite et nouvelle tentative | P0 |
| PAS-17 | Annulation selon les conditions applicables | P0 |
| PAS-18 | Réservation pour un tiers et gestion de plusieurs arrêts | P1 |
| PAS-19 | Modification de destination avec confirmation chauffeur | P1 |
| PAS-20 | Courses récurrentes et préférences de véhicule | P1 |

Une réservation programmée ne doit pas être présentée comme garantie tant que les règles opérationnelles de confirmation ne sont pas satisfaites.

### 4.4. Suivi de course et sécurité

- Position du taxi actualisée, marqueur animé et orienté, itinéraire et heure estimée d'arrivée.
- État explicite de la connexion ; afficher l'heure de la dernière position connue lorsque le suivi devient obsolète.
- Nom, photo professionnelle autorisée, évaluation, véhicule, couleur et immatriculation après attribution.
- Code PIN de prise en charge, validé côté serveur ; solution de secours opérateur journalisée.
- Messagerie prédéfinie et appel avec masquage du numéro si le prestataire le permet.
- Partage du trajet par lien temporaire, révocable et limité aux informations nécessaires.
- Accès rapide aux services d'urgence et au support ; aucune promesse de surveillance humaine permanente sans dispositif réel.
- Notifications lors de l'attribution, de l'arrivée, du début et de la fin de course, et en cas d'annulation.

Priorité P0 : suivi GPS, états, identité chauffeur, PIN et notifications. P1 : messagerie enrichie et contacts de confiance. P2 : détection d'anomalies de trajet avec confirmation utilisateur.

### 4.5. Paiement, justificatifs et historique

- Carte bancaire via prestataire de paiement, Apple Pay / Google Pay selon compatibilité, paiement directement au chauffeur.
- Préautorisation éventuelle, encaissement du montant final autorisé, gestion des écarts et des échecs.
- Pourboires facultatifs, promotions juridiquement compatibles et remboursements.
- Historique des courses et transactions, justificatifs téléchargeables, profils personnel et professionnel.
- Recommander un trajet déjà effectué, évaluer la prestation, signaler un incident ou un objet perdu.
- Cab Impact : répartition financière réelle du montant payé en ligne lorsque les données et le modèle juridique le permettent.

P0 : moyens de paiement de base, historique, justificatif, échec et remboursement administratif. P1 : portefeuilles mobiles, pourboires, évaluations, profil professionnel et transparence financière.

## 5. Application chauffeur

### 5.1. Onboarding professionnel

Le chauffeur ne reçoit aucune course tant que son dossier et son véhicule ne sont pas validés par la coopérative.

| Document / donnée | Traitement |
|---|---|
| Identité et permis de conduire | Vérification et accès restreint |
| Carte professionnelle de taxi | Vérification, date d'expiration |
| Autorisation de stationnement applicable | Vérification et zone d'activité |
| Assurance professionnelle | Vérification et alertes d'expiration |
| Carte grise et photos du véhicule | Association au véhicule |
| Justificatif d'entreprise | Vérification selon statut |
| Coordonnées bancaires | Validation par le prestataire adapté |
| Équipements et capacité | Déclaration et validation |

Alertes avant expiration, état du dossier (incomplet, en vérification, validé, suspendu) et blocage des nouvelles attributions en cas de non-conformité critique. Les documents sensibles ne doivent pas être visibles des passagers.

### 5.2. Tableau de bord chauffeur

- Statut en ligne, hors ligne, en pause, occupé.
- Chiffre d'affaires, courses terminées, temps disponible, temps en course et évaluations.
- Prochaines réservations et alertes de conformité.
- Indicateurs d'équité Cab Fair et explications intelligibles sur les règles de répartition.
- Historique filtrable, export CSV et PDF des relevés.

### 5.3. Dispatch et gestion d'une course

| ID | Exigence | Priorité |
|---|---|---|
| DRV-01 | Basculer sa disponibilité | P0 |
| DRV-02 | Recevoir une offre avec délai de réponse configurable | P0 |
| DRV-03 | Consulter prise en charge, durée et estimation selon politique de la coopérative | P0 |
| DRV-04 | Accepter ou refuser sans double attribution | P0 |
| DRV-05 | Naviguer jusqu'au passager (Waze, Google Maps, Apple Plans selon plateforme) | P0 |
| DRV-06 | Déclarer son arrivée, vérifier le PIN et démarrer la course | P0 |
| DRV-07 | Terminer la course et saisir le montant final selon les règles applicables | P0 |
| DRV-08 | Déclarer un incident, une absence passager ou une annulation | P0 |
| DRV-09 | Suivi GPS natif en arrière-plan pendant les périodes autorisées | P0 |
| DRV-10 | Gestion des réservations programmées et des préférences | P1 |
| DRV-11 | File de station et optimisation des retours | P1/P2 |

L'interface doit limiter les interactions pendant la conduite. Les actions nécessitant une attention soutenue sont réservées à l'arrêt.

### 5.4. Revenus et coopérative

Afficher séparément le chiffre d'affaires brut, les frais de paiement, les cotisations, commissions éventuelles, pourboires, remboursements, montants dus, virements en cours et versements reçus. Ne pas confondre chiffre d'affaires, montant reversé et revenu net fiscal.

Permettre la consultation des règles de la coopérative, des décisions, des annonces et, en P2, des consultations ou votes internes.

## 6. Fonctionnalités différenciantes

| Module | Description | Priorité |
|---|---|---|
| Cab Fair | Dispatch équitable et explicable | P0 |
| Cab Safe | PIN, partage de trajet, support et gestion d'incidents | P0/P2 |
| Cab Impact | Transparence des recettes et de leur répartition | P1 |
| Cab Station | Stations officielles, disponibilité indicative, file numérique si autorisée | P1 |
| Cab Routine | Réservations récurrentes avec gestion des exceptions | P1 |
| Cab Family | Réservation et suivi pour un proche autorisé | P1 |
| Cab Green | Filtre électrique et indicateurs environnementaux méthodologiquement documentés | P1 |
| Cab Return | Courses compatibles avec un trajet de retour souhaité | P2 |
| Cab Pulse | Prévision de demande à partir de données agrégées et événements | P2 |
| Cab Democracy | Propositions, consultations, décisions et gouvernance coopérative | P2 |
| Cab Connect | Association à un train ou vol, ajustement proposé si retard | P2 |

### 6.1. Cab Fair — répartition équitable

**Filtrage obligatoire :** chauffeur validé, disponible, position récente, zone autorisée, capacité et équipements compatibles, absence d'autre course incompatible. Les réservations programmées et règles de station applicables sont prises en compte.

**Score proposé :**

```text
score = 0.40 × proximité_et_ETA
      + 0.25 × attente_sans_course
      + 0.25 × équilibrage_activité_récente
      + 0.10 × optimisation_déplacements
```

Chaque composante est normalisée sur 0 à 100. Le score de proximité décroît avec le temps d'approche ; l'attente et l'équilibrage favorisent les chauffeurs sous-servis, rapportés au temps effectivement disponible. Le dernier critère peut intégrer les kilomètres à vide, sans compromettre l'attente maximale du client.

| Chauffeur | Proximité | Attente | Équilibrage | Optimisation | Score |
|---|---:|---:|---:|---:|---:|
| A | 95 | 20 | 30 | 85 | 59,00 |
| B | 75 | 95 | 90 | 90 | 85,25 |
| C | 65 | 70 | 50 | 95 | 65,50 |

Dans cet exemple, B est prioritaire malgré une distance supérieure à A. Les données sont fictives et les pondérations sont des valeurs initiales à valider.

- Limite de temps d'approche configurable, appliquée avant le classement.
- Départage déterministe en cas d'égalité (ancienneté d'attente puis identifiant stable ou règle de rotation documentée).
- Offre temporaire, expiration, nouvelle proposition, élargissement de zone autorisée si nécessaire.
- Acceptation atomique en base de données ; une seule attribution par course et un seul engagement immédiat incompatible par chauffeur.
- Versionner les politiques, conserver les motifs de décision et permettre la contestation via le support.
- Ne pas utiliser de critères discriminatoires ni de pénalités opaques. Toute règle liée aux refus doit faire l'objet d'un arbitrage coopératif.
- Mesurer la dispersion des courses par heure de disponibilité, l'attente passager, les kilomètres à vide et le taux de courses non attribuées.

### 6.2. Autres règles des modules innovants

- **Cab Station :** pas de file virtuelle prioritaire si elle contredit les règles locales ; présence et disponibilité indicatives.
- **Cab Routine :** série de réservations, exceptions, annulation d'une occurrence ou de la série ; confirmation selon capacité réelle.
- **Cab Family :** consentement et droits de suivi limités ; règles spécifiques pour les mineurs ou personnes nécessitant un accompagnement.
- **Cab Return :** préférence facultative du chauffeur, sans priorité absolue sur Cab Fair ni sur les contraintes de service.
- **Cab Pulse :** prévisions non garanties, affichage de confiance et suivi des erreurs ; pas de hausse tarifaire dynamique.
- **Cab Democracy :** votes consultatifs par défaut ; vote statutaire uniquement après validation juridique, identité, secret éventuel et audit appropriés.
- **Cab Connect :** retard détecté → proposition d'ajustement → confirmation selon disponibilité ; aucun changement silencieux.

## 7. Back-office et centrale téléphonique

### 7.1. Modules

| Module | Fonctionnalités | Priorité |
|---|---|---|
| Dashboard | Courses, recettes, attente, disponibilité et alertes | P0 |
| Chauffeurs | Dossiers, validation, suspension et expiration | P0 |
| Véhicules | Flotte, catégories, équipements, maintenance | P0 |
| Passagers | Comptes, historique et support | P0 |
| Courses | Suivi, historique, annulation et exceptions | P0 |
| Dispatch | Attribution automatique et manuelle auditée | P0 |
| Comptabilité | Transactions, rapprochement, reversements et exports | P0 |
| Coopérative | Membres, cotisations et règles | P0/P1 |
| Tarification | Règles versionnées, dates d'effet et zones | P0 |
| Cartographie | Zones, stations et carte opérationnelle | P0/P1 |
| Support | Tickets, incidents et objets perdus | P0 |
| Sécurité | Permissions, audit et alertes | P0 |
| Configuration | Identité, paramètres et intégrations | P0 |
| Marketing | Promotions et fidélisation conformes | P1 |
| Statistiques | Rapports détaillés et indicateurs d'équité | P1 |
| Gouvernance | Consultations et décisions | P2 |

### 7.2. Centrale de réservation téléphonique

L'opérateur peut créer une réservation sans compte mobile passager, rechercher une adresse, préciser les besoins, sélectionner un moyen de paiement autorisé, attribuer une course et envoyer une confirmation SMS. Les modifications et attributions manuelles sont historisées avec motif et identité de l'opérateur. Les réservations téléphoniques participent aux mêmes règles de disponibilité que les réservations mobiles.

### 7.3. Multi-coopératives

Prévoir une architecture multi-tenant dès le modèle de données : organisations, membres, flotte, zones, règles, branding, comptabilité, autorisations et statistiques isolés. Le rattachement d'un passager à plusieurs organisations est un choix produit à valider. Aucun accès inter-tenant ne doit être possible par manipulation d'un identifiant.

## 8. Règles métier

### 8.1. Cycle de vie des réservations et courses

```mermaid
stateDiagram-v2
    [*] --> REQUESTED
    REQUESTED --> SCHEDULED: réservation future
    REQUESTED --> SEARCHING: immédiate
    SCHEDULED --> SEARCHING: fenêtre de dispatch
    SEARCHING --> ACCEPTED: attribution atomique
    SEARCHING --> NO_DRIVER: délai dépassé
    SEARCHING --> CANCELLED
    SCHEDULED --> CANCELLED
    ACCEPTED --> DRIVER_EN_ROUTE
    DRIVER_EN_ROUTE --> DRIVER_ARRIVED
    DRIVER_ARRIVED --> IN_PROGRESS: PIN ou exception auditée
    IN_PROGRESS --> COMPLETED
    IN_PROGRESS --> INTERRUPTED: incident
    ACCEPTED --> CANCELLED
    DRIVER_EN_ROUTE --> CANCELLED
    DRIVER_ARRIVED --> CANCELLED
    DRIVER_ARRIVED --> NO_SHOW
    COMPLETED --> [*]
    CANCELLED --> [*]
    NO_DRIVER --> [*]
    NO_SHOW --> [*]
    INTERRUPTED --> [*]
```

Le serveur valide chaque transition et conserve l'historique. Une réattribution éventuelle crée une nouvelle tentative de dispatch sans effacer l'historique. Les statuts financiers sont indépendants des statuts opérationnels.

### 8.2. Tarification taxi

Le produit cible les taxis réglementés en France, et non uniquement les VTC. Le système doit distinguer l'estimation avant réservation du prix final légalement applicable. Les paramètres tarifaires sont versionnés par zone et date d'effet ; prise en charge, distance, temps, suppléments et forfaits ne sont appliqués que lorsqu'ils sont autorisés.

Le logiciel ne doit pas remplacer arbitrairement un taximètre réglementaire, ni instaurer une tarification dynamique liée à la demande. Les intégrations avec un taximètre ou une centrale existante, les conditions d'annulation, les promotions et les justificatifs nécessitent une validation locale avant production.

### 8.3. Paiements et comptabilité

- Définir les responsabilités contractuelles du chauffeur, de la coopérative et de la plateforme avant intégration des paiements réels.
- Utiliser Stripe Connect ou un prestataire équivalent adapté au modèle d'encaissement et de reversement validé.
- États séparés : `PENDING`, `AUTHORIZED`, `CAPTURED`, `FAILED`, `REFUNDED`, `PARTIALLY_REFUNDED`, `CANCELLED` ; adapter au prestataire.
- Webhooks signés, dédupliqués et rapprochés avec les écritures internes.
- Encaissement et remboursement idempotents ; aucune duplication liée à une reconnexion.
- Journal financier append-only avec écritures correctives plutôt que modification silencieuse du passé.
- Paiement en espèces ou terminal chauffeur marqué comme externe, sans simuler un encaissement plateforme.

### 8.4. Fonctionnement dégradé

Les applications présentent les données en cache avec un état explicite de fraîcheur. Les actions non critiques peuvent être mises en file d'attente et rejouées après reconnexion avec clé d'idempotence. Une nouvelle réservation, une acceptation, un paiement ou une transition critique ne peut être présentée comme confirmée sans validation serveur. En cas de panne, l'opérateur dispose d'une procédure de continuité documentée.

## 9. Stack technique

### 9.1. Socle multiplateforme — stack imposée

- **Expo (React Native) avec TypeScript en mode strict.** Une base de code par application, partagée entre iOS, Android et Web autant que les capacités natives le permettent.
- **Expo Router** pour la navigation par fichiers, les routes et les deep links.
- **react-native-web**, inclus dans l'écosystème Expo, pour le rendu navigateur.
- **pnpm Workspaces** et **Turborepo** pour mutualiser les composants, types, schémas et clients API du monorepo.
- Versions des dépendances verrouillées dans le lockfile ; compatibilité vérifiée avec le SDK Expo retenu.

### 9.2. Interface

| Technologie | Usage |
|---|---|
| React Native | Composants et écrans |
| StyleSheet et design tokens | Couleurs, espacements, typographie et styles natifs |
| `lucide-react-native` | Icônes |
| React Native Reanimated | Animations |
| React Native Gesture Handler | Gestes |
| Gorhom Bottom Sheet | Panneaux de réservation sur mobile, alternative web si nécessaire |
| `expo-image` | Rendus 3D pré-calculés, cache et chargement d'images |
| `expo-haptics` | Retours haptiques |
| React Hook Form | Formulaires |

### 9.3. Données côté client

- **TanStack Query** : appels API, cache, invalidation, rafraîchissement et nouvelles tentatives contrôlées.
- **Zustand** : état local de l'application ; éviter de dupliquer les données serveur dans les stores.
- **expo-sqlite**, ou **MMKV** : stockage local et file d'attente hors connexion. Privilégier SQLite pour les opérations structurées ; MMKV nécessite de vérifier les contraintes natives du build retenu.
- **IndexedDB** : alternative web pour les données persistantes non sensibles, derrière une abstraction commune.
- **Zod** : validation des entrées et des réponses API, schémas partagés entre applications et backend.
- **Socket.IO Client** : événements temps réel, reconnexion et resynchronisation.

### 9.4. Fonctions natives Expo

| Module | Usage |
|---|---|
| `expo-secure-store` | Sessions et jetons sur mobile |
| `expo-notifications` | Notifications push mobiles |
| `expo-camera` | Photos et justificatifs |
| `expo-image-picker` | Import de photos |
| `expo-location` | Géolocalisation |
| `expo-task-manager` | Tâches de localisation en arrière-plan |
| `expo-local-authentication` | Biométrie locale |
| `expo-linking` | Liens profonds |
| `expo-file-system` | Gestion de fichiers |
| `expo-sharing` | Partage de justificatifs |

Sur le web, les sessions utilisent des cookies `HttpOnly`, `Secure`, avec une politique `SameSite` adaptée et protection CSRF lorsque nécessaire. Ne pas conserver les jetons sensibles dans le stockage local du navigateur.

### 9.5. Backend et persistance — proposition complémentaire

| Technologie | Usage |
|---|---|
| Node.js + NestJS + TypeScript strict | Backend modulaire |
| REST + OpenAPI / Swagger | Contrats et documentation de l'API |
| Socket.IO | Événements temps réel |
| PostgreSQL | Base relationnelle principale |
| PostGIS | Proximité, zones et requêtes géospatiales |
| Prisma | ORM, complété par des requêtes SQL géospatiales paramétrées |
| Redis | Cache, présence, positions récentes et données temporaires |
| BullMQ | Dispatch différé, notifications et tâches asynchrones |
| Stockage S3 compatible | Documents privés et ressources graphiques |

Architecture initiale : **monolithe modulaire**. Éviter les microservices avant qu'un besoin de mise à l'échelle indépendante soit démontré. Les tâches différées s'exécutent dans un processus worker si nécessaire ; les opérations critiques restent transactionnelles dans PostgreSQL.

### 9.6. Cartographie et navigation

- Mapbox Maps SDK via un binding React Native compatible avec Expo ; development build natif nécessaire selon intégration.
- Mapbox GL JS sur le web via une implémentation spécifique.
- Mapbox Search / Geocoding pour les adresses.
- Mapbox Directions pour les itinéraires et Matrix pour les temps d'approche des chauffeurs.
- PostGIS pour le filtrage géospatial ; Redis pour les positions récentes.
- Abstraction `MapProvider` pour limiter le couplage à un prestataire.
- Liens vers Waze, Google Maps et Apple Plans pour la navigation chauffeur.
- Restrictions de clés, quotas, coûts, attribution cartographique et droits de mise en cache à valider.

### 9.7. Paiements et communications

| Technologie | Usage |
|---|---|
| Stripe Connect | Encaissement et reversement selon modèle contractuel validé |
| Stripe PaymentSheet | Paiement mobile |
| Stripe.js | Paiement web |
| Expo Push Service | Notifications mobiles |
| Web Push | Notifications navigateur avec service worker, si supporté |
| Twilio ou Brevo | SMS transactionnels |
| Resend ou Brevo | E-mails transactionnels |

Le choix définitif des prestataires SMS/e-mail dépend des coûts, des volumes, des exigences de confidentialité et des zones couvertes. Le démonstrateur peut utiliser des adaptateurs simulés.

### 9.8. Compilation et publication

- **EAS Build** compile iOS et Android dans le cloud. Aucun Xcode ni SDK Android local n'est requis pour produire ces builds. Le développement natif et certaines formes de débogage local peuvent toutefois nécessiter des outils ou appareils supplémentaires.
- **EAS Submit** envoie les builds vers App Store Connect et Google Play Console ; la publication reste soumise à leurs procédures et validations.
- **EAS Update** distribue les modifications JavaScript et assets compatibles avec le runtime natif, dans le respect des règles des stores. Une modification native impose un nouveau build.
- **TestFlight** et **Google Play Internal Testing** pour les tests avant mise en production.
- Profils EAS `development`, `preview`, `production`, variables et identifiants distincts.
- **GitHub Actions** pour lint, vérification de types, tests et déclenchement contrôlé des builds.

**Prérequis :** compte Apple Developer (abonnement annuel), compte Google Play Console (frais d'inscription uniques), compte Expo (offre gratuite permettant de démarrer, quotas à vérifier), certificats et permissions de publication.

### 9.9. Version web

```bash
npx expo export --platform web
```

Configurer `web.output` et les routes selon le mode d'export retenu. Déployer l'export sur un hébergement statique compatible avec le routage ; le backend reste un service distinct. La version web passager doit être accessible seule ou intégrable à une page de présentation dans un cadre de smartphone, sous réserve des règles CSP, des cookies et des permissions navigateur.

| Fonction | iOS | Android | Web |
|---|:---:|:---:|:---:|
| Réservation, historique | Oui | Oui | Oui |
| Cartographie et suivi du taxi | Oui | Oui | Oui |
| Paiement | Oui | Oui | Oui, intégration dédiée |
| Illustrations automobiles 3D | Oui | Oui | Oui |
| GPS au premier plan | Oui | Oui | Oui, permission |
| GPS chauffeur en arrière-plan | Oui, sous conditions | Oui, sous conditions | Non fiable |
| Notifications push | Oui | Oui | Web Push selon navigateur et installation |
| Biométrie | Oui | Oui | Alternative WebAuthn éventuelle |
| Retours haptiques | Selon matériel | Selon matériel | Limités |
| Stockage hors ligne | Oui | Oui | Adaptation IndexedDB |
| Caméra et import | Oui | Oui | Selon navigateur |
| Bluetooth | Selon besoin natif | Selon besoin natif | Limité, hors MVP |
| Back-office | Consultation possible | Consultation possible | Support prioritaire |

La version web chauffeur ne remplace pas l'application native opérationnelle. Sur iOS, les notifications web sont notamment soumises aux conditions du système et des applications web installées. La localisation en arrière-plan nécessite des permissions et des tests sur de vrais appareils.

### 9.10. Infrastructure et DevOps

| Technologie | Usage |
|---|---|
| Docker et Docker Compose | Conteneurisation et développement local |
| GitHub Actions | CI/CD |
| Traefik | Reverse proxy et TLS |
| Terraform | Infrastructure as Code selon hébergement |
| Kubernetes + ArgoCD | Déploiement évolutif optionnel et GitOps |
| SonarQube | Analyse de qualité du code |
| Prometheus + Grafana | Métriques et monitoring |
| Sentry | Suivi des erreurs, données sensibles filtrées |
| OpenTelemetry | Traces et corrélation des requêtes |

Environnements séparés : développement, démonstration, préproduction, production. Secrets hors du repository, accès minimaux, sauvegardes testées, procédure de rollback. Docker Compose ou une plateforme conteneurisée managée est suffisant pour un premier pilote ; Kubernetes n'est pas obligatoire.

### 9.11. Qualité logicielle

| Outil | Usage |
|---|---|
| ESLint et Prettier | Lint et formatage |
| TypeScript strict | Vérification de types |
| Jest + React Native Testing Library | Tests unitaires et d'écrans |
| Supertest | Intégration API |
| Maestro | Tests de bout en bout mobiles sur simulateur/appareil compatible |
| Playwright | Parcours de bout en bout web |
| k6 | Tests de charge |
| Dependabot | Suivi des dépendances |
| SonarQube | Analyse statique et suivi qualité |

La CI exécute `lint`, `typecheck`, `test`, les tests d'intégration, les contrôles de sécurité et la compilation. Les builds EAS de distribution ne sont déclenchés que selon les règles de branche et de release.

### 9.12. Alternatives écartées

- **Capacitor :** pertinent pour réutiliser une application web existante, mais moins adapté au choix d'une expérience React Native native-first.
- **Flutter :** option viable ; écartée pour privilégier la mutualisation TypeScript avec le backend et les composants web, et l'intégration de la démo dans un site. La taille et les performances réelles dépendent du projet.
- **Swift + Kotlin :** deux bases de code natives à maintenir.
- **Microservices immédiats :** complexité de déploiement, de cohérence et de diagnostic excessive pour le MVP.

## 10. Architecture et repository

### 10.1. Architecture logique

```mermaid
flowchart TD
    P[Cab Passenger - Expo] --> API[NestJS API]
    D[Cab Driver - Expo] --> API
    A[Cab Administration - Web] --> API
    API --> AUTH[Auth et RBAC]
    API --> BOOK[Bookings et rides]
    API --> DISPATCH[Cab Fair et tracking]
    API --> FIN[Tarification et paiements]
    API --> NOTIF[Notifications]
    BOOK --> DB[(PostgreSQL / PostGIS)]
    AUTH --> DB
    DISPATCH --> DB
    DISPATCH --> REDIS[(Redis / BullMQ)]
    FIN --> DB
    API --> S3[(Stockage S3)]
    DISPATCH --> MAP[Mapbox]
    FIN --> STRIPE[Stripe Connect]
    NOTIF --> PUSH[Push / SMS / Email]
```

### 10.2. Arborescence proposée

```text
cab-manager/
├── apps/
│   ├── passenger/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── stores/
│   │   └── app.config.ts
│   ├── driver/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── stores/
│   │   └── app.config.ts
│   ├── admin/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   └── services/
│   └── api/
│       ├── src/
│       │   ├── auth/
│       │   ├── users/
│       │   ├── cooperatives/
│       │   ├── drivers/
│       │   ├── vehicles/
│       │   ├── bookings/
│       │   ├── rides/
│       │   ├── dispatch/
│       │   ├── tracking/
│       │   ├── pricing/
│       │   ├── payments/
│       │   ├── notifications/
│       │   ├── analytics/
│       │   ├── governance/
│       │   └── support/
│       └── test/
├── packages/
│   ├── ui/
│   ├── design-tokens/
│   ├── types/
│   ├── schemas/
│   ├── api-client/
│   ├── database/
│   ├── config/
│   ├── utils/
│   └── vehicle-assets/
├── infrastructure/
│   ├── docker/
│   ├── kubernetes/
│   ├── argocd/
│   └── terraform/
├── docs/
│   ├── architecture/
│   ├── specifications/
│   ├── api/
│   └── security/
├── .github/workflows/
├── docker-compose.yml
├── pnpm-workspace.yaml
├── turbo.json
├── package.json
├── .env.example
├── README.md
└── LICENSE
```

### 10.3. Conventions

- TypeScript strict dans chaque workspace, imports publics des packages, dépendances directionnelles sans cycles.
- Contrats API versionnés ; les interfaces natives et web incompatibles utilisent des adaptateurs spécifiques à la plateforme.
- Migrations de base de données reproductibles, jeux de données fictifs déterministes et commandes documentées.
- README en anglais recommandé ; documentation fonctionnelle en français.
- Aucun secret, document chauffeur réel ou donnée personnelle dans Git ou les fixtures.

## 11. Modèle de données

| Entité | Principaux attributs / rôle |
|---|---|
| `User` | Identifiant, coordonnées vérifiées, statut |
| `Session` | Sessions et révocation |
| `Passenger` | Profil et préférences |
| `Cooperative` | Organisation, branding, configuration |
| `Membership` | Utilisateur, coopérative, rôle, statut |
| `Driver` | Profil professionnel, conformité |
| `Vehicle` | Immatriculation, modèle, couleur, capacité, équipements |
| `VehicleCategory` | Filtres et asset 3D |
| `DriverDocument` | Type, référence privée, expiration, état |
| `DriverLocation` | Coordonnées, cap, précision, date, TTL |
| `DriverAvailability` | Statut, début et fin de disponibilité |
| `Station` | Point géographique, règles locales |
| `ServiceZone` | Polygone et paramètres de service |
| `Booking` | Passager, canal, origine, destination, créneau, état |
| `Ride` | Réservation, chauffeur, véhicule, état, dates et montant final |
| `RideStop` | Étape ordonnée |
| `RideStatusHistory` | Transition, auteur, date et motif |
| `DispatchOffer` | Chauffeur, réservation, expiration, état |
| `DispatchPolicy` | Pondérations, version et date d'effet |
| `DispatchDecision` | Critères, scores et motifs d'attribution |
| `TariffRule` | Zone, période, règle et provenance |
| `FareEstimate` | Fourchette, hypothèses, date et version |
| `Payment` | Prestataire, montant, devise, statut |
| `LedgerEntry` | Écriture financière immuable |
| `Payout` | Reversement et rapprochement |
| `Invoice` | Justificatif, référence et date |
| `Review` | Note, commentaire, modération |
| `Notification` | Canal, état, référence métier |
| `Promotion` | Conditions et validité |
| `SupportTicket` | Demande, priorité et état |
| `SafetyIncident` | Incident, accès restreint et suivi |
| `GovernanceVote` | Consultation et règles de participation |
| `AuditLog` | Acteur, action, cible, date, motif |

### 11.1. Contraintes

- Identifiants uniques, clés étrangères, index géospatiaux GiST, index sur organisation, état et date.
- Montants en centimes, aucune valeur monétaire en flottant.
- Clés d'idempotence uniques dans le périmètre approprié.
- `cooperativeId` sur les entités organisationnelles, contraintes cohérentes et vérification systématique des accès.
- Transactions et contraintes d'unicité pour l'attribution des courses ; tests de concurrence.
- Positions GPS détaillées à durée de vie limitée ; archivage uniquement justifié par une finalité documentée.
- Conservation de l'historique métier nécessaire sans conservation indéfinie de toutes les données personnelles.

## 12. API et temps réel

### 12.1. Endpoints REST principaux

Préfixe `/api/v1` ; authentification et autorisation par ressource. Liste indicative à finaliser dans OpenAPI.

| Méthode | Route | Fonction |
|---|---|---|
| POST | `/auth/register` | Inscription |
| POST | `/auth/login` | Connexion |
| POST | `/auth/refresh` | Renouvellement de session |
| POST | `/auth/logout` | Révocation |
| GET | `/users/me` | Profil |
| PATCH | `/users/me` | Modification du profil |
| GET | `/vehicle-categories` | Catégories disponibles |
| GET | `/drivers/nearby` | Disponibilité publique approximative |
| POST | `/rides/estimate` | Estimation |
| POST | `/bookings` | Création idempotente |
| GET | `/bookings/:id` | Détail et statut |
| POST | `/bookings/:id/cancel` | Annulation |
| POST | `/drivers/availability` | Disponibilité chauffeur |
| POST | `/drivers/location` | Mise à jour GPS |
| POST | `/dispatch/offers/:id/accept` | Acceptation atomique |
| POST | `/dispatch/offers/:id/decline` | Refus |
| POST | `/rides/:id/arrive` | Arrivée |
| POST | `/rides/:id/start` | Démarrage avec PIN |
| POST | `/rides/:id/complete` | Fin de course |
| POST | `/payments/intent` | Préparation du paiement |
| POST | `/payments/webhook` | Webhook signé du prestataire |
| GET | `/drivers/earnings` | Revenus chauffeur |
| GET | `/admin/analytics` | Indicateurs |
| POST | `/admin/drivers/:id/approve` | Validation professionnelle |
| POST | `/admin/bookings/:id/assign` | Attribution manuelle auditée |
| POST | `/support/tickets` | Demande d'assistance |

Utiliser une convention d'erreur documentée, pagination, validation Zod ou DTO équivalents, contrôle d'accès, quotas et identifiant de corrélation. Les prix et autorisations sont recalculés côté serveur.

### 12.2. Événements WebSocket

```text
driver.location.updated
driver.availability.changed
dispatch.offer.created
dispatch.offer.expired
booking.created
booking.driver_assigned
booking.cancelled
ride.status.updated
ride.driver_arrived
ride.started
ride.completed
payment.succeeded
payment.failed
safety.incident.created
notification.received
```

Chaque événement contient un identifiant, une version de schéma, un horodatage et les références métier strictement nécessaires. Les salons sont autorisés côté serveur par organisation, utilisateur et course. La reconnexion déclenche une resynchronisation par l'API ; les événements obsolètes ou dupliqués ne doivent pas faire régresser l'état affiché.

## 13. Sécurité et conformité

| Domaine | Exigence |
|---|---|
| Authentification | Jetons à durée limitée, rotation et révocation ; OTP protégé contre les abus |
| Autorisation | RBAC, accès au niveau des ressources et isolation multi-tenant |
| Administration | MFA et traçabilité des actions sensibles |
| Transport | HTTPS/TLS, configuration sécurisée |
| Stockage | Chiffrement au repos, accès privé, URLs signées à durée courte |
| Documents | Contrôle d'accès, validation de fichiers, limites de taille et analyse adaptée |
| Paiement | Prestataire spécialisé, aucun stockage direct de données de carte |
| API | Validation, rate limiting, protections contre injections et accès non autorisés |
| Webhooks | Signatures, déduplication et traitement asynchrone fiable |
| Logs | Masquage des secrets et données personnelles |
| Sauvegardes | Chiffrement, rétention définie, tests de restauration |
| RGPD | Finalités, bases légales, minimisation, droits et durées de conservation |
| Géolocalisation | Collecte limitée aux périodes et finalités nécessaires |
| Partage de trajet | Liens temporaires, révocables, non indexables |
| Environnements | Isolation stricte de la démo et de la production |

Avant exploitation réelle : établir les responsabilités de traitement, contrats de sous-traitance, registre, politique de confidentialité, conditions d'utilisation, procédure d'exercice des droits et, si nécessaire, analyse d'impact relative à la protection des données. Déterminer les obligations spécifiques liées à l'activité taxi et à l'intermédiation financière. Ces spécifications ne constituent pas une validation juridique ou réglementaire.

## 14. Exigences non fonctionnelles

Objectifs initiaux à vérifier par tests et adapter à la taille du pilote ; aucune performance n'est actuellement mesurée.

| Indicateur | Cible |
|---|---|
| Disponibilité mensuelle de production | 99,9 % |
| Chargement initial mobile | < 3 s sur appareil et réseau de référence |
| API standard | p95 < 300 ms hors appels externes lents documentés |
| Propagation des événements | < 2 s dans des conditions normales |
| GPS en course | Fréquence adaptative, cible 2 à 5 s lorsque le système le permet |
| Montée en charge initiale | 500 chauffeurs simultanés |
| Accessibilité web | WCAG 2.2 AA comme objectif |
| Isolation des coopératives | Obligatoire |
| Reconnexion et état dégradé | Obligatoires |
| RTO (reprise après incident) | 1 h cible |
| RPO (perte de données maximale) | 15 min cible |

Mesures opérationnelles : taux d'attribution, temps d'approche p50/p95, taux d'annulation, disponibilité GPS, erreurs de paiement, échecs de notifications, taux de crash, consommation des API externes et coûts d'infrastructure.

## 15. Mode démonstration

Le démonstrateur doit être immédiatement utilisable par un prospect depuis un navigateur, sans installation, sans vrai chauffeur et sans paiement réel.

- Comptes fictifs passager, chauffeur et administrateur, accès de démo clairement identifié.
- Ville et flotte simulées ; sélection de catégories avec véritables illustrations 3D originales ou licenciées.
- Recherche, estimation, réservation et dispatch Cab Fair fonctionnels.
- Taxis virtuels se déplaçant automatiquement le long d'un itinéraire, avec cap et ETA simulés.
- Passage des états de course, PIN de test, historique, justificatif et paiement Stripe Test Mode ou simulateur isolé.
- Back-office connecté aux événements, revenus et statistiques fictifs.
- Réinitialisation par session ou espace de démo isolé ; aucune interférence entre visiteurs.
- Pas de vrai SMS, document professionnel, encaissement, appel d'urgence ou géolocalisation chauffeur requis.
- Présentation explicite des données et événements simulés ; aucun résultat fictif présenté comme une exploitation réelle.

**Scénario portfolio principal :** choisir un taxi 3D → réserver → observer Cab Fair → suivre le taxi simulé → démarrer la course → terminer et payer en simulation → consulter l'historique et le back-office.

## 16. Roadmap et livrables

### 16.1. Roadmap indicative

| Phase | Périmètre | Charge cumulée indicative |
|---|---|---:|
| Démonstrateur portfolio | Design system, réservation, assets 3D, GPS simulé, dispatch et administration minimale | 10 à 20 jours-personne |
| MVP technique | Applications, authentification, réservation, dispatch, GPS réel, back-office et paiement de test | 45 à 70 jours-personne |
| Pilote commercial | Intégrations réelles, validation métier, conformité, sécurité, exploitation et stores | 70 à 120 jours-personne |
| Version complète | Fonctionnalités P1/P2 et industrialisation | 120 à 200 jours-personne |

Ces fourchettes sont des hypothèses de cadrage, non un engagement. Elles dépendent de la qualité des assets, des intégrations disponibles, de l'expérience de l'équipe, des tests sur appareils et des validations réglementaires. Le démonstrateur ne doit pas être confondu avec le MVP commercial.

### 16.2. Ordre de réalisation recommandé

1. Initialiser monorepo, Expo Router, design tokens, schémas et CI.
2. Produire les illustrations 3D et les écrans de réservation passager.
3. Mettre en place API, PostgreSQL, données fictives et états de course.
4. Implémenter Cab Fair, concurrence et simulation GPS.
5. Connecter chauffeur et administration au même backend.
6. Ajouter historique, finance simulée et publication web du démonstrateur.
7. Intégrer la géolocalisation native, les notifications et le paiement de test.
8. Finaliser les contrôles d'accès, la résilience, les tests et les builds.
9. Valider le cadre juridique et les prestataires avant activation commerciale.
10. Étendre progressivement aux modules P1/P2.

### 16.3. Livrables attendus

- Repository GitHub complet avec README, licence choisie, instructions de démarrage et `.env.example`.
- Ce cahier des charges et les décisions d'architecture (ADR).
- Design system, maquettes, assets automobiles 3D et registre des licences.
- Applications passager et chauffeur, back-office et API documentée.
- Migrations, fixtures fictives et mode démo web accessible.
- Builds iOS/Android de test et procédures EAS.
- Tests automatisés, rapport de recette, rapports de charge et sécurité.
- Scripts de déploiement, procédures de sauvegarde, restauration et rollback.
- Documentation des paramètres réglementaires et des intégrations validées avant exploitation réelle.

## 17. Recette et tests

### 17.1. Checklist fonctionnelle

- [ ] Un passager peut créer son compte, se connecter et se déconnecter.
- [ ] Le refus de géolocalisation permet toujours de saisir une adresse.
- [ ] Un chauffeur peut soumettre son dossier et être validé par un gestionnaire.
- [ ] Un chauffeur non conforme ne reçoit aucune course.
- [ ] Le passager peut rechercher des adresses et consulter une estimation.
- [ ] Les catégories compatibles présentent des rendus 3D cohérents et optimisés.
- [ ] Une réservation immédiate et une réservation programmée peuvent être créées.
- [ ] Cab Fair filtre et classe les chauffeurs de manière reproductible.
- [ ] Le chauffeur peut accepter ou refuser une offre.
- [ ] Deux chauffeurs ne peuvent jamais obtenir la même course.
- [ ] Une offre expirée ne peut plus être acceptée.
- [ ] L'absence de chauffeur est affichée clairement.
- [ ] Le passager suit le véhicule en temps réel et distingue une position périmée.
- [ ] Le PIN permet de vérifier la prise en charge.
- [ ] Les transitions invalides de statut sont refusées côté API.
- [ ] La course peut être terminée, annulée ou interrompue selon les règles.
- [ ] Le paiement de test fonctionne sans double encaissement.
- [ ] Un webhook répété ne crée pas de deuxième écriture financière.
- [ ] Le chauffeur peut consulter ses recettes et reversements distinctement.
- [ ] Le passager peut consulter son historique et un justificatif.
- [ ] Un opérateur peut créer une réservation téléphonique et l'attribuer.
- [ ] L'administrateur peut suivre les courses de sa coopérative.
- [ ] L'isolation des données entre deux coopératives est démontrée.
- [ ] Une perte de connexion affiche un état dégradé et une resynchronisation correcte.
- [ ] Le mode démonstration fonctionne depuis un navigateur sans paiement réel.
- [ ] Les builds iOS et Android peuvent être compilés via EAS.
- [ ] Les tests automatisés sont exécutés dans GitHub Actions.

### 17.2. Scénarios de test critiques

| ID | Scénario | Résultat attendu |
|---|---|---|
| REC-01 | Deux chauffeurs acceptent simultanément une offre concurrente | Une seule attribution ; réponse explicite pour l'autre |
| REC-02 | Le passager confirme deux fois après une perte réseau | Une seule réservation, même clé d'idempotence |
| REC-03 | Une course est acceptée puis le chauffeur perd le réseau | État conservé côté serveur, position obsolète indiquée, reprise contrôlée |
| REC-04 | Un chauffeur présente un PIN incorrect | Démarrage refusé, tentatives limitées |
| REC-05 | Un webhook de paiement est reçu plusieurs fois ou dans le désordre | Aucun double encaissement ni régression de statut |
| REC-06 | Un utilisateur de la coopérative A requête une course de B | Accès refusé, aucun détail divulgué |
| REC-07 | Le dossier du chauffeur expire | Nouvelles attributions bloquées selon politique |
| REC-08 | Aucun chauffeur compatible n'est disponible | Expiration, notification et alternative sans promesse de disponibilité |
| REC-09 | Le tarif change à une date d'effet | Bonne version tarifaire utilisée et journalisée |
| REC-10 | La localisation est refusée ou désactivée | Alternative manuelle pour le passager, statut adapté pour le chauffeur |
| REC-11 | Un utilisateur tente un paiement réel depuis la démo | Action impossible par isolation de configuration |
| REC-12 | Restauration d'une sauvegarde de préproduction | Restauration documentée, intégrité vérifiée |
| REC-13 | Navigation avec lecteur d'écran et réduction des animations | Parcours principal accessible et lisible |
| REC-14 | 500 chauffeurs publient leurs positions en environnement de charge | Mesures comparées aux objectifs ; écarts documentés |

### 17.3. Conditions de livraison

Le démonstrateur peut être livré si le parcours simulé complet, le back-office et les rendus automobiles sont fonctionnels et clairement identifiés comme tels. Le MVP technique exige la réussite des tests P0 pertinents. Le pilote commercial exige en plus l'intégration réelle des services, la validation des règles taxi, les tests sur appareils, la sécurité, les procédures d'exploitation et l'accord de la coopérative.

## 18. Points à arbitrer

Les décisions suivantes restent à confirmer par le porteur du projet et la coopérative :

- Nom commercial définitif, identité graphique, catégories et modèles automobiles à illustrer.
- Ville pilote, taille de flotte, zones et règles locales de stationnement et de tarification.
- Statut juridique de la coopérative, règles d'adhésion, cotisations et rôle dans l'encaissement.
- Pondérations de Cab Fair, politique des refus, règles de station et délais de réservation programmée.
- Prestataires cartographiques, SMS, e-mails, paiements et hébergement ; budget de consommation.
- Gestion des comptes passagers entre plusieurs coopératives et éventuel modèle de marque blanche.
- Intégration taximètre, justificatifs et systèmes historiques.
- Conditions d'annulation, remboursement, transport de mineurs, animaux et besoins d'accessibilité.
- Durées de conservation, niveau de support opérationnel et obligations de disponibilité.
- Licence du repository, droits des assets 3D et choix entre publication publique et code privé.

Les choix backend, design, pondérations et objectifs chiffrés sont des propositions de cadrage. La stack Expo fournie est intégrée ; les compatibilités exactes des versions et les quotas des prestataires devront être vérifiés au moment de l'implémentation. Ce document décrit un produit à construire : il n'atteste pas que ses fonctionnalités, performances, conformité ou assets sont déjà réalisés.
