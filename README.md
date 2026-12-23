# NimbusLab – Mini IaaS Cloud Console

## 1. Project Overview

- **Student Name:** Varnita Shrivastava
- **University Roll Number:** 2500321540217
- **Problem Chosen:** Problem 1 – NimbusLab
- **Course:** Fundamental Cloud Computing (25VA302)
- **Project Summary:** A simulated IaaS console for VM provisioning, resource allocation, tenant isolation and usage-based billing.

NimbusLab simulates a cloud infrastructure management platform that enables administrators and tenants to manage virtual machines, monitor resources and calculate usage-based costs. All virtual machines and billing operations are simulated.

## 2. System Parameters

| Parameter | Value |
|---|---|
| Physical hosts | 4 |
| Physical CPU cores per host | 16 |
| RAM per host | 32 GB |
| CPU overcommit ratio | 1.5 |
| Virtual CPU per host | 24 vCPU |
| Total virtual CPU capacity | 96 vCPU |
| Total RAM capacity | 128 GB |
| Default placement algorithm | Best-Fit |
| Alternative placement algorithm | First-Fit |
| CPU billing rate | ₹3/vCPU/hour |
| RAM billing rate | ₹0.50/GB/hour |

All system parameters are defined in `backend/config.js` for easy configuration.

### Implemented Features

- Physical host monitoring dashboard.
- Virtual machine creation and resource allocation.
- Best-Fit and First-Fit placement algorithms.
- VM start, stop and termination.
- Live VM migration.
- Administrator and tenant authentication.
- Tenant isolation.
- Event logging and usage-based billing.
- REST API.
- Persistent cloud database.

### Bonus Features

- Host consolidation with estimated energy savings.
- Historical resource utilization heatmap.

## 3. Technical Architecture

![NimbusLab Architecture](docs/Architecture.png)

| Layer | Technology | Deployment Platform | Service Model |
|---|---|---|---|
| Frontend | HTML, CSS, JavaScript | Vercel | Managed hosting / PaaS |
| Backend | Node.js, Express.js | Render | PaaS |
| Database | MongoDB | MongoDB Atlas | DBaaS |
| Version control | Git | GitHub | SaaS |

The frontend communicates with the backend through HTTPS REST APIs. The backend handles authentication, VM placement, lifecycle management, migration and billing. MongoDB Atlas provides persistent storage for virtual machines, physical hosts, events and utilization records.

NimbusLab demonstrates the IaaS service model while running on managed public cloud services.

## 4. Proof of Zero Cost

| Cloud Service | Plan |
|---|---|
| Vercel | Hobby |
| Render | Free Web Service |
| MongoDB Atlas | Free Cluster |
| GitHub | Free Public Repository |

I used free-tier cloud services for this project.

Payment declaration: [Confirm that no payment card was entered and no paid plan was started.]

## 5. Scaling to 800 Users

If 800 users access NimbusLab simultaneously, the backend and database may experience increased request volume and resource contention.

The application uses a stateless backend with persistent MongoDB storage. Atomic, revision-based database updates prevent simultaneous VM requests from over-allocating resources.

The application could be scaled using:

- Horizontal scaling of backend instances.
- Load balancing.
- Database indexing and optimized queries.
- Connection pooling.
- Distributed rate limiting.
- Content delivery networks.

The existing free-tier deployment and single-document database design may become bottlenecks under heavy traffic. Supporting 800 concurrent users would require further optimization and load testing.

## 6. Setup and API Documentation

### Prerequisites

- Node.js (version 24 recommended)
- VS Code
- Git
- MongoDB Atlas account

### Local Installation

Clone the repository:

```bash
git clone https://github.com/VARNITASHRIVASTAVA/NimbusLab.git
cd NimbusLab
```

Install dependencies:

```bash
npm install
```

Generate the environment configuration:

```bash
npm run setup
```

Configure the `.env` file with the required environment variables.

Start the application:

```bash
npm start
```

Open http://localhost:5000 in your browser.

For Windows, `setup.bat` and `start.bat` are also provided.

### Environment Variables

| Variable | Purpose |
|---|---|
| PORT | Backend server port |
| STORE | Local or MongoDB storage mode |
| MONGO_URI | MongoDB connection string |
| MONGO_DB | Database name |
| JWT_SECRET | Session token signing secret |
| ADMIN_PASSWORD | Administrator password |
| TENANT1_PASSWORD | Tenant 1 password |
| TENANT2_PASSWORD | Tenant 2 password |
| ROLL_NO | University roll number |
| FRONTEND_ORIGIN | Authorized frontend URL |

Sensitive credentials are stored in environment variables and excluded from the GitHub repository.

### REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Service health and deployment information |
| POST | `/api/auth/login` | Authenticate user |
| GET | `/api/me` | Current user information |
| GET | `/api/config` | System configuration |
| GET | `/api/dashboard` | Dashboard information |
| GET | `/api/hosts` | Physical host information |
| GET | `/api/vms` | List virtual machines |
| POST | `/api/vms` | Create a virtual machine |
| PATCH | `/api/vms/:id` | Start, stop, terminate or migrate a VM |
| GET | `/api/tenants/:id/bill` | Tenant usage and billing |
| GET | `/api/events` | Event history |
| GET | `/api/settings` | Placement policy |
| PATCH | `/api/settings` | Update placement policy |
| GET | `/api/history` | Resource utilization history |
| POST | `/api/consolidate` | Consolidate physical hosts |

Protected endpoints require authentication.

### Testing

Run the automated test suite:

```bash
npm test
```

**Automated test results:** 9 tests passed, 0 failed.

The npm dependency audit reported zero known vulnerabilities after updating the MongoDB driver.

## 7. Important Links

- **Live Application:** https://nimbuslab-frontend-seven.vercel.app/
- **Backend:** https://nimbuslab-11uk.onrender.com/
- **Health Endpoint:** https://nimbuslab-11uk.onrender.com/health
- **GitHub Repository:** https://github.com/VARNITASHRIVASTAVA/NimbusLab
- **Demo Video:** (https://drive.google.com/file/d/1oCrig_NQcXUYO40vgcjrlRh1YdZLqmfd/view?usp=drivesdk)
- **Architecture Diagram:** [View Architecture](docs/Architecture.png)

## 8. Declaration and AI Usage

This project was developed for the Cloud Hackathon 2026 under Problem 1 – NimbusLab.

ChatGPT was used to generate the initial source code, user interface, automated tests, architecture diagram and documentation, and to assist with debugging and deployment instructions.

I personally configured the development environment, connected MongoDB Atlas, resolved deployment issues, uploaded the project to GitHub and deployed the application using Render and Vercel.

I acknowledge the AI assistance used in this project and take responsibility for reviewing, testing, understanding and personalizing the implementation before submission.

**Student:** Varnita Shrivastava

**University Roll Number:** 2500321540217
**Branch-Section:** CSE-DS A