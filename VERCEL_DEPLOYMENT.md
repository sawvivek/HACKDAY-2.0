# Deploying NetraGraph to Vercel

All configuration files required to run NetraGraph on Vercel are already included in this repository:

- Root unified config (Vercel Services — **Beta on all plans**): [vercel.json](vercel.json)
- Standalone frontend SPA rewrite config: [client/vercel.json](client/vercel.json)
- Standalone backend Express serverless entrypoint & timeout config: [server/api/index.js](server/api/index.js), [server/vercel.json](server/vercel.json)
- Cached serverless MongoDB connection & multi-origin CORS: [server/src/config/db.js](server/src/config/db.js), [server/src/app.js](server/src/app.js)
- Environment-aware frontend API base URL: [client/src/services/api.js](client/src/services/api.js) (uses `VITE_API_URL` if provided, otherwise `/api` in production builds and `http://localhost:5000/api` locally)

---

## Step 1 — Set Up MongoDB Atlas (Required Before Deploying)

Vercel Serverless Functions cannot reach a local `127.0.0.1:27017` database on your laptop.

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free **M0** cluster.
2. Under **Database Access**, create a database user with **Read and write to any database** permissions and save the username/password.
3. Under **Network Access**, click **Add IP Address** -> **Allow Access from Anywhere** (`0.0.0.0/0`) so Vercel dynamic serverless IPs can connect.
4. Copy your SRV connection string and append the database name `netragraph`:
   ```text
   mongodb+srv://<username>:<password>@<cluster-host>/netragraph?retryWrites=true&w=majority
   ```

---

## Step 2 — Choose Your Vercel Deployment Mode

### Option A: Two Separate Vercel Projects (GA Recommended)
Deploy `server/` and `client/` cleanly as two standard production-GA Vercel projects from the same GitHub repo (`sawvivek/HACKDAY-2.0`):

#### A1. Deploy Backend (`server`)
1. Go to [vercel.com/new](https://vercel.com/new) and import `sawvivek/HACKDAY-2.0`.
2. Set **Root Directory** to **`server`**.
3. Leave **Framework Preset** as `Other` (uses [server/vercel.json](server/vercel.json) + [server/api/index.js](server/api/index.js), `maxDuration: 60` on Node.js `>=22` Fluid Compute).
4. Add Environment Variables:
   | Key | Value | Notes |
   |---|---|---|
   | `MONGO_URI` | `mongodb+srv://...` | Mark as **Secret** |
   | `CLIENT_URL` | `http://localhost:5173` | Update in step A3 once you have your frontend URL; comma-separated URLs supported |
   | `NODE_ENV` | `production` | Config |
5. Click **Deploy** and test `https://<your-backend>.vercel.app/api/health`. Confirm `"status": "ok"` and `"database": { "status": "connected" }`.

#### A2. Deploy Frontend (`client`)
1. Click **Add New -> Project** on Vercel and import `sawvivek/HACKDAY-2.0` again.
2. Set **Root Directory** to **`client`**.
3. Ensure **Framework Preset** is **`Vite`** (Build Command: `npm run build`, Output Directory: `dist`; [client/vercel.json](client/vercel.json) handles SPA client-side routing).
4. Add Environment Variable:
   | Key | Value |
   |---|---|
   | `VITE_API_URL` | `https://<your-backend>.vercel.app/api` |
5. Click **Deploy** and copy your assigned frontend URL (`https://<your-frontend>.vercel.app`).

#### A3. Connect Backend CORS to Frontend URL
1. In your **server** Vercel project -> **Settings -> Environment Variables**, update `CLIENT_URL` to:
   ```text
   https://<your-frontend>.vercel.app,http://localhost:5173
   ```
2. Trigger a **Redeploy** on the **server** project so the updated `CLIENT_URL` takes effect.

---

### Option B: Single Unified Vercel Project (`Vercel Services` — Beta on All Plans)
If you prefer deploying both React Vite + Express under **one Vercel URL** (`Root Directory: .`):
> Note: Vercel Services is currently in **Beta** across all Vercel plans.

1. Import `sawvivek/HACKDAY-2.0` on Vercel with **Root Directory** left empty (`.`). Root [vercel.json](vercel.json) automatically maps `/api/*` to `server/api/index.js` and `/*` to `client/`.
2. Add Environment Variables:
   | Key | Value | Notes |
   |---|---|---|
   | `MONGO_URI` | `mongodb+srv://...` | Mark as **Secret** |
   | `NODE_ENV` | `production` | Config |
   | `CLIENT_URL` | `https://<your-unified-domain>.vercel.app` | Optional for same-origin |
   *(Leave `VITE_API_URL` unset so Vite builds default to same-origin `/api` cleanly across previews and production.)*
3. Deploy.

---

## Step 3 — Deploying via Vercel CLI (Optional)

```powershell
# Install Vercel CLI globally (run outside sandbox if needed)
npm i -g vercel

# Option A (Standalone projects):
cd server
vercel env add MONGO_URI production
vercel --prod

cd ..\client
vercel env add VITE_API_URL production
vercel --prod

# Option B (Unified root project via Vercel Services Beta):
cd ..
vercel env add MONGO_URI production
vercel --prod
```

---

## Step 4 — First-Time Production Check
1. Open your deployed frontend URL and verify the header pill shows **`API: OK`**.
2. Go to **Dataset Management**, generate your first dataset (e.g., `800` accounts / `10,000` transactions), and click **Run Full Analysis**.
3. Open **Overview**, **Network Graph**, **Cluster Investigation**, **Evaluation Metrics**, and **Review Queue** to confirm persisted MongoDB Atlas analytics render cleanly.

---

## Notes & Troubleshooting for Serverless Hosting
- **4.5 MB Payload Limit**: Vercel Functions enforce a 4.5 MB response limit per request. NetraGraph paginates transactions/predictions and limits network graphs (`limit <= 150` nodes), keeping responses well below the ceiling. Keep datasets to standard hackathon scale (`600–1,500` accounts / `<= 15,000` transactions) when exporting CSVs on Serverless.
- **Function Timeout (`maxDuration: 60`)**: Both [server/vercel.json](server/vercel.json) and root [vercel.json](vercel.json) set `maxDuration: 60` seconds so batch synthetic generation + full pipeline execution completes smoothly against MongoDB Atlas.
- **In-Process Graph Cache Behavior**: `graphBuilder.service.js` warms an in-memory graph cache per active Fluid Compute instance and seamlessly rebuilds from MongoDB on cold starts.
- **Deep Link 404s**: Handled by [client/vercel.json](client/vercel.json) rewrites (`/(.*) -> /index.html`).
- **Atlas Connection Errors (`status: "degraded"`)**: Double-check `MONGO_URI` URL-encoding (special characters in Atlas passwords must be percent-encoded) and ensure `0.0.0.0/0` is active under Atlas Network Access.
