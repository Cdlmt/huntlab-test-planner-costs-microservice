# Planner Costs Microservice

Microservice multi-pays pour le calcul des coûts prévisionnels de planning RH avec gestion des timezones, DST et règles pays.

## 🎯 Problèmes résolus

### 1. **Gestion correcte des timezones et DST**

- ❌ **Avant** : Calculs en UTC avec `getUTCHours()` → erreurs sur les shifts chevauchant minuit et lors des changements d'heure
- ✅ **Après** : Utilisation de **Luxon** pour raisonner dans le fuseau horaire local (`Europe/Madrid`, `Europe/Paris`)
- Le shift du 25-26 octobre 2025 (passage heure d'hiver) est géré correctement : 9h réelles au lieu de 8h

### 2. **Proratisation précise des majorations**

- ❌ **Avant** : Majoration dimanche appliquée sur tout le shift s'il touche le dimanche
- ✅ **Après** : Calcul minute par minute avec prorata exact
- Les majorations nuit et dimanche se cumulent correctement (ex: nuit + dimanche = +20% + +25% = +45%)

### 3. **Optimisation N+1**

- ❌ **Avant** : `getRates(country)` appelé pour chaque shift → latence proportionnelle au nombre de shifts
- ✅ **Après** : Cache au niveau requête (`CostRepository`) → 1 seule requête par pays
- **Serverless-safe** : le cache est scopé à l'instance de repository (pas de cache global mutable)

### 4. **Validation robuste**

- Validation des paramètres query (`siteId`, `week`, `country`, `tz`)
- Retour HTTP 400 avec messages d'erreur explicites
- Vérification du format de date et validité du timezone

## 🏗️ Architecture

### Approche technique

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │ GET /v1/costs?siteId=...&week=...&country=ES&tz=Europe/Madrid
       ▼
┌─────────────────────────────────────┐
│     HTTP Layer (Express)            │
│  - Validation params                │
│  - Error handling                   │
└──────┬──────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────┐
│  Repository (Request-scoped)        │
│  - getShiftsByWeek()                │
│  - getRates() [cached]              │
└──────┬──────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────┐
│    Business Logic (Pure)            │
│  - computeWeeklyCost()              │
│  - computeShiftCost()               │
│  - Timezone-aware calculations      │
└─────────────────────────────────────┘
```

### Choix techniques

- **Luxon** : Gestion robuste des timezones et DST (meilleure alternative à date-fns-tz)
- **TypeScript strict** : Typage fort pour éviter les erreurs métier
- **Fonctions pures** : Séparation calculs ↔ I/O pour faciliter les tests
- **Request-scoped cache** : Compatible serverless, pas de side-effects

## 🚀 Installation et utilisation

```bash
# Installation des dépendances
npm install

# Lancer les tests
npm test

# Build TypeScript
npm run build

# Lancer le serveur (mode dev)
npm run dev

# Production
npm start
```

## 🧪 Tests

### Cas couverts

1. **Shift nuit→matin avec DST et dimanche** (cas critique)

   - Validation des 9h réelles (changement d'heure)
   - Prorata correct 22:00-00:00 (nuit semaine) vs 00:00-06:00 (nuit dimanche)

2. **Proratisation dimanche vs semaine**

   - Majoration dimanche appliquée uniquement aux minutes du dimanche
   - Shift traversant minuit samedi→dimanche

3. **Règles France vs Espagne**

   - Taux différents (€13/h FR vs €12/h ES)
   - Majorations différentes (dimanche +50% FR vs +25% ES)

4. **Validation HTTP**
   - Paramètres manquants → 400
   - Format invalide → 400
   - Timezone invalide → 400

### Lancer les tests

```bash
npm test

# Avec coverage
npm test -- --coverage

# Mode watch
npm test:watch
```

## 📊 Exemple de résultat

**Requête** :

```bash
GET /v1/costs?siteId=site1&week=2025-10-20&country=ES&tz=Europe/Madrid
```

**Réponse** :

```json
{
  "siteId": "site1",
  "week": "2025-10-20",
  "country": "ES",
  "totalCost": 270.6,
  "breakdown": [
    {
      "shiftId": "s1",
      "employeeId": "e1",
      "totalMinutes": 540,
      "baseMinutes": 0,
      "nightMinutes": 120,
      "sundayMinutes": 0,
      "nightAndSundayMinutes": 420,
      "cost": 150.6
    },
    {
      "shiftId": "s2",
      "employeeId": "e2",
      "totalMinutes": 480,
      "baseMinutes": 0,
      "nightMinutes": 0,
      "sundayMinutes": 480,
      "nightAndSundayMinutes": 0,
      "cost": 120.0
    }
  ]
}
```

## 🎯 Périmètre du service (Bounded Context)

### Responsabilités

- **Calcul de coûts prévisionnels** basés sur les shifts planifiés
- Application des **règles pays** (majorations, taux horaires)
- Gestion des **cas bord** (DST, minuit, jours fériés)

### Hors périmètre

- **Planification** des shifts (fait par le smart planner)
- **Paie réelle** (peut différer du prévisionnel)
- **Gestion des absences** (maladie, congés)
- **Historique** et versioning des règles pays

### Intégration dans une architecture microservices

```
┌────────────────┐         ┌──────────────────┐
│  Smart Planner │ ──────▶ │  SNS: schedule.  │
│   (frontend)   │         │     updated      │
└────────────────┘         └────────┬─────────┘
                                    │
                                    ▼
                           ┌─────────────────┐
                           │  SQS Queue:     │
                           │  recalculate-   │
                           │  costs          │
                           └────────┬────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────┐
│         Lambda Worker (Serverless)           │
│   planner-costs-microservice                 │
│   - Traite les événements SQS                │
│   - Calcule les coûts                        │
│   - Stocke résultats dans DynamoDB           │
└────────────────┬─────────────────────────────┘
                 │
                 ▼
        ┌─────────────────┐
        │   DynamoDB      │
        │  costs_cache    │
        └─────────────────┘
```

**Pattern événementiel** :

- Le smart planner publie `schedule.updated` sur SNS
- SQS filtre les événements pertinents
- Lambda worker recalcule de manière asynchrone
- API GET /v1/costs lit le cache (pas de calcul synchrone lourd)

## 🔧 Compromis et limites

### Compromis actuels

1. **Calcul minute par minute**

   - ✅ Précision maximale pour les cas DST et minuit
   - ⚠️ Peut être optimisé pour de très longs shifts (découpe en segments)

2. **Cache request-scoped**

   - ✅ Serverless-safe, pas de side-effects
   - ⚠️ Pas de cache inter-requêtes (acceptable pour ce use case)

3. **Repository simulé**

   - ✅ Facilite les tests sans DB réelle
   - ⚠️ En prod : ajouter vraie couche Postgres/DynamoDB

4. **Validation basique des pays**
   - ✅ Liste en dur (ES, FR)
   - ⚠️ En prod : référentiel dynamique des pays supportés

## 🚀 Next Steps (évolutions)

### Court terme

1. **Observabilité**

   - Métriques CloudWatch/Datadog (latence, coût moyen, erreurs)
   - Logging structuré (JSON) avec contexte (siteId, country, week)
   - Tracing distribué (X-Ray, OpenTelemetry)

2. **Règles métier**

   - Jours fériés par pays (actuellement seulement dimanche)
   - Majorations par contrat (CDI, CDD, intérim)
   - Versioning des règles (règles appliquées = règles au moment du shift)

3. **Résilience**
   - Retry avec backoff exponentiel sur erreurs DB
   - Circuit breaker sur appels externes
   - Idempotence (clé d'idempotence dans header)

### Moyen terme

4. **Performance**

   - Cache Redis pour les règles pays (TTL 1h)
   - Batch processing pour recalcul de masse
   - Pagination sur le endpoint API

5. **Contracts & Versioning**

   - OpenAPI spec avec validation automatique
   - Versioning de l'API (v1, v2)
   - Consumer-driven contracts pour les frontends

6. **Tests**
   - Tests d'intégration avec DB réelle (Testcontainers)
   - Tests de charge (K6, Artillery)
   - Tests de propriétés (fast-check) pour les calculs

### Long terme

7. **Multi-région**

   - Déploiement multi-région pour latence
   - Gestion des données pays-résident
   - Conformité RGPD par région

8. **ML/Prédictions**
   - Prédiction des coûts réels vs prévisionnels
   - Détection d'anomalies (coût inhabituel)

## 📦 Structure du projet

```
planner-costs-microservice/
├── src/
│   ├── __tests__/
│   │   ├── costs.test.ts      # Tests calculs métier
│   │   ├── repo.test.ts       # Tests repository N+1
│   │   └── http.test.ts       # Tests API HTTP
│   ├── rules/
│   │   ├── es.ts              # Règles Espagne
│   │   ├── fr.ts              # Règles France
│   │   └── index.ts           # Export règles
│   ├── costs.ts               # Logique calcul (pure)
│   ├── repo.ts                # Repository avec cache
│   ├── http.ts                # API Express
│   └── types.ts               # Types TypeScript
├── package.json
├── tsconfig.json
├── jest.config.js
└── README.md
```

## 🔐 Sécurité (bonus)

### Rate limiting par siteId

```typescript
// Middleware simple de rate limiting
const rateLimitMap = new Map<string, number[]>();

function rateLimitBySite(req: Request, res: Response, next: NextFunction) {
  const siteId = req.query.siteId as string;
  const now = Date.now();
  const windowMs = 60000; // 1 minute
  const maxRequests = 100;

  if (!rateLimitMap.has(siteId)) {
    rateLimitMap.set(siteId, []);
  }

  const timestamps = rateLimitMap.get(siteId)!;
  const recentRequests = timestamps.filter((t) => now - t < windowMs);

  if (recentRequests.length >= maxRequests) {
    res.status(429).json({ error: 'Too many requests' });
    return;
  }

  recentRequests.push(now);
  rateLimitMap.set(siteId, recentRequests);
  next();
}
```

## Questions

Pour toute question ou clarification, contactez : **yhanis@huntlab.fr**

---

**Bon courage ! 🚀**
