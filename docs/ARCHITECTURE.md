# CivicShield AI — Architecture Documentation

## High-Level Flow

```
[Citizen / Volunteer / Admin Browser]
   React 18 + Vite + Tailwind + Leaflet + Recharts
         │                     │
         │ REST (Axios + JWT)  │ WebSocket (Socket.IO + JWT)
         ▼                     ▼
   [Express.js API]     [Socket.IO Server]
   Helmet, CORS, Zod,   Rooms: user:<id>, role:<role>
   Rate Limiter, Multer
         │
         ├──► [MongoDB Atlas via Mongoose]
         │      Users, Incidents (2dsphere), Assignments,
         │      Notifications, AuditLogs
         │
         └──► [Groq AI Service]
                Classification, EN/HI Summary,
                Duplicate Comparison, Admin Assistant
                (Transparent rule-based fallback if key absent/unavailable)
```

## Incident Submission Pipeline

1. Citizen submits title, category, description (English/Hindi), optional photos (JPEG/PNG/WebP ≤ 5 MB), optional manual address, and optional GPS/map coordinates.
2. Multer validates MIME type & extension and stores images in `backend/uploads/`.
3. Original report is **persisted first** in MongoDB so data is never lost if AI times out.
4. `groqService.analyzeIncidentWithAI()` returns Zod-validated JSON (`category`, `severity`, `confidence`, `summary`, `translatedSummary`, `detectedLanguage`, `assistanceRequired`, `keywords`, `requiresHumanVerification: true`).
5. `duplicateService.detectPotentialDuplicates()` executes a MongoDB `$near` geospatial query (within 2.5 km, 72h window, same `isDemo` scope), computes token similarity, and optionally refines via Groq. Candidate links are attached to `relatedReports[]` without deleting any report.
6. Notifications are persisted and emitted to `role:admin` sockets.
7. Admin verifies or rejects (with reason), overrides severity (`severitySource: "admin_verified"`), assigns volunteers with safety advisories, and logs every change in `AuditLog`.

## Key Design Principles

- **Separation of AI vs Verified Truth:** `aiAnalysis` is stored and displayed separately from `verificationStatus`, `severitySource`, and `adminNotes`.
- **No Fabricated Coordinates:** Only explicitly captured GPS or map-picker coordinates are saved (`coordinateSource: "gps" | "map_picker" | "none"`).
- **Demo Isolation:** Simulated hackathon records carry `isDemo: true` and are never mixed into duplicate matching with real records. Admins can toggle demo visibility in the top bar.
- **Security Hardening:** Self-registration schema explicitly rejects `role: "admin"`. Socket.IO connections require a verified JWT before joining user/role rooms.
