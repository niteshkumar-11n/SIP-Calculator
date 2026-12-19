# Kuberzo SIP Calculator — Internship assignment

An independent, responsive SIP planning tool developed for the Web Development Internship assignment. It is not the official Kuberzo calculator. The visual direction uses a navy and electric-blue palette inspired by Kuberzo's homepage; the dashboard, iconography and layout are original.

## Stack
- Frontend: React 19, Next.js 16 (App Router), Tailwind CSS 4, Lucide icons.
- Backend: Node.js, Express 5, Mongoose.
- Database: MongoDB Atlas (anonymous guest users and saved investment scenarios).

## Features
Real-time calculations; synchronized sliders and editable fields; Indian currency formatting; validation; zero-rate support; growth breakdown and milestone chart; reset; private anonymous scenario history, load/delete and CSV export; responsive accessibility; market-risk disclaimer. No personal contact information is requested.

## Setup (Windows PowerShell or any terminal)
Install Node.js 20.19+ (Node 22/24 LTS recommended).
Extract this ZIP, navigate into its project directory and run:

```bash
npm ci
npm test
npm run dev
```
Open http://localhost:3000. By default, the app works fully with browser-local history and no database.

### Connect MongoDB Atlas and Express
1. In MongoDB Atlas create a database cluster, a database user with read/write permission to the application database, and a network access rule limited to your development/hosting IP addresses. Obtain the driver's connection string.
2. Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`). Replace the placeholder URI with your real URI; URL-encode special characters in the password. Never commit this file.
3. For local development set `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api`, `CORS_ORIGIN=http://localhost:3000` and `PORT=4000`.
4. In terminal 1 run `npm run dev:api`; in terminal 2 run `npm run dev`. Open http://localhost:3000. Check http://localhost:4000/api/health. Save a plan and inspect the GuestUser and SavedPlan collections in Atlas. Restart the API and confirm that the same browser retains its scenarios.

The guest session token is random and retained in browser storage, sent in Authorization and hashed before database lookup. It is an anonymous session credential, not a registered account; clearing browser storage loses the session. History is intentionally saved only on explicit user action and capped at 30 scenarios per guest. Do not use this demo to store sensitive data. The database is not required for calculation.

### Production deployment (full stack)
For a single Node hosting service (e.g. Render/Railway):
- Push source to your own GitHub repository (do not push .env).
- Create a Node web service and connect the repository.
- Set the server-side env vars MONGODB_URI (secret) and NEXT_PUBLIC_API_BASE_URL=/api. Leave PORT to the hosting provider. Omit CORS_ORIGIN for same-origin hosting.
- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Add hosting egress IP(s) to Atlas database network access. Do not expose secrets to the frontend.
- Open the service URL, test a SIP and verify persistence in Atlas. The Next static export and Express API are served on the same origin.
- To deploy separately: build the Next frontend with NEXT_PUBLIC_API_BASE_URL pointing to the external API URL, then set CORS_ORIGIN to the frontend origin.

The ChatGPT-hosted live preview uses the same real Next.js static export and localStorage for history. The hosting platform does not run the Node/MongoDB server; connect a real Atlas URI and use the above Node hosting workflow for cloud history. Atlas credentials are deliberately absent. The tests use an injected fake repository to verify API contracts and authorization boundaries without an external database.

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health | Service status |
| POST | /api/calculate | Validated calculation |
| GET | /api/history | Guest saved scenarios |
| POST | /api/history | Validate and store a scenario with server-generated results |
| DELETE | /api/history/:id | Delete one guest-owned scenario |

History endpoints require Authorization: Bearer <random guest token>. Request body for calculate/save: `{"amount":5000,"rate":12,"years":10}`.

## Calculation
Monthly rate r = annual rate / 1200; n = years × 12.
FV = P × (((1+r)^n - 1)/r) × (1+r) (annuity due, beginning-of-month installments).
For r=0, FV=P×n. Principal=P×n; estimated returns=rounded FV−principal. Calculations use stable exponential/logarithmic functions, and round only the final currency value.

Reference example: ₹5,000 per month for 10 years at 12% returns ₹6,00,000 invested, ₹5,61,695 estimated returns and ₹11,61,695 total estimated value.

Inputs: amount ₹100–₹10,00,000 (whole rupees), annual rate 0–30%, period 1–40 whole years. These are demonstration limits, not investment recommendations. Returns are illustrative; no tax, expense ratio, inflation or volatility modeling.

## Folder structure

Install dependencies once with `npm ci` at the repository root. The two npm workspaces share one lockfile.

```
frontend/
  app/              Next.js page, layout and Tailwind styles
  components/       Calculator, charts and history UI
backend/
  app.js            Express routes and validation
  index.js          Standalone Node.js startup
  models.js         MongoDB users and saved plans
  vercel.js         Serverless database connection and Express handler
  tests/            API integration tests
shared/             SIP calculation, validation and formula tests
app/                Next.js page entry points
pages/api/          Next.js API routing adapter
```

Keep the Vercel root directory at the repository root. Run `npm run dev` for the frontend and `npm run dev:api` for standalone Express with the root .env. Run `npm test` for both suites.

Research references: https://kuberzo.com/ and https://kuberzo.com/sip-calculator. The design is inspired by the brand without reproducing its proprietary interface or logo.

### Vercel production
Vercel builds Next.js with an Express API at /api/health, /api/calculate and /api/history.
For Atlas, set MONGODB_URI as a **sensitive server-only** Production variable in Vercel and redeploy.
Use an Atlas database user scoped to readWrite on kuberzo_sip, allow the deployment's outbound
network through Atlas network access, and leave NEXT_PUBLIC_API_BASE_URL unset for automatic
same-origin API selection. Only the route prefix is exposed to the browser.
Without the secret, plans stay in browser storage and the history endpoint returns 503.
Existing browser-only plans are not uploaded automatically. Export them before switching.
