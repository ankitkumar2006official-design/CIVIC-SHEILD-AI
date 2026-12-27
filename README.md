# CivicShield AI
### Intelligence for Safer Communities

**Live Application (Frontend):** [https://civic-sheild-ai.vercel.app/](https://civic-sheild-ai.vercel.app/)

CivicShield AI is an end-to-end, AI-powered hyperlocal emergency intelligence and response coordination platform developed for the **ATOM AI Hackathon Build Sprint**. It connects **citizens**, **community volunteers**, and **command administrators** with structured AI triage, bilingual (English & Hindi) duplicate detection, interactive geospatial mapping, and real-time notifications.

> **Important Safety Notice:** CivicShield AI clearly distinguishes AI-generated preliminary assessments from administrator-verified emergency information. It never claims emergency services have been dispatched automatically. Absence of reported incidents on the map does **not** guarantee a route or area is safe.

---

## Core Features

- **Three Role-Based Portals:** Citizen, Volunteer, and Administrator dashboards secured with JWT, bcrypt hashing, Zod validation, and strict RBAC (users cannot self-assign `admin`).
- **Advanced AI Intelligence Engine (Groq `openai/gpt-oss-120b` + Transparent Fallback):**
  - Multilingual **English, Hindi, and Hinglish** classification (`Road accident` added), severity rationale (`explanation`), `missingInfo`, `verificationPriority`, and `recommendedSkills`.
  - Honest **Image Intelligence** disclosure (`visionSupported: false` when a text-only model is configured — never fabricates vision analysis).
  - Intelligent **duplicate detection** (geospatial `$near` + category + timing + token + Groq cross-lingual comparison) and neutral **suspicious/review flag detection** (never deletes or accuses users of fraud).
  - **AI Admin Copilot** grounded strictly in live MongoDB snapshots.
- **Upgraded Citizen Portal & Emergency SOS:** Dark/light theme, collapsible sidebar + breadcrumbs, voice reporting (`en-IN` / `hi-IN` Web Speech API), photo & optional MP4/WebM video uploads, incident timeline, additional evidence submission, downloadable report, avatar upload, password change, saved locations, notification preferences, and consent-gated **SOS page** with official helplines (`112`, `101`, `108`, `100`).
- **Advanced GIS Hazard Map:** Fullscreen mode, map/list view toggle, density heatmap layer toggle, verified facilities layer toggle, search, category/severity/verification/date filters, clustering, and permission-based GPS.
- **Resource Directory, Live Weather & Analytics Export:**
  - `/facilities` Emergency Resource Directory with admin verification workflow.
  - `/weather` Live **Open-Meteo** weather observations, 3-day precipitation forecast, and model-generated rainfall risk indicator.
  - `/admin/analytics` Verification rate, average resolution time from stored timestamps, 7-day trend, and formula-safe **CSV export**.
  - Intelligent volunteer assignment recommendations scored by availability, skill match, and workload (requires admin confirmation).
- **Volunteer Coordination:** Availability & skills profile, assignment requests with explicit safety warnings, accept/decline/in-progress/complete workflow, and history.
- **Real-Time Notifications:** Authenticated Socket.IO rooms persisted in MongoDB.
- **Hackathon Demo Mode:** Clearly labelled simulated incidents (`isDemo: true`), English + Hindi linked duplicate pair, seeded accounts, and one-click admin reset.

---

## Project Structure

```
CIVICSHIELD AI/
├── backend/              # Node.js + Express + Mongoose + Socket.IO + Groq AI
├── frontend/             # React + Vite + Tailwind + Framer Motion + Leaflet + Recharts
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DATABASE.md
│   └── DEPLOYMENT.md
├── render.yaml           # Render backend deployment blueprint
└── README.md
```

---

## Quick Start (Local Development)

### Prerequisites
- Node.js 18+ (tested on Node 26)
- A **MongoDB Atlas** cluster (or local MongoDB instance)
- Optional: **Groq API Key** from https://console.groq.com/keys (falls back transparently to rule-based engine if omitted)

### 1. Configure Environment Variables

Copy example env files and fill in your credentials (never commit `.env` files):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**Backend (`backend/.env`):**
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/civicshield?retryWrites=true&w=majority
JWT_SECRET=<strong-random-string-at-least-32-chars>
GROQ_API_KEY=<your-groq-api-key-optional>
GROQ_MODEL=openai/gpt-oss-120b
CLIENT_URL=http://localhost:5173
ALLOW_DEMO_RESET=true
```

**Frontend (`frontend/.env`):**
```env
VITE_API_URL=http://localhost:5000
```

### 2. Install Dependencies

> On Windows PowerShell where script execution policy blocks `npm.ps1`, use `npm.cmd`.

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Seed Demo Data (Recommended for Hackathon Presentation)

```bash
cd backend
npm run seed:demo
```

To wipe and regenerate only simulated (`isDemo: true`) records:

```bash
npm run seed:demo -- --reset
```

### 4. Run Backend & Frontend

Terminal 1 (Backend API + Socket.IO):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend Vite dev server):
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`.

### 5. Run API Smoke Tests

With the backend running and demo data seeded:
```bash
cd backend
npm run test:api
```

---

## Seeded Demo Credentials (Simulated)

| Role | Email | Password |
|------|-------|----------|
| Citizen | `citizen.demo@civicshield.local` | `DemoUser@123` |
| Volunteer 1 | `volunteer.demo@civicshield.local` | `DemoUser@123` |
| Volunteer 2 | `volunteer2.demo@civicshield.local` | `DemoUser@123` |
| Administrator | `admin.demo@civicshield.local` | `DemoAdmin@123` |

*(These accounts are clearly flagged `isDemo: true`. Change or remove them before any production rollout.)*

---

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [REST & Socket.IO API Reference](docs/API.md)
- [Database Schema](docs/DATABASE.md)
- [Deployment Guide (Vercel + Render + MongoDB Atlas)](docs/DEPLOYMENT.md)
