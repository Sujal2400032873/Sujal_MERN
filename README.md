# CloudPulse — Cloud Infrastructure & API Uptime Status Monitor

> Production-ready MERN stack infrastructure monitoring and incident management platform built for the **Frigga Cloud Software Developer Intern** technical assessment.

### Interactive Walkthrough & Screenshots

- 🎥 **[Watch Interactive Walkthrough Recording](docs/demo/cloudpulse-walkthrough.webm)** *(GitHub repository `.webm` recording — or replace this link with a Google Drive / Loom share link)*

| Light Mode Dashboard | Active Critical Incident & Outage Sync | Dark Mode Dashboard |
| :---: | :---: | :---: |
| ![CloudPulse Light Dashboard](docs/screenshots/dashboard-light.png) | ![CloudPulse Active Incident](docs/screenshots/incident-active.png) | ![CloudPulse Dark Dashboard](docs/screenshots/dashboard-dark.png) |

---

## 1. Overview & Problem Statement

Modern cloud teams operate distributed microservices across multiple availability regions (`ap-south-1`, `us-east-1`, `eu-west-1`, `ap-southeast-1`). When an endpoint degrades or experiences downtime, engineers need a single operational control plane that:

1. **Continuously tracks service health and latency** across regions with a 30-day rolling uptime visualization.
2. **Automatically synchronizes incident severity with service availability** — reporting a `critical` incident immediately marks the linked service as `outage`, while resolving all active incidents restores the service to `operational`.
3. **Maintains an auditable timeline** of investigation, root-cause identification, mitigation monitoring, and resolution events.

CloudPulse delivers this workflow in a crisp, Swiss-grid developer interface modeled after Linear, Vercel, and Statuspage — built with **zero CSS frameworks** (pure handcrafted CSS Custom Properties) and a clean RESTful Express + MongoDB architecture.

---

## 2. Key Features & Engineering Highlights

- **Bespoke Swiss-Grid Design System**: Handcrafted CSS tokens (`tokens.css`) supporting persistent Light/Dark mode (`[data-theme="dark"]` in `localStorage`), `Inter` UI typography, and `JetBrains Mono` tabular numerals for latency (`ms`), regions, timestamps, and endpoints.
- **Atomic 30-Segment Sliding Window**: Endpoint health probes (`PATCH /api/services/:id/ping`) update latency jitter and atomically push to `uptimeHistory` with MongoDB `$slice: -30` so history never grows unbounded.
- **Parallel Multi-Endpoint Probing**: `POST /api/services/ping-all` probes all registered endpoints concurrently using `Promise.all`.
- **Automatic Incident-to-Service State Machine**:
  - Creating an incident (`minor` / `major` / `critical`) recalculates parent `Service.status` (`degraded` or `outage`).
  - Resolving an incident checks for any remaining unresolved incidents on that service before restoring `operational` status, preventing premature green states during overlapping incidents.
- **Cascade Integrity**: Deleting a service (`DELETE /api/services/:id`) atomically removes all linked `Incident` documents.
- **Interactive 30-Day UptimeBar**: Hover or keyboard-focus any of the 30 segments to inspect Day 1–30 status tooltips.
- **Resilient Error & Offline Handling**: Centralized Axios response interceptor + Express error middleware (`validateObjectId`, Mongoose `ValidationError`, 404 handler) and an offline recovery view with `"Retry Connection"`.

---

## 3. Tech Stack & System Architecture

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite 5, Axios, Lucide React | Reactive dashboard, modals, toasts, live filtering |
| **Styling** | Handcrafted CSS3 + Custom Properties | Swiss-grid layout, Light/Dark themes, responsive `<900px` collapse |
| **Backend** | Node.js, Express 4, Morgan, CORS | REST API, validation, probe simulation, cascade sync |
| **Database** | MongoDB + Mongoose 8 | Indexed schemas (`Service`, `Incident`), atomic `$slice` updates |

### Architecture Flow

```mermaid
flowchart LR
    UI["React 18 UI<br/>(64/36 Swiss Grid + Modals)"] -->|HTTP / JSON| AX["Axios Client<br/>(Error Interceptor)"]
    AX -->|REST Requests| EXP["Express Router<br/>(/api/services, /api/incidents)"]
    EXP --> MW["Middleware<br/>(validateObjectId, errorHandler)"]
    MW --> CTRL["Controllers<br/>(serviceController, incidentController)"]
    CTRL -->|Atomic Queries & Sync| ODM["Mongoose 8 ODM<br/>(Service & Incident Schemas)"]
    ODM <-->|Read / Write| DB[("MongoDB<br/>cloudpulse")]
```

---

## 4. Complete REST API Reference

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Query / Request Body | Response (`2xx`) |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | — | `{ status: 'ok', uptime, timestamp }` |
| `GET` | `/api/services` | `?region=...&status=...&search=...` | `200` `{ success: true, count, data: Service[] }` |
| `POST` | `/api/services` | `{ name, category, endpointUrl, region }` | `201` `{ success: true, message, data: Service }` |
| `PATCH` | `/api/services/:id/ping` | — | `200` `{ success: true, message, data: Service }` |
| `POST` | `/api/services/ping-all` | — | `200` `{ success: true, message, count, data: Service[] }` |
| `DELETE` | `/api/services/:id` | — | `200` `{ success: true, message, data: { deletedServiceId, deletedIncidentsCount } }` |
| `GET` | `/api/incidents` | — | `200` `{ success: true, count, data: Incident[] }` (active first) |
| `POST` | `/api/incidents` | `{ serviceId, title, severity, message }` | `201` `{ success: true, data: Incident, service: Service }` |
| `PATCH` | `/api/incidents/:id/update` | `{ status, message }` | `200` `{ success: true, data: Incident, service: Service }` |

All invalid ObjectIds, validation failures, and unknown routes return structured JSON:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": ["Endpoint URL must start with http:// or https:// and be a valid URL"]
}
```

---

## 5. Local Setup, Seeding & Running Instructions

### Prerequisites
- **Node.js** `>= 18.x` (tested on `v24.18.0`)
- **MongoDB** *(Optional)* — If a local MongoDB service (`mongodb://127.0.0.1:27017`) or MongoDB Atlas URI is not available, CloudPulse automatically boots a persistent embedded MongoDB instance via `mongodb-memory-server` stored in `server/.mongo-data/`.

### Step 1: Configure & Seed the Backend
```bash
cd cloudpulse/server
npm install
# server/.env defaults:
# PORT=5000
# MONGO_URI=mongodb://127.0.0.1:27017/cloudpulse

npm run seed
npm run dev
```
The seed script inserts **6 cloud services** (*Frigga Core API*, *Mumbai Auth Cluster*, *Primary PostgreSQL RDS*, *Edge CDN Router*, *Object Storage S3-Bridge*, *Billing Webhook Worker*) and **4 realistic incidents** (1 active `major` incident + 3 resolved multi-step incidents). Even if you skip `npm run seed`, the server automatically seeds the initial dataset on first boot when the database is empty.

### Step 2: Start the Frontend Client
Open a second terminal:
```bash
cd cloudpulse/client
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## 6. Testing & Verification Checklist + Known Limitations

### Verification Checklist
- [x] `GET /api/health` reports `{ status: "ok" }` and navbar displays `API Connected`.
- [x] Initial dashboard loads 6 seeded services, 30-day uptime bars, KPI metrics, and 4 timeline incidents.
- [x] Clicking **Ping Now** on a service updates latency jitter, updates `lastChecked`, and appends to the 30-segment bar.
- [x] Clicking **Ping All Endpoints** probes all services in parallel and refreshes the timestamp.
- [x] Filtering by search text, AWS region, and status pills updates the Service Health Matrix dynamically.
- [x] Creating a `critical` incident transitions the Global Banner to **Active Service Disruption** and updates the service badge to `outage`.
- [x] Resolving the active incident via the inline timeline form restores the parent service to `operational` and updates the banner.
- [x] Deleting a service cascades deletion to its linked incidents.
- [x] Light/Dark theme toggle persists across page reloads via `localStorage`.
- [x] Production frontend bundle compiles cleanly via `npm run build`.

### Known Limitations
- **Simulated Health Probes**: `PATCH /api/services/:id/ping` simulates latency jitter and status retention rather than executing outbound SSRF-prone HTTP calls to arbitrary user-supplied URLs from the API server.
- **Polling vs. WebSockets**: Dashboard state updates immediately after every user mutation/ping; real-time background server push via WebSockets/SSE is omitted to keep the architecture lean and stateless.
- **Single-Tenant Scope**: Designed as an internal/public status dashboard without user authentication or RBAC roles.

---

## 7. AI Development Experience (`frigga.code0` VS Code Extension)

During development, the **Code0 (`frigga.code0`)** VS Code extension was used as an engineering pair-programmer across four critical architectural areas, with every suggestion independently verified before acceptance.

### 1. Schema & Atomic Incident-Service Sync
- **Goal**: Guarantee that creating or resolving an `Incident` automatically updates the linked `Service.status` without race conditions or inaccurate downgrades when overlapping incidents exist.
- **How Code0 Helped**: Proposed a `syncParentServiceStatus(serviceId)` helper that queries all remaining unresolved (`status !== 'resolved'`) incidents for the service and computes the worst active severity (`critical` → `outage`, `major`/`minor` → `degraded`, none → `operational`).
- **Independent Verification**: Audited the edge case where a service has both a `critical` and a `minor` incident open simultaneously, confirming that resolving only the `minor` incident keeps the service in `outage` until the `critical` incident is also resolved.
- **Final Outcome**: Implemented `syncParentServiceStatus` in `server/controllers/incidentController.js`, ensuring deterministic state synchronization on both `POST /api/incidents` and `PATCH /api/incidents/:id/update`.

### 2. Sliding-Window Uptime Aggregation
- **Goal**: Maintain an exact 30-entry `uptimeHistory` array per service on every health probe without read-modify-write array race conditions.
- **How Code0 Helped**: Suggested using MongoDB's atomic `$push` with `$each` and `$slice: -30` inside `Service.findByIdAndUpdate(...)` alongside schema-level validation (`arr.length <= 30`).
- **Independent Verification**: Verified against Mongoose 8 validator behavior and checked that `UptimeBar.jsx` pads arrays shorter than 30 entries cleanly on the left (`empty` slots) while indexing Day 1 through Day 30 accurately.
- **Final Outcome**: Implemented `probeServiceById` in `server/controllers/serviceController.js` with strict 30-segment retention and zero unbounded array growth.

### 3. Responsive CSS Grid & Token Audit
- **Goal**: Build a Swiss-grid inspired developer dashboard (`64%` Service Health Matrix / `36%` Incident Timeline) with crisp Light/Dark themes using zero external UI libraries.
- **How Code0 Helped**: Generated the semantic token mapping (`--bg-canvas`, `--bg-surface`, `--status-ok`, `--status-degraded`, `--status-outage`) and suggested `minmax(0, 64fr) minmax(0, 36fr)` to prevent long monospace `endpointUrl` strings from blowing out grid column tracks.
- **Independent Verification**: Audited contrast ratios across `[data-theme="dark"]` and light surfaces, verified `text-overflow: ellipsis` on `.service-endpoint`, and checked the `@media (max-width: 900px)` breakpoint collapse.
- **Final Outcome**: Delivered modular, zero-framework stylesheets (`tokens.css`, `global.css`, `layout.css`, `components.css`, `modals.css`) that maintain layout integrity at both desktop and mobile viewports.

### 4. Error Boundary & Offline Handling
- **Goal**: Ensure invalid MongoDB ObjectIds, Mongoose validation failures, and backend downtime produce clean, actionable feedback instead of unhandled crashes.
- **How Code0 Helped**: Scaffolded the `validateObjectId` middleware, centralized `errorHandler.js` normalization, and an Axios response interceptor that distinguishes network-offline failures from HTTP `4xx/5xx` validation errors.
- **Independent Verification**: Inspected `errorHandler.js` for `ValidationError`, `CastError`, and `11000` duplicate-key branches, and verified `App.jsx` transitions cleanly to the `CloudPulse Backend Offline` panel with a functional **Retry Connection** button when port `5000` is unreachable.
- **Final Outcome**: Reliable end-to-end error propagation from Express middleware to non-intrusive `Toast` alerts and modal inline validation messages.
