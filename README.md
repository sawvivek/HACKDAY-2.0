# NetraGraph — Cross-Bank Mule Network Detection (Graph Demo)

> **SIMULATION — SYNTHETIC DATA ONLY.**  
> NetraGraph uses exclusively synthetic transaction data across five fictional banks. A risk flag is not proof of wrongdoing; all outputs are analytical indicators intended for human investigator review.

## Overview

**NetraGraph** is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) graph intelligence and financial transaction monitoring prototype designed to detect suspicious cross-bank money movement patterns (fan-in/fan-out, layering chains, circular flows, structuring-like activity, dormant-then-active bursts, and cross-bank hopping) while minimizing false positives on legitimate high-volume hubs (merchants, payroll processors, utilities, and payment gateways).

All graph construction, behavioral feature engineering, pattern detection, risk scoring, and evaluation metrics run exclusively in **JavaScript** (no Python).

## Architecture

```
Hackday-2.0/
├── client/          # React + Vite + Tailwind CSS + Recharts + Cytoscape.js
├── server/          # Node.js + Express + Mongoose + Graph Analytics Services
├── .gitignore
└── README.md
```

## Phase 1 Status (Foundation & Synthetic Data Engine)

- Express REST API with health check (`/api/health`) and Zod validation
- MongoDB connection with Mongoose schemas (`Account`, `Transaction`, `Label`, `DatasetRun`)
- Deterministic seeded synthetic data generator (`dataGenerator.service.js`) across 5 fictional banks (`Bank Alpha` .. `Bank Epsilon`)
- Legitimate hub simulation (including 5 hard false-positive benchmark behaviors) & 6 planted suspicious patterns with isolated ground-truth labels
- Dataset generation, listing, inspection, and deletion APIs (`/api/datasets`)
- React + Vite + Tailwind CSS dashboard shell connected to backend health & dataset endpoints
- Automated Vitest + Supertest verification suite
