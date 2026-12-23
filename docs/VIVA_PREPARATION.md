# NimbusLab | Viva preparation

Practice these explanations in your own words. During the viva be ready to open any source file, explain it and modify a parameter live.

1. **What is simulated?** Hosts, VM lifecycles, usage and bills are database records. No physical hardware is provisioned. The application itself uses real managed cloud deployment.
2. **Why 24 vCPU?** 16 physical cores × 1.5 overcommit = 24 allocatable virtual CPU units; RAM remains at 32 GB because RAM is not overcommitted.
3. **Why Best-Fit?** Filter hosts that meet both CPU and RAM; rank by normalized remaining capacity. It tends to pack VMs. First-Fit chooses the first eligible host. After consolidation we prefer already-powered hosts to save energy.
4. **How are stopped VMs handled?** They retain their host assignment and metadata but use no resources. To start, check their old host; if full, choose another host or reject.
5. **What is live migration here?** A simulated running VM changes host atomically, provided destination resources fit. No STOP/START event is created; its bill continues uninterrupted.
6. **What stops over-allocation?** Used capacity is derived from running VMs. The cloud store writes with an expected revision. Simultaneous requests that lose the revision race retry on fresh state. No partial update of the VM and event.
7. **How does tenant isolation work?** HMAC-signed token identifies a fixed account, the server filters VMs and bills by tenant. Tenants cannot spoof ownership or use admin operations. Buttons alone are not security.
8. **How are passwords stored?** Private env values remain server-side; scrypt with per-process salts produces in-memory hashes for comparisons. The browser receives a signed session token, never passwords in responses. HTTPS is required online.
9. **Billing example:** 4 vCPU and 8 GB RAM cost 4×3 + 8×0.5 = ₹16/hour. Two running hours, then a stop, then three running hours results in ₹80. Creation-to-now time is wrong. Log timestamps represent running periods.
10. **Why database persistence?** A restart does not wipe the MongoDB document; in contrast local mode is only practice. The final deployment must use STORE=mongodb.
11. **What is /health?** Public JSON proving service availability and identifying the actual deployed source revision and roll number. It also checks database connectivity.
12. **Where are cloud models?** Actual frontend and API run on managed hosting / PaaS, Atlas is DBaaS, the app demonstrates simulated IaaS.
13. **What is elasticity?** For the web app, add stateless API replicas to handle more requests. For the simulation, powered-off hosts can wake if demand requires them; the four-host resource pool remains limited.
14. **How would it scale to 800 users?** Static frontend cache, more API replicas, pooled DB connections. Single-document contention and free tier limits become bottlenecks; use indexed separate collections and atomic per-host reservations/transactions, paginate events, distributed rate limiting and load tests. Never promise this demo has passed an 800-user load test.
15. **What does consolidation do?** Try to move every running VM off a candidate source host. If all fit elsewhere, migrate and mark source off. If any cannot fit, skip. The 200 W/host energy value is an assumption.
16. **What does the heatmap measure?** Allocated CPU and RAM fractions at event snapshots, not actual CPU utilization or periodic hardware telemetry.
17. **What AI did you use?** Disclose ChatGPT-generated baseline and explain the real changes, testing and learning you personally did.

## File map
- backend/config.js: official constants, prices, catalogue and energy assumption.
- backend/engine.js: pure placement, VM operations, billing, snapshots and consolidation.
- backend/store.js: local serialized persistence and MongoDB optimistic concurrency.
- backend/server.js: Express routes, authentication, authorization, validation, CORS and static local UI.
- backend/setup.js: generates local secrets without overwriting existing .env.
- frontend/index.html: app shell, frontend/config.js: API URL, frontend/style.css: styling, frontend/app.js: screen rendering and API calls.
- tests/engine.test.js: deterministic model tests. tests/api.test.js: HTTP integration tests.

## Live change exercise
Find CPU_RATE in backend/config.js. For practice, change it from 3 to 4, restart locally, calculate expected new bill. Existing periods are re-priced because the educational model assumes a constant rate. Undo the change before the final assessment unless asked by evaluator. Try changing DEFAULT_POLICY and creating a fresh practice database; existing persisted settings do not change automatically. Try changing HOST_WATTS and explain the difference in simulated savings.

## Further personal work
Ask for your actual personal variant, apply it, and show where it is implemented. Review the best-fit scoring choice. Run tests, explore edge cases, change the UI to your preferred original design, and make honest commits. Never falsely declare the AI-generated baseline as entirely unaided work.
