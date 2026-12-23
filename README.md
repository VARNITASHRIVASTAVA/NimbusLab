# NimbusLab

## 1. Project overview
- **Name:** NimbusLab
- **Student:** [YOUR NAME]
- **University roll number:** [YOUR ROLL NUMBER]
- **Problem:** 1 - NimbusLab
- **Summary:** Simulated IaaS console for VM provisioning, resource pooling, tenant isolation and measured billing.

This is an educational simulation: no real VMs are provisioned and no actual money is charged. Review and personalize the AI-assisted baseline before submission. The college's personal-variant mapping was not supplied; confirm it with your instructor, then apply it in `backend/config.js` or the appropriate module.

## 2. System parameters
All official parameters live in `backend/config.js`.

| Parameter | Value |
|---|---|
| Physical hosts | 4 |
| CPU per host | 16 physical cores |
| CPU overcommit | 1.5 (24 allocatable vCPU per host) |
| RAM per host | 32 GB; no overcommit |
| Default placement | Best-Fit; admin can choose First-Fit |
| CPU charge | ₹3 per vCPU-hour |
| RAM charge | ₹0.50 per GB-hour |
| OS catalogue | Ubuntu, Debian, Windows Server, Rocky Linux |

Best-Fit minimizes the sum of normalized remaining CPU and RAM after placement, with host ID as a tie-breaker; First-Fit uses host order. After consolidation, either algorithm prefers fitting powered-on hosts before waking an empty powered-off host. This preference is a documented design choice. A restarted VM first attempts its original host. If that host cannot fit it, the active policy places it elsewhere, or the server rejects it. The simulation records all running periods at millisecond precision.

## 3. Technical architecture

![Cloud deployment architecture](docs/Architecture.png)

| Layer | Technology | Service model and purpose |
|---|---|---|
| Frontend | Plain HTML, CSS and JavaScript on Vercel | Managed static hosting (PaaS-like); serves browser UI |
| Backend | Node.js + Express on Render | PaaS; hosts REST API, placement, lifecycle and billing logic |
| Database | MongoDB Atlas | Managed database / DBaaS (a PaaS specialization); persists hosts, VMs, policy, events and snapshots |
| Object storage | Not needed | No file uploads |
| Simulated cloud | NimbusLab | IaaS concepts: virtual hosts, pooled resources, self-service and usage metering |

The frontend is deliberately framework-free (allowed by the brief), so there is no React build step. Express serves the same frontend for local practice. Three fixed educational accounts are configured through environment variables: admin, tenant1 and tenant2. Passwords are salted and hashed in memory at process startup; only signed 8-hour session credentials reach the browser. The env variable named JWT_SECRET is a signing secret for a compact HMAC token (not a standards-compliant JWT). Tenant authorization is enforced on every backend request. No application data relies on the browser or server disk for the cloud deployment.

MongoDB stores the small simulation as a single document: a read/modify/replace uses its revision number for atomic compare-and-swap. Under concurrent requests the loser re-reads and retries; the entire resource allocation and event history update commits together. Local mode uses a serialized file store for practice only.

## 4. Proof of zero cost
Planned platforms: Vercel Hobby, Render free web service, MongoDB Atlas M0/free tier and a public GitHub repository. Follow the institution's no-card policy. Platform availability and quotas must be confirmed during deployment. **Student: confirm below only after your own deployment:**
- [ ] I used only the free plans listed above.
- [ ] I entered no payment card and started no paid plan.
- [ ] I verified the real frontend, API and database remained operational.

## 5. Scaling to 800 users
Static frontend assets can be cached at the edge. The Express API is stateless in MongoDB mode, so more API instances can accept requests. MongoDB persists the shared state and its revision guard prevents over-allocation even across instances. A free API instance, password hashing, database connection limits and contention on the one simulator document are potential bottlenecks. Free-tier cold starts may add latency. The API returns 503 after bounded retries under heavy contention. A production implementation would separate hosts/VMs/events into indexed collections, use database transactions or per-host atomic counters and background metering, paginate logs, introduce a distributed rate limiter and load-test scaling. The current project is a small educational simulation, not a measured guarantee for 800 simultaneous users. Capacity stays at four hosts even with 800 users; extra VM requests must be rejected when no host fits. The sample caps at 1,000 VM records and 15,000 events to avoid unbounded document growth; actual capacity depends on record size.

## 6. Setup and API

### Windows quick start
1. Extract ZIP. Open the inner NimbusLab folder in VS Code.
2. Confirm `node -v` is at least 20. Use Node.js LTS.
3. Double-click `setup.bat` (or run `npm ci` then `npm run setup`).
4. Open the generated `.env` (never upload it). Copy the admin password.
5. Double-click `start.bat` or run `npm start`. Open http://localhost:5000.
6. Sign in as Administrator using ADMIN_PASSWORD. Use TENANT1_PASSWORD or TENANT2_PASSWORD for other accounts.
7. Run `npm test` or `test.bat`. Stop the server with Ctrl+C.

No database setup is required for local practice. Data persists in ignored `data/state.json`. This is not eligible as cloud persistence for assessment. For actual deployment, use MongoDB mode; local data will not automatically migrate. Local mode is a single-process development mode, not safe for multiple workers. To reset practice data, stop the server and delete only `data/state.json` after making a backup if desired.

### Environment variables

| Name | Purpose |
|---|---|
| PORT | Local server port, Render supplies its own |
| STORE | local for practice, mongodb for assessed cloud deployment |
| MONGO_URI | Atlas connection string with DB user and encoded password |
| MONGO_DB | Database name, e.g. nimbuslab |
| JWT_SECRET | Random secret of at least 32 characters; generated by setup |
| ADMIN_PASSWORD | Administrator password |
| TENANT1_PASSWORD | Tenant 1 password |
| TENANT2_PASSWORD | Tenant 2 password |
| ROLL_NO | Full university roll number |
| FRONTEND_ORIGIN | Exact Vercel URL origin, with https and no trailing slash |

All variable names are in `.env.example`. Render supplies RENDER_GIT_COMMIT; for other deployment systems set GIT_COMMIT to the actual deployed commit hash.

### REST API
Authenticated endpoints require `Authorization: Bearer <token>`. Responses are JSON.

| Method | Endpoint | Access / body |
|---|---|---|
| GET | /health | Public; roll_no, problem, commit, database and status |
| POST | /api/auth/login | Public; username, password |
| GET | /api/me | Current account |
| GET | /api/config | Config and visible tenants |
| GET | /api/dashboard | Consistent snapshot of accessible data |
| GET | /api/hosts | Admin |
| GET | /api/vms | Admin sees all, tenants see own |
| POST | /api/vms | name, tenant, cpu (integer), ram (integer), image; tenant account cannot spoof ownership |
| PATCH | /api/vms/:id | action: start, stop, terminate, migrate; migrate requires admin and targetHost |
| GET | /api/tenants/:id/bill | Admin or matching tenant; includes every running period |
| GET | /api/events | Role-filtered last 200 events |
| GET | /api/settings | Active policy |
| PATCH | /api/settings | Admin; policy: Best-Fit or First-Fit |
| GET | /api/history | Admin; resource history |
| POST | /api/consolidate | Admin; estimated energy savings |

Example VM: `{"name":"Python Lab","tenant":"tenant1","cpu":4,"ram":8,"image":"Ubuntu 24.04 LTS"}`.
Example migration: `{"action":"migrate","targetHost":"host-2"}`.
Errors: 400 malformed input, 401 invalid session, 403 restricted operation, 404 inaccessible or absent VM, 409 resource/lifecycle conflict, 503 contention.

### Deployment
Read [Windows and deployment guide](docs/SETUP_GUIDE.md) and complete your roll number, GitHub link and cloud environment values. Verify that `/health` returns the correct hash and `database: "mongodb"` and that test accounts can sign in from the Vercel site.

### Bonus features
- **Consolidation:** evacuates low-utilization hosts only if all running VMs can fit; powers down empty hosts while retaining at least one online host. A new VM may wake a host. Energy saving uses a clearly labelled assumption of 200 W per powered-on host; not real telemetry.
- **Heatmap:** last 120 event-driven utilization snapshots (UI shows latest 20). Hover for timestamp and allocated CPU/RAM percentage. Not periodic measured workload telemetry.
- Auto-scaling and optional AI provisioning are not implemented.

## 7. Important links
Fill these after deploying, not before.
- Live demo: [YOUR VERCEL URL]
- Backend health: [YOUR RENDER URL]/health
- GitHub repository: [YOUR PUBLIC REPO URL]
- Demo video: [YOUR VIDEO URL]

## 8. Declaration
AI assistance: ChatGPT generated the initial source code, automated tests, UI, architecture and setup/viva documentation. Student must review, test, personalize and explain the implementation, and disclose any other tools. Do not make a claim of wholly unaided authorship. Confirm the personal roll-number variant and permitted commit window with the official class group. Complete the college's declaration truthfully only when you meet its requirements.
