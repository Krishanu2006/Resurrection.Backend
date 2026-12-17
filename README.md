# Resurraction Backend

hello from titshit

Backend service for the **Resurraction** event management platform, built using Node.js, Express.js, and Supabase.

The backend follows a modular MVC architecture, with Supabase handling authentication and database operations, while Express manages application-level business logic and API endpoints.

---

## 1. Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js 5 | Backend framework |
| Supabase | Authentication and PostgreSQL database |
| Supabase Auth | Email/password, Google and GitHub authentication |
| Supabase JS | Supabase client integration |
| Zod | Request validation |
| Helmet | HTTP security headers |
| Argon2 | Password hashing utilities |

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
├── frontend/
│   ├── app.js
│   ├── index.html
│   └── styles.css
│
├── test/
│   └── github-oauth.js
│
├── .env
├── .gitignore
├── package.json
└── README.md
```

The `test/github-oauth.js` file is a temporary development harness used to test OAuth without modifying the frontend.

---

## 3. Environment Configuration

Create a `.env` file in the project root.

```env
PORT=5000
NODE_ENV=development

SUPABASE_URL=your_supabase_project_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key

FRONTEND_URL=http://localhost:5000
```

**Important:**
- Never expose `SUPABASE_SECRET_KEY` to the frontend.
- Never commit `.env` to GitHub.
- Use the Supabase publishable key for client-side authentication operations.
- Keep the secret key restricted to trusted backend operations.

---

## 4. Installation and Execution

Clone the repository:

```bash
git clone YOUR_REPOSITORY_URL
cd Resurrection-Backend
```

Install dependencies:

```bash
npm install
```

Configure environment variables in `.env`.

Start the development server:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

Open the signup/login frontend at the root URL. It uses the backend's same-origin `/api/auth/register` and `/api/auth/login` endpoints.

The frontend also supports profile completion, Google/GitHub sign-in, email verification resend, password reset, session refresh, current-user lookup, and logout. Email verification links return to `/auth/callback`; password reset links return to `/auth/reset-password`.

Health endpoints:

```http
GET /
GET /health
```

Expected response:

```json
{
  "success": true,
  "message": "Resurrection Backend is running"
}
```

`GET /api/health` is also available for compatibility.

---

## 5. Authentication System

Authentication is implemented using Supabase Auth.

The backend currently supports:

- Email/password registration.
- Email/password login.
- Authentication middleware.
- Current-user retrieval.
- Session refresh.
- Logout.
- Forgot password.
- Password reset.
- Resending email verification.
- Google OAuth.
- GitHub OAuth.
- OAuth session validation.

### 5.1 Email and Password Authentication

Registration uses Supabase Auth's `signUp()` method.

User information is stored in Supabase Auth metadata, including:

- Full name
- College name

Email verification is required as part of the registration flow.

### Email delivery setup

The application requests confirmation emails through Supabase Auth; the backend does not send mail directly. Supabase's built-in SMTP service is intended for testing, only delivers to authorized project-team addresses, and currently has a two-messages-per-hour limit. For other recipients, configure a custom SMTP provider in the Supabase Dashboard under **Authentication → SMTP Settings** (see [Supabase custom SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)). Keep the SMTP credentials in Supabase, not in frontend files or this repository.

In the Supabase Dashboard, set the Site URL to `http://localhost:5000` and add these redirect URLs under **Authentication → URL Configuration** (see [Supabase redirect URL docs](https://supabase.com/docs/guides/auth/redirect-urls)):

```text
http://localhost:5000/auth/callback
http://localhost:5000/auth/reset-password
```

Confirm that email confirmation is enabled under **Authentication → Providers → Email**. Check **Authentication → Logs** for delivery errors. Once custom SMTP and the redirect URLs are configured, use **Resend verification email** on the frontend to request a new message.

Password login uses Supabase's `signInWithPassword()` method.

### 5.2 Authentication Middleware

The authentication middleware validates the Supabase access token and identifies the authenticated user.

Protected routes use:

```javascript
authenticateUser
```

### 5.3 Session Management

Implemented operations:

- Refresh an existing session using its refresh token.
- Logout the current session.
- Retrieve the authenticated user's details.

### 5.4 Password Recovery

Implemented operations:

- Request a password reset email.
- Verify the recovery token.
- Update the user's password.
- Resend the signup verification email.

---

## 6. Google and GitHub OAuth

Both Google and GitHub OAuth providers have been configured in Supabase and successfully tested.

### Architecture

Supabase manages the OAuth authentication process. Express validates the resulting Supabase access token.

Authentication flow:

```text
Frontend
   |
   v
Supabase OAuth
   |
   v
Google / GitHub
   |
   v
Supabase Callback
   |
   v
Frontend Callback
   |
   v
Supabase Session
   |
   v
Express Backend
   |
   v
Access Token Validation
   |
   v
Profile Retrieval / Creation
```

### OAuth Providers

| Provider | Configuration | Testing |
|---|---|---|
| Google | Completed | Successful |
| GitHub | Completed | Successful |

### OAuth Session Endpoint

```http
POST /api/auth/oauth/session
```

Request body:

```json
{
  "accessToken": "SUPABASE_ACCESS_TOKEN"
}
```

The backend:

1. Creates a user-scoped Supabase client.
2. Validates the access token using `auth.getUser()`.
3. Retrieves the authenticated user.
4. Retrieves or creates the participant profile.
5. Returns profile-completion information.

Example response structure:

```json
{
  "success": true,
  "message": "OAuth authentication successful.",
  "data": {
    "user": {},
    "profile": null,
    "profileCompletionRequired": true
  }
}
```

The response depends on the user's actual profile state.

### OAuth Testing Without Frontend Integration

A temporary test server is available at:

```text
test/github-oauth.js
```

Run it using:

```bash
node test/github-oauth.js
```

It starts a temporary server on port `5001`.

Open:

```text
http://localhost:5001/login
```

The script initiates OAuth, handles the callback, exchanges the authorization code for a Supabase session, and sends the access token to the Express backend.

The provider can be changed between `github` and `google` in the test script.

**Note:** This is a development-only testing utility, not production OAuth callback infrastructure.

---

## 7. Participant Profile Management

The `profiles` table exists in Supabase PostgreSQL.

Current known columns:

| Column | Description |
|---|---|
| `id` | UUID referencing `auth.users(id)` |
| `full_name` | Participant's full name |
| `college_name` | Participant's college |
| `phone` | Participant's phone number |
| `created_at` | Profile creation timestamp |

The profile ID references the Supabase Auth user ID.

### Profile Retrieval and Creation

The reusable service function is:

```javascript
getOrCreateUserProfile(user, accessToken)
```

Its responsibilities:

1. Check whether the participant profile exists.
2. Retrieve an existing profile if available.
3. Check whether mandatory profile fields are complete.
4. Create a profile when all required information is available.
5. Return the profile-completion status.

### Mandatory Profile Information

The intended participant profile requires:

- Full name
- College name
- Phone number

Phone OTP verification is a separate requirement. Merely having a phone number stored does not establish that it has been verified.

The backend currently returns:

```json
{
  "profileCompletionRequired": true
}
```

when mandatory profile information is missing.

A dedicated profile completion and phone verification workflow is still pending.

---

## 8. API Endpoints

Base URL:

```text
http://localhost:5000/api
```

### Authentication Routes

Base path:

```text
/api/auth
```

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/register` | Register a participant |
| POST | `/login` | Email/password login |
| POST | `/refresh` | Refresh authentication session |
| POST | `/logout` | Logout current session |
| GET | `/me` | Retrieve current authenticated user |
| PUT | `/profile` | Save the authenticated participant's profile |
| POST | `/forgot-password` | Request password reset |
| POST | `/reset-password` | Update password using a recovery token or session |
| POST | `/resend-verification` | Resend email verification |
| POST | `/oauth/url` | Start Google/GitHub OAuth |
| POST | `/oauth/session` | Validate Google/GitHub OAuth session |

Authentication middleware is applied to protected routes such as `/me`, `/profile`, and `/logout`.

---

## 9. Supabase Configuration

The backend uses two Supabase clients.

### Regular Supabase Client

Used for normal authentication operations.

### Admin Supabase Client

Used for trusted administrative operations.

Both clients are configured with:

```javascript
auth: {
  autoRefreshToken: false,
  persistSession: false,
  detectSessionInUrl: false
}
```

User-specific database operations use a separate Supabase client with the user's access token in the Authorization header.

This allows Supabase Row Level Security policies to apply to the authenticated user.

### Database Security

The `profiles` table uses Row Level Security.

The intended access policy allows participants to access their own profile using their authenticated user ID.

---

## 10. Event Registration Requirements

The backend is being developed for three event categories:

| Event | Team Size |
|---|---:|
| Build Hackathon | 4 |
| HackBox | 2 |
| Competitive Programming (CP) | Individual |

Planned registration and team-management functionality includes:

- Participant registration.
- Team creation.
- Team leader invitations.
- Invitation codes.
- Invitation acceptance.
- One-week team/registration lock.
- Secure Browser (SEB) access restrictions.

These event-management features are part of the project scope; they should not be considered implemented merely because they are documented here.

---

## 11. Current Development Status

### Completed

- [x] Express server setup.
-