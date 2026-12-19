# NetraGraph — Cross-Bank Mule Network Detection (Graph Demo)

> **SIMULATION — SYNTHETIC DATA ONLY.**  
> NetraGraph operates exclusively on synthetic transaction records across five fictional banks. A risk flag is not proof of wrongdoing; all risk scores, clusters, and reason codes are analytical indicators intended strictly for human investigator review.

## Problem Statement

Suspicious funds frequently move across multiple accounts and financial institutions to obscure lineage, while legitimate high-volume hubs (merchants, payroll processors, utilities, and payment gateways) can superficially resemble anomalous hubs when judged solely by transaction volume or degree.

**NetraGraph** detects suspicious cross-bank money movement patterns in pure **JavaScript (MERN stack)** while reducing false positives against legitimate high-volume hubs.

---

## Technology Stack (100% JavaScript — Zero Python)

- **Frontend**: React 18, Vite, Tailwind CSS v4, React Router DOM, Axios, Recharts, Cytoscape.js, Lucide React
- **Backend**: Node.js, Express.js, ES6+ Modules, Zod validation, `csv-stringify`
- **Graph & Analytics**: `graphology` (`MultiDirectedGraph` + `DirectedGraph`), `graphology-metrics`, custom JavaScript temporal & graph algorithms
- **Database**: MongoDB + Mongoose ODM (local MongoDB or MongoDB Atlas)
- **Testing**: Vitest + Supertest

---

## Architecture & Pipeline

```text
Seeded Synthetic Data Generator (5 Fictional Banks, 10 Legitimate Hubs, 6+ Planted Patterns)
  ↓
Graph Builder (MultiDirectedGraph + Aggregated DirectedGraph + LRU Cache)
  ↓
Feature Engine (Graph, Financial, FIFO Dwell Timing, Network, Account History)
  ↓
Independent Pattern Detectors (Fan-in/out, Circular Flow, Layering Chain, Structuring, Dormant-Active, Cross-Bank Hopping)
  ↓
Configurable Risk Scoring (0–100, Reason Codes R1–R7, Legitimate Behaviour Adjustments)
  ↓
Cluster Detection (Connected Elevated Subgraphs, Entry/Exit Identification)
  ↓
Evaluation Engine (Baseline, Proposed, Ablation, Threshold Sweep, Pattern Recall, Legitimate-Hub FP Breakdown)
  ↓
MongoDB Persistence & React Intelligence Dashboard
```

### Ground-Truth Isolation
`Account` and `Transaction` records store only bank-visible fields (`accountId`, `bank`, `accountType`, `openDate`, etc.). Ground-truth labels (`isSuspicious`, `patternId`, `patternType`, `accountRole`, `hardLegitimateType`) are isolated in the `Label` collection and accessed **only** by the Evaluation Engine.

---

## Project Structure

```text
Hackday-2.0/
├── client/                  # React + Vite + Tailwind + Cytoscape + Recharts
│   ├── public/              # Custom favicon.svg, generated backgrounds/, & showcase images/
│   └── src/
│       ├── components/      # layout, dashboard, graph, accounts, evaluation, common (NetraGraphLogo, ErrorBoundary, RiskBadge)
│       ├── context/         # ThemeContext (4 color themes + 3 visual backdrops)
│       ├── hooks/           # useDebounce search hook
│       ├── pages/           # 8 interactive pages (Overview, Network, Accounts, Clusters, Evaluation, Review Queue, Datasets, About)
│       └── services/api.js
├── server/                  # Express REST API + JS Graph & Analytics Services
│   ├── src/
│   │   ├── config/          # constants.js, db.js
│   │   ├── controllers/     # dataset, account, transaction, analysis, evaluation, export
│   │   ├── middleware/      # errorHandler.js, validateRequest.js
│   │   ├── models/          # DatasetRun, Account, Transaction, Label, Feature, Prediction, Cluster, Evaluation
│   │   ├── routes/
│   │   ├── services/        # dataGenerator, graphBuilder, featureEngine, detectionEngine, riskScoring, clusterDetection, evaluation, analysisPipeline
│   │   └── utils/           # seededRandom.js, datasetResolver.js
│   └── tests/               # Vitest + Supertest suites
├── .gitignore
└── README.md
```

---

## Local Setup & Running (Windows PowerShell)

### 1. Prerequisites
- **Node.js** (v18+ / v24 tested)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

### 2. Environment Files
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
# Backend (Terminal 1)
cd server
npm install
npm run dev

# Frontend (Terminal 2)
cd client
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Running Automated Tests

### Backend (Vitest + Supertest)
Ensure MongoDB is running on `127.0.0.1:27017`, then run:

```powershell
cd server
npm test
```

Backend suites (`4` files, `27` tests) cover:
- Seeded generator reproducibility, reference validation, and label isolation ([dataGenerator.test.js](server/tests/dataGenerator.test.js))
- Dataset CRUD APIs & MongoDB persistence ([api.test.js](server/tests/api.test.js))
- `MultiDirectedGraph` preservation, time-respecting paths, FIFO dwell approximation, graph caching, feature APIs & CSV exports ([graphAndFeatures.test.js](server/tests/graphAndFeatures.test.js))
- All 6 pattern detectors, configurable scoring, clustering, evaluation experiments A–F, and full analysis pipeline APIs ([detectionAndEvaluation.test.js](server/tests/detectionAndEvaluation.test.js))

### Frontend (Vitest + React Testing Library)
```powershell
cd client
npm test
```

Frontend suites (`2` files, `11` tests) cover core UI components (`RiskBadge`, `Header` theme/backdrop toggles, `Sidebar`, `RiskScoreBreakdown`, `ConfusionMatrixCard`, `ErrorBoundary`) and page flows/error handling (`Dashboard`, `ReviewQueue`, `DatasetManagement`, `About`) in [components.test.jsx](client/src/tests/components.test.jsx) and [pages.test.jsx](client/src/tests/pages.test.jsx).

### UI Themes & Backdrops
- **Color Themes**: Cycle cleanly between **Cosmic Blue**, **Emerald Cyber**, **Solar Violet**, and **Arctic Light** from the header theme button (`localStorage` persisted).
- **Visual Backdrops**: Toggle between **Command Ops**, **Holo Glass**, and **Minimal Mesh** from the header backdrop button.

---

## Key REST API Endpoints

- **Health**: `GET /api/health`
- **Datasets**: `POST /api/datasets/generate`, `GET /api/datasets`, `GET /api/datasets/:id`, `DELETE /api/datasets/:id`
- **Accounts & Transactions**: `GET /api/accounts`, `GET /api/accounts/:accountId`, `GET /api/accounts/:accountId/transactions`, `GET /api/accounts/:accountId/network`, `GET /api/transactions`
- **Analysis**: `POST /api/analysis/run`, `POST /api/analysis/features/run`, `GET /api/analysis/summary`, `GET /api/analysis/predictions`, `GET /api/analysis/clusters`, `GET /api/analysis/clusters/:clusterId`, `GET /api/analysis/account/:accountId`, `GET /api/analysis/network`, `GET /api/analysis/paths`
- **Evaluation**: `GET /api/evaluation/metrics`, `GET /api/evaluation/baseline`, `GET /api/evaluation/ablation`, `GET /api/evaluation/thresholds`, `GET /api/evaluation/patterns`
- **CSV Exports**: `GET /api/export/accounts`, `GET /api/export/transactions`, `GET /api/export/features`, `GET /api/export/predictions`, `GET /api/export/evaluation`

---

## Limitations
- Evaluation metrics are calculated exclusively on synthetic benchmark datasets and do not guarantee real-world banking performance.
- Dwell time uses a documented FIFO preceding-inflow approximation and does not claim deterministic currency unit lineage.
- Flagged accounts represent analytical risk indicators for human review, never proof of wrongdoing or automated enforcement.
