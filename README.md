# Resurrection Backend

Backend API service for the **Resurrection** event management platform, built with Node.js (v22), Express.js 5, and Supabase (PostgreSQL + Auth).

The backend follows a modular route → validation → controller → service architecture, with PostgreSQL RPC functions handling multi-table mutations inside ACID transactions.

---

## 1. Technology Stack

| Technology          | Purpose                                      |
| ------------------- | -------------------------------------------- |
| Node.js 22          | JavaScript runtime                           |
| Express.js 5        | Backend REST API framework                   |
| Supabase Auth       | Email/password & OAuth authentication        |
| Supabase PostgreSQL | Relational database & transactional RPCs     |
| Zod                 | Request payload & query validation           |
| Helmet & CORS       | HTTP security headers & cross-origin support |

---

## 2. Project Structure

```text
Resurrection.Backend/
├── src/
│   ├── config/
│   │   ├── env.js
│   │   └── supabase.js
│   ├── middleware/
│   │   └── auth.middleware.js
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── teams/
│   │   └── requests/
│   ├── utils/
│   │   └── http.js
│   ├── app.js
│   └── server.js
├── supabase/
│   └── migrations/
│       ├── 20261218123225_init_phase1_schema.sql
│       └── 20261218123751_phase2_grants_and_rpcs.sql
├── prompt/
│   ├── RULES.md
│   ├── SCHEMA.md
│   └── UPDATE.md
├── memory/
│   ├── DOCUMENTATION.md
│   └── TESTING..md
└── package.json
```

---

## 3. Environment & Setup

Configure `src/.env`:

```env
PORT=5000
NODE_ENV=development
SUPABASE_URL=your_supabase_project_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key
FRONTEND_URL=http://localhost:5173
```

Install dependencies and run:

```bash
npm install
npm run dev
```

Health check endpoints:

- `GET /`
- `GET /health`
- `GET /api/health`

---

## 4. Database Schema & Events

Two events are supported:

- **`dd`** (Dead Space Debug): `open` (< 5 members), `registered` (3 or 4 members)
- **`hk`** (HackBox): `open` (< 4 members), `registered` (2 or 3 members)

Tables (see `prompt/SCHEMA.md`):

- `users`: `id`, `auth_id` (FK `auth.users`), `name`, `phone` (10 digits, immutable), `mail` (immutable), `college`, `utype` (`admin` | `validated` | `unvalidated`)
- `registeredteams`: `id`, `name`, `leader_id`, `event` (`dd` | `hk`), `status` (`open` | `registered`), `members`, `check_team` constraint
- `teammembers`: `(user_id, team_id)` PK, `event`, `role` (`leader` | `member`), `UNIQUE (user_id, event)`
- `teamrequest`: `id`, `tid`, `req_from`, `status` (`approved` | `pending` | `rejected`), `UNIQUE (tid, req_from)`

> **Note:** `admin` user CRUD is intentionally not exposed via HTTP endpoints.

---

## 5. API Endpoints & Request Examples

Base URL: `http://localhost:5000`
For protected routes, include `Authorization: Bearer <ACCESS_TOKEN>`.

### Health

```bash
curl http://localhost:5000/health
```

---

### Auth (`/api/auth`)

#### `POST /api/auth/register` — Register with email/password

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Alice Sharma",
    "email": "alice@example.com",
    "password": "StrongPassword123!",
    "collegeName": "NIT Trichy"
  }'
```

#### `POST /api/auth/login` — Email/password login

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "password": "StrongPassword123!"
  }'
```

#### `POST /api/auth/refresh` — Refresh session

```bash
curl -X POST http://localhost:5000/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "<REFRESH_TOKEN>"
  }'
```

#### `POST /api/auth/logout` — Logout (Protected)

```bash
curl -X POST http://localhost:5000/api/auth/logout \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `GET /api/auth/me` — Current Supabase Auth user (Protected)

```bash
curl http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `POST /api/auth/forgot-password` — Request password reset email

```bash
curl -X POST http://localhost:5000/api/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com"
  }'
```

#### `POST /api/auth/reset-password` — Update password using recovery token or session

```bash
curl -X POST http://localhost:5000/api/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{
    "tokenHash": "<RECOVERY_TOKEN_HASH>",
    "newPassword": "NewStrongPassword123!"
  }'
```

#### `POST /api/auth/resend-verification` — Resend email verification

```bash
curl -X POST http://localhost:5000/api/auth/resend-verification \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com"
  }'
```

#### `POST /api/auth/oauth/url` — Get Google/GitHub OAuth URL

```bash
curl -X POST http://localhost:5000/api/auth/oauth/url \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "github"
  }'
```

#### `POST /api/auth/oauth/session` — Validate OAuth access token

```bash
curl -X POST http://localhost:5000/api/auth/oauth/session \
  -H "Content-Type: application/json" \
  -d '{
    "accessToken": "<OAUTH_ACCESS_TOKEN>"
  }'
```

---

### Users (`/api/users`) — Authenticated

#### `POST /api/users` — Create application user linked to Supabase Auth

```bash
curl -X POST http://localhost:5000/api/users \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alice Sharma",
    "phone": "9876543210",
    "college": "NIT Trichy"
  }'
```

#### `GET /api/users/me` — Get current user profile and team memberships

```bash
curl http://localhost:5000/api/users/me \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `PATCH /api/users/me` — Update `name` and/or `college` (`phone` and `mail` are immutable)

```bash
curl -X PATCH http://localhost:5000/api/users/me \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alice S.",
    "college": "NIT Surathkal"
  }'
```

#### `DELETE /api/users/me` — Delete user (transactional; blocked if leading a team with `members > 1`, cascades solo teams)

```bash
curl -X DELETE http://localhost:5000/api/users/me \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

---

### Teams (`/api/teams`)

#### `GET /api/teams/open` — List open teams (Public)

```bash
curl "http://localhost:5000/api/teams/open?event=hk&limit=20&offset=0"
```

#### `GET /api/teams/search` — Search teams (Public)

```bash
curl "http://localhost:5000/api/teams/search?q=Byte&event=dd&status=open&limit=20&offset=0"
```

#### `GET /api/teams/my` — List current user's teams (Authenticated)

```bash
curl http://localhost:5000/api/teams/my \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `GET /api/teams/:teamId` — Get team details & member list (Authenticated)

```bash
curl http://localhost:5000/api/teams/1 \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `POST /api/teams` — Create team (`open`, `members = 1`, caller becomes `leader`) (Validated)

```bash
curl -X POST http://localhost:5000/api/teams \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "ByteBusters",
    "event": "hk"
  }'
```

#### `PATCH /api/teams/:teamId` — Update team name while `open` (Leader only)

```bash
curl -X PATCH http://localhost:5000/api/teams/1 \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "ByteBusters v2"
  }'
```

#### `POST /api/teams/:teamId/register` — Finalize team registration (`open` → `registered`) (Leader only)

```bash
curl -X POST http://localhost:5000/api/teams/1/register \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `POST /api/teams/:teamId/members` — Add member directly (Leader only, transactional)

```bash
curl -X POST http://localhost:5000/api/teams/1/members \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 2
  }'
```

#### `DELETE /api/teams/:teamId/members/:userId` — Remove member or leave team (Leader or self, transactional)

```bash
curl -X DELETE http://localhost:5000/api/teams/1/members/2 \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `DELETE /api/teams/:teamId` — Delete team (Leader only, allowed only when `members = 1`, transactional)

```bash
curl -X DELETE http://localhost:5000/api/teams/1 \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

---

### Team Requests (`/api/requests`) — Validated Users

#### `POST /api/requests` — Send join request to an `open` team

```bash
curl -X POST http://localhost:5000/api/requests \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "tid": 1
  }'
```

#### `GET /api/requests/my` — List requests sent by current user

```bash
curl http://localhost:5000/api/requests/my \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `GET /api/requests/team/:teamId` — List requests for a team (Leader only)

```bash
curl http://localhost:5000/api/requests/team/1 \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `POST /api/requests/:requestId/approve` — Approve request and add user to team (Leader only, transactional)

```bash
curl -X POST http://localhost:5000/api/requests/1/approve \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `POST /api/requests/:requestId/reject` — Reject pending request (Leader only)

```bash
curl -X POST http://localhost:5000/api/requests/1/reject \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

#### `DELETE /api/requests/:requestId` — Delete own pending request (Requester only)

```bash
curl -X DELETE http://localhost:5000/api/requests/1 \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```
