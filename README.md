# LibraryOps

LibraryOps is a deployed implementation of the Valsoft Mini Library Management System assignment. I treated the prompt as a compact vertical SaaS product for an online library: authenticated access, catalog management, copy-level borrowing, role boundaries, auditability, and practical AI assistance.

Live app:

```text
https://libraryops-valsoft.vercel.app
```

## What Is Implemented

- Book CRUD with title, author, ISBN, year, category, tags, shelf, cover URL, and description.
- Physical copy management, including barcode, condition, and availability status.
- Account-based checkout and checkin. A signed-in user borrows available copies to their own account and can return their own active loans.
- Search across title, author, ISBN, category, tags, shelf, and simple natural phrases such as checked-out or available books.
- Dashboard metrics for titles, copies, available copies, active loans, overdue loans, and collection health.
- GitHub SSO in production, with allowlisted access.
- Two production roles: `ADMIN` and `USER`.
- Admin-only audit trail for catalog, copy, circulation, seed, and AI-suggestion events.
- Seeded demo data for local and production testing.
- Vercel deployment backed by managed Postgres.
- SQLite local setup for fast reviewer setup.

## Roles And Access

The deployed app intentionally uses two roles so reviewers can test the online-library flow without confusion.

`ADMIN`

- Can manage the catalog and copies.
- Can check out and check in books.
- Can delete books.
- Can view the audit trail.

`USER`

- Can search and browse the catalog.
- Can add and edit catalog records.
- Can check out available books to their own account.
- Can check in their own active loans.
- Can use the AI workbench.
- Cannot view the admin audit page or delete books.

Production access is controlled by environment variables:

- `ADMIN_EMAILS` gives admin access.
- `USER_EMAILS` gives named user access.
- `ALLOWED_EMAIL_DOMAINS` allows a whole domain as `USER`.

For the Valsoft review, `p.simpson@valsoftcorp.com` is configured as a `USER`, and the `valsoftcorp.com` domain is allowed as `USER` access.

## Authentication

Production currently exposes GitHub SSO only. Demo login is disabled in production with `DEMO_AUTH=false`, so visitors cannot enter the app through a public demo shortcut.

The code also includes conditional Google and Facebook SSO providers. They appear on the login page only if the matching provider credentials are added to the environment. Magic-link email sign-in is not part of the current production flow.

GitHub OAuth callback:

```text
https://libraryops-valsoft.vercel.app/api/auth/callback/github
```

## AI Features

The AI workbench is implemented at `/ai` and is available to signed-in `ADMIN` and `USER` accounts.

### AI Cataloger

Users can paste a title, ISBN, notes, or acquisition text. LibraryOps returns a structured metadata suggestion with:

- title
- author
- ISBN
- year
- category
- tags
- shelf
- description
- confidence score
- rationale

The suggestion does not mutate the catalog automatically. The user sees a human-approval step and explicitly chooses whether to create the book from the proposed metadata.

### Collection Intelligence Brief

The dashboard and AI page generate a collection brief from live application metrics:

- total titles
- total copies
- checked-out copies
- overdue loans
- low-availability categories
- recommended actions

This is designed as practical operational AI: it summarizes collection pressure and proposes actions without replacing user judgment.

### Natural Language Search Planner

The AI page includes a natural-language search planner. A user can enter a phrase such as:

```text
show checked out AI books
```

LibraryOps translates it into safe structured filters, explains the rationale, and provides a link to open the matching catalog search.

### Mock AI Fallback

If `OPENAI_API_KEY` is not configured, the AI Cataloger still works in deterministic demo mode. This keeps the interview flow clickable and testable without requiring reviewers to provide an API key.

When `OPENAI_API_KEY` is configured, LibraryOps calls the OpenAI Responses API and validates the returned metadata against a Zod schema before using it.

## Extra Product Features

These are beyond the basic CRUD requirement:

- Copy-level inventory instead of a single book availability flag.
- Account-owned borrowing, so regular users can test as real online library customers.
- Role-based navigation and server-side permission checks.
- Audit logs for important mutations.
- AI suggestion history.
- Hosted production deployment with persistent Postgres storage.
- Separate local SQLite and Vercel Postgres Prisma schemas.
- Tests for roles, OAuth allowlisting, AI fallback/schema validation, and search parsing.

## Tech Stack

- Next.js App Router
- TypeScript
- Prisma
- SQLite locally
- Postgres on Vercel
- Auth.js / NextAuth
- Tailwind CSS
- OpenAI API integration with mock fallback
- Vitest

## Run Locally

```bash
cp .env.example .env
npm install
npm run db:push
npm run db:seed
npm run dev
```

Open:

```text
http://localhost:3000
```

For local testing without OAuth credentials, set:

```bash
DEMO_AUTH="true"
```

Local demo accounts are then shown on the login page:

- `admin@libraryops.test`
- `user@libraryops.test`

Production keeps `DEMO_AUTH=false`.

## Environment Variables

```bash
DATABASE_URL="file:./dev.db"
AUTH_SECRET="replace-with-openssl-rand-base64-32"
AUTH_GITHUB_ID=""
AUTH_GITHUB_SECRET=""
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""
AUTH_FACEBOOK_ID=""
AUTH_FACEBOOK_SECRET=""
ADMIN_EMAILS="admin@libraryops.test"
USER_EMAILS=""
ALLOWED_EMAIL_DOMAINS=""
DEMO_AUTH="false"
AUTH_TRUST_HOST="true"
OPENAI_API_KEY=""
OPENAI_MODEL="gpt-4.1-mini"
```

Only providers with configured credentials appear on the login screen.

## Verification

These commands pass in the current implementation:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

The production login page was also smoke-tested after the latest deploy to confirm it shows GitHub SSO and no demo-user fallback.

## Deploy To Vercel

Required production environment variables:

```bash
DATABASE_URL="postgresql://..."
AUTH_SECRET="generated-secret"
AUTH_GITHUB_ID="..."
AUTH_GITHUB_SECRET="..."
ADMIN_EMAILS="billmdevs@gmail.com,billmorrissonjr@gmail.com"
USER_EMAILS="p.simpson@valsoftcorp.com"
ALLOWED_EMAIL_DOMAINS="valsoftcorp.com"
DEMO_AUTH="false"
AUTH_TRUST_HOST="true"
OPENAI_API_KEY=""
OPENAI_MODEL="gpt-4.1-mini"
```

Deployment command:

```bash
npm run deploy
```

The Vercel build uses:

```bash
npm run build:vercel
```

That command pushes the Postgres Prisma schema, generates Prisma Client, and builds Next.js.

## Suggested Demo Flow

1. Sign in with GitHub SSO.
2. Show the dashboard metrics and Collection Intelligence Brief.
3. Search the catalog.
4. Open a book detail page and show copy-level availability.
5. Check out an available copy from the Circulation page.
6. Check the same copy back in.
7. Open the AI page and generate an AI Cataloger suggestion.
8. Approve the suggestion to create a book.
9. Sign in as admin to show the audit trail and admin-only controls.

## Interview Positioning

I treated the assignment as miniature vertical-market software rather than a single CRUD screen. The result covers the required library workflows while adding the product qualities that matter in operational software: secure access, role boundaries, copy-level modeling, auditability, deployment, and AI features that assist users without silently changing data.
