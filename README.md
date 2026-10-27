# FlowSync

FlowSync is a React + Vite business-management application with a Node.js HTTP API and PostgreSQL database accessed through Prisma.

## Repository structure

- `frontend/` — React/Vite application
- `backend/` — Node.js API, Prisma schema, and migrations
- `render.yaml` — Render backend service blueprint

## Security before publishing

- Never commit `.env`, database URLs, JWT secrets, or other credentials.
- Root `.gitignore` excludes `.env` files and `node_modules` directories.
- `.env.example` files contain placeholders only. Copy them to `.env` locally and replace the placeholders privately.
- The included demo seeder uses shared, predictable demo credentials. Use it only in a dedicated demo database, never for real customer data.

## Run locally

### Backend

1. Open a terminal in `backend/`.
2. Install dependencies: `npm ci`
3. Copy `.env.example` to `.env` and set `DATABASE_URL` and a private `JWT_SECRET`.
4. Generate Prisma Client: `npx prisma generate`
5. Apply database migrations: `npx prisma migrate deploy` (use `npx prisma migrate dev` only when developing new schema changes locally).
6. Start the API: `npm start`

Health endpoint: `http://localhost:5000/api/health`

### Frontend

1. Open another terminal in `frontend/`.
2. Install dependencies: `npm ci`
3. Copy `.env.example` to `.env` if you want to override the default local API URL.
4. Start Vite: `npm run dev`

The default local API base is `http://localhost:5000/api`.

## Free deployment guide (Vercel + Render + Neon)

### 1. Create the database

Create a PostgreSQL project on Neon and keep its connection string private. Use the connection string as `DATABASE_URL` in the Render service.

### 2. Deploy the backend on Render

The repository includes a root `render.yaml` blueprint. In Render, create a new Blueprint and select this repository. Set `DATABASE_URL` when prompted. Render generates `JWT_SECRET` automatically. The blueprint runs Prisma generation and applies committed migrations during the build, and starts the service with `npm start`.

After the first deploy, copy the public Render service URL, for example `https://flowsync-api.onrender.com`.

### 3. Deploy the frontend on Vercel

Import this repository into Vercel and set the Root Directory to `frontend`. Use Vite, build command `npm run build`, and output directory `dist`. Add this Production environment variable:

`VITE_API_URL=https://YOUR-RENDER-SERVICE.onrender.com/api`

Replace the example URL with the real Render URL, then deploy. `frontend/vercel.json` provides the SPA rewrite for React Router routes.

### 4. Allow the deployed frontend in backend CORS

In the Render service environment, add:

`FRONTEND_URL=https://YOUR-VERCEL-SITE.vercel.app`

Replace the example with the exact production Vercel origin (no trailing slash), save, and redeploy the backend.

### 5. Add demo data (optional)

Only after migrations have succeeded, you can seed a dedicated demo database from your local computer. In PowerShell, from `backend/`:

```powershell
$env:DATABASE_URL="PASTE_YOUR_DEMO_DATABASE_CONNECTION_STRING"
npx prisma generate
node seed-demo.js
Remove-Item Env:DATABASE_URL
```

Do not commit the real connection string. The demo seed script reuses designated demo records and resets passwords for its demo accounts when rerun; only use this against a demo database.

## Important notes

- `VITE_API_URL` is read at frontend build time; redeploy the Vercel frontend after changing it.
- `FRONTEND_URL` must exactly match the deployed frontend origin.
- Use only a demo database for seeded sample records.
- Free hosting services may sleep or have usage limits; this is suitable for a student demonstration, not a guaranteed always-on production service.
