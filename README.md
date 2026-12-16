# Resurraction Backend

Backend API for the **Resurraction** event platform, built using Node.js, Express.js, and Supabase.

The current development scope focuses on participant authentication, session management, email verification, and password recovery.

---

## 1. Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js 5 | Backend framework |
| Supabase | Authentication and database |
| PostgreSQL | Database managed by Supabase |
| Zod | Request validation |
| Helmet | HTTP security headers |
| Resend | SMTP email delivery through Supabase |
| Nodemon | Development server |

**Architecture:** Modular MVC-style organization with separate configuration, middleware, controllers, services, and validation.

---

## 2. Project Structure

```text
Resurrection-Backend/
│
├── src/
│   ├── config/
│   │   ├── env.js
│   │   └── supabase.js
│   │
│   ├── middleware/
│   │   └── auth.middleware.js
│   │
│   ├── modules/
│   │   └── auth/
│   │       ├── auth.controller.js
│   │       ├── auth.routes.js
│   │       ├── auth.service.js
│   │       └── auth.validation.js
│   │
│   ├── app.js
│   └── server.js
│
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

### Folder responsibilities

- `config/`: Environment configuration and Supabase client initialization.
- `middleware/`: Authentication and request-processing middleware.
- `modules/auth/`: Authentication-related routes, controllers, services, and validation.
- `app.js`: Express application configuration.
- `server.js`: Starts the backend server.

---

## 3. Environment Configuration

Create a `.env` file in the project root.

Required environment variables:

```env
PORT=5000
NODE_ENV=development

SUPABASE_URL=your_supabase_project_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key

FRONTEND_URL=http://localhost:5173
```

**Important:**
- Never commit `.env` to GitHub.
- Never expose the Supabase secret key to the frontend.
- Use the publishable key for client-side operations and the secret key only for trusted backend operations.
- Keep `.env.example` populated with placeholders if you add one.

---

## 4. Supabase Configuration

Supabase is responsible for:

- User authentication.
- Password storage and verification.
- Access and refresh token management.
- Email verification.
- Password recovery.
- Authentication sessions.
- PostgreSQL database operations.

Two Supabase clients are configured:

1. `supabase`: Uses the publishable key for regular authentication operations.
2. `supabaseAdmin`: Uses the secret key for privileged administrative operations.

User-scoped database operations use the authenticated user's access token so that Row Level Security (RLS) policies remain effective.

### Email Configuration

Resend is configured as the SMTP provider for Supabase.

Configuration:

- SMTP host: `smtp.resend.com`
- SMTP port: `465`
- SMTP username: `resend`
- SMTP password: Resend API key

Email verification and password recovery emails are delivered through this configuration.

---

## 5. Database Structure

### Profiles Table

Table: `public.profiles`

| Column | Type | Constraint |
|---|---|---|
| id | UUID | Primary key, foreign key to `auth.users.id` |
| full_name | VARCHAR | NOT NULL |
| college_name | VARCHAR | NOT NULL |
| created_at | TIMESTAMPTZ | NOT NULL, default `now()` |
| phone | TEXT | Nullable |

The `id` column references `auth.users(id)` with `ON DELETE CASCADE`.

### Row Level Security

RLS is enabled on the `profiles` table.

Configured policies:

1. Users can view their own profile.
2. Users can insert their own profile.

Both policies use:

```sql
auth.uid() = id
```

Required table privileges:

```sql
GRANT SELECT, INSERT
ON TABLE public.profiles
TO authenticated;
```

Profile creation currently happens during login if a profile does not already exist.

---

## 6. Authentication APIs

Base URL:

```text
http://localhost:5000/api/auth
```

### 6.1 Register

**Endpoint:** `POST /register`

Registers a new participant using Supabase Auth.

Request:

```json
{
  "email": "user@example.com",
  "password": "SecurePassword123",
  "fullName": "Participant Name",
  "collegeName": "College Name"
}
```

Features:
- Validates registration data using Zod.
- Creates a Supabase Auth user.
- Stores full name and college name in user metadata.
- Sends an email verification link.
- Requires email verification before normal password login.

### 6.2 Login

**Endpoint:** `POST /login`

Authenticates a registered participant.

Request:

```json
{
  "email": "user@example.com",
  "password": "SecurePassword123"
}
```

Features:
- Authenticates using Supabase `signInWithPassword`.
- Returns access and refresh tokens.
- Retrieves the user's profile.
- Creates a profile if one does not exist.
- Returns user and profile information.

### 6.3 Get Current User

**Endpoint:** `GET /me`

Protected endpoint.

Header:

```http
Authorization: Bearer ACCESS_TOKEN
```

Returns information about the authenticated user.

### 6.4 Refresh Session

**Endpoint:** `POST /refresh`

Request:

```json
{
  "refreshToken": "REFRESH_TOKEN"
}
```

Features:
- Refreshes the Supabase authentication session.
- Returns a new access token and refresh token.
- The frontend must replace its old tokens with the newly returned tokens.

### 6.5 Logout

**Endpoint:** `POST /logout`

Protected endpoint.

Header:

```http
Authorization: Bearer ACCESS_TOKEN
```

Features:
- Uses Supabase Admin Auth sign-out functionality.
- Revokes the current session using the configured local scope.
- The frontend must discard its locally stored access and refresh tokens.

### 6.6 Forgot Password

**Endpoint:** `POST /forgot-password`

Request:

```json
{
  "email": "user@example.com"
}
```

Features:
- Requests a password recovery email through Supabase.
- Sends the recovery link through Resend SMTP.
- Uses a generic response to avoid revealing whether an email address has a registered account.

### 6.7 Reset Password

**Endpoint:** `POST /reset-password`

Request:

```json
{
  "tokenHash": "RECOVERY_TOKEN_HASH",
  "newPassword": "NewSecurePassword123"
}
```

Features:
- Accepts a recovery token hash.
- Verifies the token using Supabase `auth.verifyOtp()`.
- Explicitly uses `type: "recovery"`.
- Establishes the verified recovery session.
- Updates the password using Supabase `auth.updateUser()`.

The endpoint does not rely on the normal authentication middleware. Recovery authorization is performed through the recovery-specific token verification.

The frontend recovery page must extract `token_hash` from the recovery URL and send it as `tokenHash` to this endpoint.

### 6.8 Resend Verification Email

**Endpoint:** `POST /resend-verification`

Request:

```json
{
  "email": "user@example.com"
}
```

Features:
- Uses Supabase `auth.resend()`.
- Resends signup confirmation emails.
- Uses a generic response to reduce account enumeration.
- Sends emails through the configured SMTP provider.

---

## 7. Authentication Middleware

File:

```text
src/middleware/auth.middleware.js
```

The `authenticateUser` middleware:

1. Extracts the Bearer token from the Authorization header.
2. Validates the access token using Supabase `auth.getUser()`.
3. Attaches the authenticated user to `req.user`.
4. Attaches the access token to `req.accessToken`.
5. Passes control to the next middleware or controller.

Protected endpoints currently include:

- `GET /api/auth/me`
- `POST /api/auth/logout`

The password-reset endpoint is intentionally public at the Express middleware level because it uses recovery-specific token verification instead.

---

## 8. API Route Summary

Base path: `/api/auth`

| Method | Endpoint | Authentication | Purpose |
|---|---|---|---|
| POST | `/register` | Public | Register participant |
| POST | `/login` | Public | Login |
| POST | `/refresh` | Public | Refresh session |
| POST | `/forgot-password` | Public | Request password recovery |
| POST | `/reset-password` | Recovery token | Reset password |
| POST | `/resend-verification` | Public | Resend verification email |
| GET | `/me` | Required | Get current user |
| POST | `/logout` | Required | Logout |

---

## 9. Running the Project Locally

### Prerequisites

- Node.js and npm
- Supabase project
- Resend account with configured SMTP
- Environment variables configured

### Installation

Clone the repository:

```bash
git clone https://github.com/Krishanu2006/Resurrection.Backend.git
```

Navigate into the project:

```bash
cd Resurrection.Backend
```

Install dependencies:

```bash
npm install
```

Create the `.env` file and configure the required variables.

Start the development server:

```bash
npm run dev
```

The backend runs on:

```text
http://localhost:5000
```

The root endpoint currently returns:

```json
{
  "success": true,
  "message": "Resurrection Backend is running"
}
```

---

## 10. Security Considerations

The following security measures have been implemented:

- Supabase-managed password hashing and authentication.
- Zod-based request validation.
- Bearer-token authentication middleware.
- Supabase Row Level Security for profile access.
- Recovery-specific OTP verification before password updates.
- Generic responses for password recovery and verification resend requests.
- Environment variables for sensitive configuration.
- Helmet for HTTP security headers.
- No application-managed password hashing or JWT signing.

Additional production hardening, including rate limiting, CORS restrictions, and structured error handling, should be reviewed before deployment.

---

## 11. Current Implementation Status

### Completed

- [x] Project initialization
- [x] Express server setup
- [x] Supabase client configuration
- [x] Environment variable configuration
- [x] Registration with email verification
- [x] Login
- [x] Profile creation during login
- [x] Authentication middleware
- [x] Get current user
- [x] Refresh session
- [x] Logout
- [x] Forgot password
- [x] Recovery-specific password reset
- [x] Resend verification email
- [x] Resend SMTP integration
- [x] Basic API testing
- [x] Git initialization and local commits
- [x] GitHub remote configuration

### Pending

- [ ] Complete GitHub push and verify remote synchronization
- [ ] Google OAuth authentication
- [ ] GitHub OAuth authentication
- [ ] Multiple identity-provider linking
- [ ] Frontend OAuth callback integration
- [ ] Production security hardening

---

## 12. Next Development Phase

The next phase will focus exclusively on authentication provider integration.

Recommended order:

1. Configure Google OAuth in Supabase.
2. Implement Google OAuth initiation and callback handling.
3. Configure GitHub OAuth in Supabase.
4. Implement GitHub OAuth initiation and callback handling.
5. Implement identity-provider linking.
6. Test account linking, duplicate identities, and unlinking safeguards.

After authentication is complete, development can proceed to:

- Participant profile management.
- Team creation and joining.
- Team invitation codes and invitation acceptance.
- Registration for Build Hackathon, HackBox, and CP.
- One-week registration lock.
- SEB access restrictions based on event type and team leadership.

---

**Project principle:** Supabase remains the central authentication and database platform. The Express backend handles application-specific business logic, validation, protected API operations, and integration with Supabase.
