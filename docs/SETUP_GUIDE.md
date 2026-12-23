# NimbusLab | Windows setup and cloud deployment

## A. Start it on your computer (about 5–10 minutes once Node is installed)
1. Right-click the ZIP in Downloads → Extract All. Open the extracted folder.
2. Open VS Code → File → Open Folder → select the **NimbusLab** folder containing package.json.
3. Double-click setup.bat in File Explorer. Wait for "Setup complete". This installs locked dependencies and generates a private .env file. Do not use setup.bat to overwrite existing passwords.
4. In VS Code open .env. Note ADMIN_PASSWORD, TENANT1_PASSWORD and TENANT2_PASSWORD. Replace YOUR_ROLL_NUMBER with your full roll number. Do not share these values publicly.
5. Double-click start.bat. It opens the browser at http://localhost:5000. If the server is still starting on the first page load, refresh the browser.
6. Choose Administrator and enter ADMIN_PASSWORD from .env.
7. Create VM → name "Python Lab", Tenant 1, 4 vCPU, 8 GB, Ubuntu → Create VM. Host 01 should show 4/24 vCPU and 8/32 GB RAM.
8. Go to Virtual machines → Migrate → choose a different host → Migrate VM. Try Stop, Start and then Terminate. Check Usage & billing and Event log.
9. Create a VM for Tenant 1. Sign out, sign in as Tenant 2, verify that the Tenant 1 VM is not shown. Sign back in as admin. Test Efficiency / Consolidate hosts.
10. Run test.bat (or use terminal: npm test). Stop the server with Ctrl+C in its console. Your local VM data survives a restart.

Alternative terminal commands from the folder:
```powershell
npm ci
npm run setup
npm start
```
If PowerShell blocks npm.ps1, use `npm.cmd` instead or select the Command Prompt terminal profile in VS Code. Use Node 20+; if the port is occupied set PORT=5001 in .env and use http://localhost:5001 manually.
If network installation fails, check internet access and retry npm ci. Do not enter payment details.

## B. Connect MongoDB Atlas
1. Sign in to Atlas (https://www.mongodb.com/atlas) with your own acceptable account.
2. Create a free M0 database deployment. Do not select a paid tier or add a card.
3. Under Database Access, add a database user with a strong password and access to your nimbuslab database. Use an application user, not an Atlas account password.
4. Under Network Access, allow your computer's public IP for testing. For Render, use its supported outbound ranges from the platform if available; only if necessary for a dynamic-IP educational demo, allow 0.0.0.0/0 temporarily and require a strong, restricted database credential. Remove broad access when finished.
5. Choose Connect → Drivers → Node.js, copy the URI and insert the database user's password. Percent-encode special characters in URI passwords (e.g. @ becomes %40). Never commit the connection string.
6. In .env set STORE=mongodb, MONGO_URI=your_actual_uri and MONGO_DB=nimbuslab. Restart the server using start.bat.
7. Visit http://localhost:5000/health and confirm database is mongodb. Create a fresh VM, stop and restart the server, verify the VM is still present. Local practice records do not migrate automatically.

## C. GitHub (your account)
1. Make a public repository named nimbuslab (empty; no initial README if using CLI).
2. Confirm .gitignore contains .env and data/ and node_modules/. Check the status before pushing.
3. After reviewing and personalizing the code, from the project root:
```bash
git init
git add .
git status
git commit -m "Initialize reviewed NimbusLab project"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/nimbuslab.git
git push -u origin main
```
If Git asks to set your identity, configure your own name and GitHub email. GitHub may ask you to authenticate via browser or Git Credential Manager. Do not fabricate a commit history; make real incremental changes and commits within the authorized timeline.

## D. Backend on Render
1. Sign in at https://render.com and choose New Web Service. Connect your GitHub repository.
2. Select a free instance. Runtime: Node; root directory: repository root (leave blank). Build command: npm ci. Start command: npm run start:cloud.
3. In Environment, add STORE=mongodb; MONGO_URI; MONGO_DB=nimbuslab; JWT_SECRET; ADMIN_PASSWORD; TENANT1_PASSWORD; TENANT2_PASSWORD; ROLL_NO. Use strong private values generated locally; do not set PORT unless required.
4. Deploy. Copy the HTTPS service URL. Open its /health endpoint. Verify roll number, problem 1, actual Git commit and mongodb mode.
5. The entire UI is also served by Render for troubleshooting. The separately hosted frontend in the next step satisfies your college's frontend hosting plan.
6. Free services may sleep and take time to wake up; visit the app daily during evaluation.

## E. Frontend on Vercel
1. In VS Code edit frontend/config.js: change the empty API URL to your Render URL, for example:
```javascript
window.NIMBUS_API = "https://YOUR_SERVICE.onrender.com";
```
2. Commit and push this genuine deployment configuration change. (The same hosted backend will now use this exact public API URL when serving its local copy.)
3. Sign in at https://vercel.com → Add New Project → import repository.
4. Framework preset: Other; root directory: frontend. No install or build command needed for this plain website; if the dashboard asks for output directory use the frontend root (.). Deploy on free Hobby plan.
5. Copy the resulting HTTPS URL. In Render Environment add FRONTEND_ORIGIN set to that exact origin without a trailing slash (https://your-project.vercel.app). Save the change and redeploy before the submission deadline.
6. Visit the Vercel URL, sign in, create a VM, confirm persistence and administrator/tenant views.
7. Visit Render /health again. Confirm the commit matches the GitHub revision used by your final project. Complete all links and your name in README and update the repository before the deadline. Do not redeploy after the college cutoff.

## F. Final checklist
- [ ] Instructor confirmed the roll-number-specific personal variant; applied and tested it.
- [ ] All eight core requirements work and both bonus features are demonstrated.
- [ ] Test admin and both tenant credentials supplied through the official evaluator submission form only.
- [ ] GitHub repo public, .env/data/node_modules absent, genuine commit history.
- [ ] Vercel frontend reachable; Render /health correct; Atlas persistence verified.
- [ ] README includes accurate name, roll number, actual links, zero-cost confirmation and AI declaration.
- [ ] Architecture.png attached; 2–3 minute demo video uploaded with view access.
- [ ] App remains live for seven days past the deadline. No unauthorized redeploys.
- [ ] You can change a parameter in config.js, explain every part, and discuss 800 concurrent users.

## Troubleshooting
- "Cannot reach backend": Check start.bat is running; hosted mode needs correct API URL and FRONTEND_ORIGIN.
- "Invalid username or password": use corresponding .env password for the selected account.
- "Server or database unavailable": check Render logs (do not disclose secrets), Atlas cluster state, URI encoding and network access.
- "No host has..." means the simulator is correctly rejecting an allocation. Stop an existing VM or request a smaller size.
- /health shows YOUR_ROLL_NUMBER or local-development: fill your real roll number and deploy from your real Git repository.
- Vercel login error: ensure backend origin equals the deployed frontend origin, and both services are using HTTPS.
- A personal variant was not supplied; do not invent it. Ask the official class group for the rule.
