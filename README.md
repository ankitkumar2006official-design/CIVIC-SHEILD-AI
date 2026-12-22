# CivicShield AI
### Intelligence for Safer Communities

CivicShield AI is an end-to-end, AI-powered hyperlocal emergency intelligence and response coordination platform developed for the **ATOM AI Hackathon Build Sprint**. It connects **citizens**, **community volunteers**, and **command administrators** with structured AI triage, bilingual (English & Hindi) duplicate detection, interactive geospatial mapping, and real-time notifications.

> **Important Safety Notice:** CivicShield AI clearly distinguishes AI-generated preliminary assessments from administrator-verified emergency information. It never claims emergency services have been dispatched automatically. Absence of reported incidents on the map does **not** guarantee a route or area is safe.

---

## Core Features

- **Three Role-Based Portals:** Citizen, Volunteer, and Administrator dashboards secured with JWT, bcrypt hashing, Zod validation, and strict RBAC (users cannot self-assign `admin`).
- **AI Intelligence Engine (Groq API + Transparent Fallback):**
  - Structured JSON incident classification (`category`, `severity`, `confidence`, `summary`, `translatedSummary`, `detectedLanguage`, `assistanceRequired`, `keywords`, `requiresHumanVerification`).
  - Honest rule-based fallback (`provider: "fallback_rules"`) when `GROQ_API_KEY` is unavailable or unreachable.
  - Multilingual **English & Hindi** support preserving original reports verbatim.
  - Intelligent **duplicate detection** combining MongoDB `2dsphere` geospatial proximity, category, submission timing, text similarity, and optional Groq comparison (links reports for admin review — never deletes).
  - **AI Admin Assistant** grounded strictly in live MongoDB snapshots (never fabricates statistics).
- **Interactive Emergency Map (Leaflet + OpenStreetMap):**
  - Marker clustering (`leaflet.markercluster`), severity colors (`Critical`: Red, `High`: Orange, `Medium`: Yellow, `Low`: Blue), dashed borders for unverified reports, filters by category/severity/verification/date, and permission-based user GPS.
- **Admin Command Centre:** Live KPIs, incident verification/rejection with reason, severity override (marking `admin_verified`), status lifecycle, volunteer assignment, analytics charts (Recharts), user management, notification broadcasts, and immutable audit logs.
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
GROQ_MODEL=llama-3.3-70b-versatile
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
