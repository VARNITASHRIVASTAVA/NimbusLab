# Verification notes

Automated checks run using Node 24:
- 9 tests passed (8 pure-engine tests, one HTTP integration test with many assertions).
- Official capacities and placement rules, resource exhaustion and RAM-specific rejection.
- VM creation, stop, restart with automatic relocation or rejection, termination.
- Migration capacity checks, migration events and billing continuity.
- Tenant isolation, rejection of spoofed tenant ownership and unauthorized actions.
- Billing for multiple running periods, including open period and termination.
- Consolidation, host wake-up, energy estimates, history.
- HTTP login, invalid token, role checks, concurrent allocation (six requests for four full-size placements; exactly four succeed), persistent file re-read, REST commands.
- JavaScript syntax checks passed for backend and frontend.

Limitations:
- Tests run against local file mode; the live MongoDB Atlas connection, MongoDB compare-and-swap under real concurrent load and actual cloud deployment require your account and must be verified by you.
- A Chromium browser executable was not available in the execution environment, so end-to-end browser rendering and Windows batch execution have not been verified here. Use the manual steps in SETUP_GUIDE.md after extracting on Windows.
- No 800-user load test has been performed. The README explains the design and scale limitations.
- The personal variant has not been applied because the official mapping was not provided.
