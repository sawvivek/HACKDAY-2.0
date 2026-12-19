# NetraGraph — Cross-Bank Mule Network Detection (Graph Demo)

> **SIMULATION — SYNTHETIC DATA ONLY.**  
> NetraGraph operates exclusively on synthetic transaction records across five fictional banks (`Bank Alpha` through `Bank Epsilon`). A risk flag is not proof of wrongdoing; all risk scores, clusters, and reason codes are analytical indicators intended strictly for human investigator review.

---

## Problem Statement & Core Objective

Suspicious funds frequently move through multiple intermediary accounts and financial institutions to obscure lineage, while legitimate high-volume hubs (merchants, payroll processors, utilities, and payment gateways) can look superficially similar to anomalous hubs if judged only by transaction count or dollar volume.

**NetraGraph** is a full-stack **MERN + pure JavaScript** graph intelligence platform designed to:
1. Generate deterministic synthetic multi-bank transaction networks with both planted suspicious typologies and realistic high-volume legitimate hubs.
2. Separate genuine commercial settlement cadence from rapid suspicious pass-through, circular flows, and multi-bank layering.
3. Deliver explainable `0–100` risk scores, dynamic reason codes (`R1–R7`), interactive Cytoscape graph exploration, cluster inspection, and quantitative baseline/ablation evaluation without using Python anywhere.
i
---

## Technology Stack (100% JavaScript — Zero Python)

- **Frontend**: React 18, Vite, Tailwind CSS v4, React Router DOM, Axios, Recharts, Cytoscape.js, Lucide React
- **Backend**: Node.js, Express.js (ES6+ Modules), Zod validation, `csv-stringify`
- **Graph & Analytics Engine**: `graphology` (`MultiDirectedGraph` + `DirectedGraph`), `graphology-metrics`, custom JavaScript temporal & bounded path/cycle algorithms
- **Database**: MongoDB + Mongoose ODM (`127.0.0.1:27017/netragraph` or MongoDB Atlas)
- **Testing**: Vitest, Supertest, React Testing Library

---

## End-to-End Project Flow (Start to Finish)

```mermaid
flowchart TD
    A["1. Startup & Environment<br/>MongoDB + Express API + React Vite SPA"] --> B["2. Dataset Generation<br/>dataGenerator.service.js (Seeded PRNG)"]
    B --> B1["Accounts & Transactions<br/>(Bank-visible fields only)"]
    B --> B2["Labels Collection<br/>(Ground truth isolated)"]
    B1 --> C["3. Graph Builder<br/>graphBuilder.service.js (MultiDirectedGraph + LRU Cache)"]
    C --> D["4. Feature Engine<br/>featureEngine.service.js (Graph, Financial, FIFO Dwell, Network, History)"]
    D --> E["5. Independent Pattern Detectors<br/>detectionEngine.service.js (6 Typologies)"]
    E --> F["6. Explainable Risk Scoring<br/>riskScoring.service.js (0-100, Reason Codes, Legitimacy Controls)"]
    F --> G["7. Cluster Detection<br/>clusterDetection.service.js (Multi-bank Rings, Entry/Exit)"]
    B2 --> H["8. Evaluation Engine<br/>evaluation.service.js (Experiments A-F)"]
    G --> H
    F --> H
    H --> I["9. MongoDB Persistence & React Dashboard<br/>8 Interactive Modules + CSV Exports"]
```

### Step 1 — Startup & System Bootstrap
1. **Database & API Server (`server/src/server.js` -> `server/src/app.js`)**: Connects to MongoDB via Mongoose (`server/src/config/db.js`), applies CORS & `X-Content-Type-Options: nosniff`, exposes `GET /api/health`, and mounts REST routes for datasets, accounts, transactions, analysis, evaluation, and CSV export.
2. **React Client (`client/src/main.jsx` -> `client/src/App.jsx`)**: Wraps the application in `ThemeProvider` (`Cosmic Blue`, `Emerald Cyber`, `Solar Violet`, `Arctic Light`, plus switchable cyber-glass backdrops `Command Ops`, `Holo Glass`, `Minimal Mesh`), checks `/api/health`, fetches existing `DatasetRun` records, and wraps lazy-loaded routes inside `<ErrorBoundary>`.

### Step 2 — Synthetic Dataset Generation & Incremental Appending (`server/src/services/dataGenerator.service.js`)
Triggered via **Dataset Management** (`POST /api/datasets/generate` or `POST /api/datasets/:id/append`):
1. Uses a deterministic seeded PRNG (`server/src/utils/seededRandom.js`, default seed `netragraph-2026`, `800` accounts, `10,000` transactions over `30` simulated days) across 5 fictional banks (`Bank Alpha`–`Bank Epsilon`) and 6 channels (`ACH`, `WIRE`, `UPI`, `CARD`, `IMPS`, `INTERNAL`).
2. Supports **appending additional accounts, transactions, custom records, or additional suspicious rings directly onto the same existing dataset** (`POST /api/datasets/:id/append`) while preserving ID uniqueness (`ACC*` / `TXN*`), ground-truth labels, timeline bounds, and cache invalidation.
2. **Hard Legitimate Benchmark Hubs** are simulated alongside regular users so false positives are rigorously stress-tested:
   - `SLOW_MERCHANT` (high customer fan-in with batch slow settlement)
   - `SCHEDULED_PAYROLL` (scheduled cyclical salary fan-out)
   - `CONCENTRATED_GATEWAY` (high inflows settled to concentrated destinations)
   - `FRIENDS_FAMILY_CYCLE` (small benign P2P loops)
   - `SEASONAL_MERCHANT` (legitimate seasonal traffic spikes)
3. **Six Planted Suspicious Typologies** are injected with traceable transaction sequences:
   - `FAN_IN_FAN_OUT`, `LAYERING_CHAIN`, `CIRCULAR_FLOW`, `STRUCTURING`, `DORMANT_ACTIVE`, `CROSS_BANK_HOPPING`.
4. **Strict Ground-Truth Isolation**: `Account` and `Transaction` persist only bank-visible fields (`accountId`, `bank`, `accountType`, `openDate`, etc.). `isSuspicious`, `patternId`, `patternType`, `accountRole`, and `hardLegitimateType` live strictly in `Label` and are never passed into graph building, feature calculation, pattern detection, or risk scoring.

### Step 3 — Full Backend Analytics Pipeline (`server/src/services/analysisPipeline.service.js`)
Triggered via **Run Full Analysis** in the Header, Dashboard, or Dataset Management (`POST /api/analysis/run`):

1. **Graph Builder (`server/src/services/graphBuilder.service.js`)**:
   - Constructs a Graphology `MultiDirectedGraph` retaining every individual parallel transaction for exact timestamp inspection, plus an aggregated directed pair map and chronologically ordered per-account adjacency lists.
   - Memoizes weakly connected components (`getConnectedComponents`) and caches built graphs in memory by `datasetId` for fast interactive querying.
2. **Feature Engine (`server/src/services/featureEngine.service.js`)**:
   - Computes and persists (`Feature` model) five behavioral domains per account:
     - **Graph**: In/out/total degree, unique counterparties, PageRank, normalized Brandes betweenness, connected component ID.
     - **Financial**: Total incoming/outgoing amounts, pass-through ratio, amount mean/std dev/regularity, threshold-adjacent counts.
     - **Timing**: Chronological FIFO preceding-inflow dwell approximation (`estimatedMedianDwellHours` — `null` when no preceding inflow exists), `fastForwardingRatio`, burstiness, short-window activity, active days.
     - **Network**: Cross-bank ratio, distinct banks involved, counterparty diversity, repeat-counterparty ratio, cycle membership count.
     - **Account History**: Account age, days active, early vs. late period transaction comparison, dormant sudden-burst flag.
3. **Pattern Detection (`server/src/services/detectionEngine.service.js`)**:
   - Runs independent JavaScript detectors for all 6 patterns (`FAN_IN_FAN_OUT`, time-ordered `CIRCULAR_FLOW` over 3–6 hops, `LAYERING_CHAIN`, `STRUCTURING`, `DORMANT_ACTIVE`, `CROSS_BANK_HOPPING`) emitting `accountIds`, `patternType`, `evidence`, `featureValues`, `supportingTransactionIds`, and heuristic confidence.
4. **Configurable Risk Scoring (`server/src/services/riskScoring.service.js`)**:
   - Scores every account `0–100` (`Low: 0–39`, `Medium: 40–69`, `High: 70–100`) using default weights (`fastPassThrough: 30`, `fanInFanOut: 20`, `circularFlow: 15`, `layeringChain: 15`, `newAccount: 10`, `crossBankHopping: 5`, `structuring: 5`, plus `dormantSuddenBurst: 25`, `confirmedPatternParticipation: 20`, `rapidHubRoleBonus: 15`).
   - Applies legitimate behaviour deductions (`establishedHistoryFull: -12`, `establishedHistoryPartial: -6`, `slowSettlementBehavior: -25`, `stableRepeatCounterparties: -12`, `predictablePayrollActivity: -20`, `predictableMerchantGateway: -15`)—without blindly exempting Merchant accounts.
   - Emits dynamic explainable reason codes (`R1`–`R7`) with supporting `Transaction` IDs and saves results to `Prediction`.
5. **Cluster Detection (`server/src/services/clusterDetection.service.js`)**:
   - Groups connected elevated/pattern accounts into multi-bank clusters (`Cluster` model), identifying banks involved, pattern mix, highest-risk accounts, and structural `entryAccounts` / `exitAccounts`.
6. **Isolated Evaluation Engine (`server/src/services/evaluation.service.js`)**:
   - Reads `Label` strictly at evaluation time to compute and persist (`Evaluation` model) Experiments A–F:
     - **A**: Naive high-degree/volume baseline
     - **B**: Proposed NetraGraph detector + scoring method
     - **C**: Ablation disabling dwell-time & legitimacy adjustments
     - **D**: Threshold sweep (`20–90`)
     - **E**: Per-pattern account & ring-level recall
     - **F**: Account-type false-positive breakdown & hard legitimate benchmark stress test

### Step 4 — Interactive Frontend Walkthrough (8 Pages)
1. **Overview Dashboard (`/`, `Dashboard.jsx`)**: Displays KPI cards (total accounts/transactions, banks involved, flagged & high-risk counts, clusters, precision, recall, F1) and Recharts visualizations (risk band distribution, bank volume, activity timeline, account types, baseline vs. proposed comparison).
2. **Network Graph (`/network`, `Network.jsx`)**: Renders a filtered, edge-aggregated Cytoscape graph (`NetworkGraph.jsx` with `GraphFilters.jsx`) color-coded by risk band and bordered by bank identity; clicking any node opens live `NodeDetails.jsx` analytics.
3. **Account Investigation (`/accounts` & `/accounts/:accountId`, `Accounts.jsx` / `AccountDetails.jsx`)**: Side-by-side comparison of flagged accounts vs. low-risk legitimate hubs, quick-jump Account ID switcher, visual `RiskScoreBreakdown`, reason codes, incoming/outgoing counterparties, pattern evidence transactions, and recent history.
4. **Cluster Investigation (`/clusters`, `Clusters.jsx`)**: Inspects detected multi-bank clusters with member risk rankings, entry/exit accounts, localized cluster Cytoscape graph, and chronological supporting transaction timeline.
5. **Evaluation Metrics (`/evaluation`, `Evaluation.jsx`)**: Confusion matrices for Proposed vs. Naive Baseline, Experiment D threshold sweep curve, Experiment E per-pattern recall bars, Experiment F false positives by account type & hard legitimate benchmarks, plus interactive weight/threshold tuning.
6. **Review Queue (`/review-queue`, `ReviewQueue.jsx`)**: Searchable (debounced), sortable, filterable human investigator triage table with CSV export (`GET /api/export/predictions`).
7. **Dataset Management (`/datasets`, `DatasetManagement.jsx`)**: Generate new seeded runs, append additional synthetic accounts, transactions, custom transfers, or suspicious rings onto the same selected dataset, trigger/re-run analysis, export CSV datasets (`accounts`, `transactions`, `predictions`, `evaluation`), and perform two-step confirmed deletion.
8. **About & Limitations (`/about`, `About.jsx`)**: Documents methodology, architecture overview, synthetic disclaimer, and analytical caveats.

---

## Project Structure

```text
Hackday-2.0/
├── client/                  # React + Vite + Tailwind CSS + Cytoscape + Recharts
│   ├── vercel.json          # SPA rewrite rules for standalone client deploy on Vercel
│   ├── public/
│   │   ├── favicon.svg      # Custom NetraGraph SVG browser tab icon
│   │   ├── backgrounds/     # Curated cyber-glass backdrop imagery (command-globe.jpg, holographic-glass.jpg)
│   │   └── images/          # Showcase visuals (architecture-layers.jpg, graph-flow-showcase.jpg)
│   └── src/
│       ├── components/
│       │   ├── accounts/    # RiskScoreBreakdown.jsx
│       │   ├── common/      # ErrorBoundary.jsx, NetraGraphLogo.jsx, RiskBadge.jsx
│       │   ├── dashboard/   # RiskChart.jsx, StatCard.jsx, TransactionChart.jsx
│       │   ├── evaluation/  # ConfusionMatrixCard.jsx
│       │   ├── graph/       # GraphFilters.jsx, NetworkGraph.jsx, NodeDetails.jsx
│       │   └── layout/      # Header.jsx, Layout.jsx, Sidebar.jsx
│       ├── context/         # ThemeContext.jsx (4 color themes + 3 visual backdrops)
│       ├── hooks/           # useDebounce.js
│       ├── pages/           # Dashboard, Network, Accounts, AccountDetails, Clusters, Evaluation, ReviewQueue, DatasetManagement, About
│       ├── services/        # api.js (Axios REST client)
│       ├── tests/           # components.test.jsx, pages.test.jsx, setup.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── server/                  # Express REST API + Pure JS Graph & Analytics Services
│   ├── api/index.js         # Serverless Express adapter entrypoint for Vercel Functions
│   ├── vercel.json          # Standalone backend rewrite + maxDuration config
│   ├── src/
│   │   ├── config/          # constants.js, db.js
│   │   ├── controllers/     # dataset, account, transaction, analysis, evaluation, export
│   │   ├── middleware/      # errorHandler.js, validateRequest.js
│   │   ├── models/          # DatasetRun, Account, Transaction, Label, Feature, Prediction, Cluster, Evaluation
│   │   ├── routes/          # dataset, account, transaction, analysis, evaluation, export
│   │   ├── services/        # dataGenerator, graphBuilder, featureEngine, detectionEngine, riskScoring, clusterDetection, evaluation, analysisPipeline
│   │   ├── utils/           # seededRandom.js, datasetResolver.js
│   │   ├── app.js
│   │   └── server.js
│   └── tests/               # dataGenerator.test.js, api.test.js, graphAndFeatures.test.js, detectionAndEvaluation.test.js
├── .gitignore
├── vercel.json              # Root multi-service Vercel config (Vercel Services Beta)
├── VERCEL_DEPLOYMENT.md     # Complete step-by-step Vercel + MongoDB Atlas guide
└── README.md
```

---

## Local Setup & Running (Windows PowerShell)

### 1. Prerequisites
- **Node.js** (v18+ / v24 tested)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

### 2. Environment Configuration
`server/.env` (see `server/.env.example`):
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/netragraph
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

`client/.env` (see `client/.env.example`):
```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Install & Start
```powershell
# Terminal 1 — Backend API
cd server
npm install
npm run dev

# Terminal 2 — Frontend Dashboard
cd client
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.
- Want to host online? See the full step-by-step cloud guide in [VERCEL_DEPLOYMENT.md](VERCEL_DEPLOYMENT.md) (covers MongoDB Atlas, Vercel `client`/`server` configs, and environment variables).
- Use **Dataset Management** → **Generate Dataset** (or select the active run) and click **Run Full Analysis** to populate all graphs, predictions, clusters, and metrics.
- Switch between **Cosmic Blue**, **Emerald Cyber**, **Solar Violet**, and **Arctic Light** color themes, or **Command Ops**, **Holo Glass**, and **Minimal Mesh** backdrops from the top header controls.

---

## Running Automated Tests & Production Build

### Backend (Vitest + Supertest)
Ensure MongoDB is running on `127.0.0.1:27017`, then run:

```powershell
cd server
npm test
```

Backend suites (`4` files, `28` tests) cover:
- Seeded generator reproducibility, reference validation, and label isolation ([dataGenerator.test.js](server/tests/dataGenerator.test.js))
- Dataset CRUD APIs, same-dataset incremental appending (`POST /api/datasets/:id/append`), & MongoDB persistence ([api.test.js](server/tests/api.test.js))
- `MultiDirectedGraph` preservation, time-respecting paths, FIFO dwell approximation, graph caching, feature APIs & CSV exports ([graphAndFeatures.test.js](server/tests/graphAndFeatures.test.js))
- All 6 pattern detectors, configurable scoring, clustering, evaluation experiments A–F, and full analysis pipeline APIs ([detectionAndEvaluation.test.js](server/tests/detectionAndEvaluation.test.js))

### Frontend (Vitest + React Testing Library & Vite Build)
```powershell
cd client
npm test
npm run build
```

Frontend suites (`2` files, `12` tests) cover core UI components (`RiskBadge`, `Header` theme/backdrop toggles, `Sidebar`, `RiskScoreBreakdown`, `ConfusionMatrixCard`, `ErrorBoundary`) and page flows/error handling (`Dashboard`, `ReviewQueue`, `DatasetManagement` append & delete confirmation, `About`) in [components.test.jsx](client/src/tests/components.test.jsx) and [pages.test.jsx](client/src/tests/pages.test.jsx).

---

## Key REST API Endpoints

- **Health**: `GET /api/health`
- **Datasets**: `POST /api/datasets/generate`, `POST /api/datasets/:id/append`, `GET /api/datasets`, `GET /api/datasets/:id`, `DELETE /api/datasets/:id`
- **Accounts & Transactions**: `GET /api/accounts`, `GET /api/accounts/:accountId`, `GET /api/accounts/:accountId/transactions`, `GET /api/accounts/:accountId/network`, `GET /api/transactions`, `GET /api/transactions/:transactionId`
- **Analysis**: `POST /api/analysis/run`, `POST /api/analysis/features/run`, `GET /api/analysis/features`, `GET /api/analysis/summary`, `GET /api/analysis/predictions`, `GET /api/analysis/clusters`, `GET /api/analysis/clusters/:clusterId`, `GET /api/analysis/account/:accountId`, `GET /api/analysis/network`, `GET /api/analysis/paths`
- **Evaluation**: `GET /api/evaluation/metrics`, `GET /api/evaluation/baseline`, `GET /api/evaluation/ablation`, `GET /api/evaluation/thresholds`, `GET /api/evaluation/patterns`
- **CSV Exports**: `GET /api/export/accounts`, `GET /api/export/transactions`, `GET /api/export/features`, `GET /api/export/predictions`, `GET /api/export/evaluation`

---

## Limitations & Responsible Use
- Evaluation metrics are computed exclusively on synthetic benchmark datasets and do not guarantee equivalent performance on production banking traffic.
- Dwell-time estimates use a documented FIFO preceding-inflow approximation across aggregate timestamps and do not trace physical currency units.
- Bounded depth/gap constraints are enforced on cycle and layering searches to maintain responsive JavaScript execution in the backend.
- Flagged accounts represent analytical risk indicators strictly for human review — never proof of criminal activity, automated account freezing, or fund recovery.
