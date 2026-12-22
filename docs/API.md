# CivicShield AI — API Reference

Base URL: `<VITE_API_URL>/api`  
Auth header: `Authorization: Bearer <jwt_token>`

## Health & Demo
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | Public | Server, DB connection, and AI mode status |
| GET | `/demo/info` | Public | Demo credentials & walkthrough steps |
| POST | `/demo/reset` | Admin | Reset simulated (`isDemo: true`) records |

## Authentication
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | Public | Register `citizen` or `volunteer` (never `admin`) |
| POST | `/auth/login` | Public | Authenticate & receive JWT |
| GET | `/auth/me` | Any | Current authenticated user profile |
| PATCH | `/auth/profile` | Any | Update name, phone, location, volunteer skills/availability |

## Incidents
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/incidents/public` | Public | Verified incidents only (no PII) for map preview |
| POST | `/incidents` | Any | Submit report (`multipart/form-data`, up to 4 images), runs AI + duplicate detection |
| GET | `/incidents` | Any | List verified incidents (admins see all) with filters & pagination |
| GET | `/incidents/my-reports` | Any | Reports submitted by current user |
| GET | `/incidents/nearby?lat=&lng=&radiusMeters=` | Any | Geospatial query for verified nearby incidents |
| GET | `/incidents/:id` | Owner/Assigned/Admin | Full detail by Mongo ID or `reportId` |
| PATCH | `/incidents/:id/status` | Admin | Transition incident status + audit log + notify citizen |

## AI Intelligence Engine
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/ai/status` | Public | Active AI engine (`groq` or `fallback_rules`) & model |
| POST | `/ai/analyze-incident` | Any | Run structured classification & EN/HI summary |
| POST | `/ai/detect-duplicates` | Any | Check candidate related reports |
| POST | `/ai/assistant` | Admin | Answer operational questions strictly from live MongoDB snapshot |

## Admin Command Centre
All endpoints require `admin` role.
- `GET /admin/dashboard`
- `GET /admin/incidents`
- `PATCH /admin/incidents/:id/verify`
- `PATCH /admin/incidents/:id/severity`
- `POST /admin/incidents/:id/notes`
- `GET /admin/analytics`
- `GET /admin/volunteers`
- `GET /admin/users`
- `PATCH /admin/users/:id/status`
- `GET /admin/assignments`
- `POST /admin/assignments`
- `GET /admin/audit-logs`
- `POST /admin/notifications/broadcast`

## Volunteer Coordination
- `GET /volunteer/assignments`
- `PATCH /volunteer/assignments/:id` (`accepted` / `declined` / `in_progress` / `completed`)
- `GET /volunteer/profile`

## Notifications
- `GET /notifications`
- `PATCH /notifications/:id/read`
- `PATCH /notifications/read-all`

## Socket.IO Events
Authenticated via `handshake.auth.token`.
- Server → Client: `connected`, `notification:new`, `incident:new` (admins), `incident:updated` (admins), `assignment:created` (admins), `assignment:updated` (admins).
