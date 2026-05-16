# LibraryOps

LibraryOps is a focused implementation of the Valsoft Mini Library Management System assignment. It prioritizes correctness first: book CRUD, copy-level inventory, borrower checkout/checkin, search, authentication, role boundaries, auditability, and a small set of AI-assisted admin workflows.

Live app:

```text
https://libraryops-valsoft.vercel.app
```

## Implemented Features

- Book CRUD for admins: title, author, ISBN, year, category, tags, shelf, cover URL, and description.
- Physical copy management with barcode, condition, and availability status.
- Borrower checkout/checkin tied to the signed-in user account.
- Transaction-safe circulation: a copy is claimed atomically before a loan is created.
- Search by title, author, ISBN, category, tag, shelf, availability, checked-out state, and overdue state.
- Dashboard metrics for titles, copies, active loans, overdue loans, and collection health.
- GitHub SSO in production with an allowlist/domain allowlist.
- Two-role permission model:
  - `ADMIN`: catalog, copies, AI cataloging, audit trail, delete controls.
  - `USER`: browse/search catalog, check out available books, return their own loans.
- Admin-only audit trail for catalog, copy, circulation, seed, and AI approval events.
- AI workbench for admins with stored suggestions and explicit approval.
- SQLite local setup and Postgres production setup.

## AI Features

The AI features are intentionally operational rather than decorative.

### AI Cataloger

Admins can paste acquisition notes, ISBN/title text, or rough book details. LibraryOps returns structured catalog metadata:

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

AI suggestions are stored in the database first. They do not mutate the catalog until an admin explicitly approves them. Approved suggestions create a book, create the first physical copy, update the suggestion status, and write an audit event.

### Collection Intelligence Brief

The dashboard and AI page summarize live collection metrics:

- total titles
- total copies
- checked-out copies
- overdue loans
- low-availability categories
- recommended actions

### Natural-Language Search Planner

Admins can enter phrases such as:

```text
show checked out AI books
```

LibraryOps converts the phrase into structured filters and links to the matching catalog search.

### Mock AI Fallback

If `OPENAI_API_KEY` is not configured, LibraryOps uses a deterministic fallback suggestion so the demo remains testable without external API credentials. If an OpenAI key is configured, responses are validated with Zod before use.

## Roles And Permissions

`ADMIN`

- Add, edit, and delete books.
- Add physical copies.
- Check out and check in books.
- View all active and returned loans.
- Use AI cataloging tools.
- View audit logs.

`USER`

- Browse and search the catalog.
- Check out available copies to their own account.
- Check in their own active loans.
- View their own active and returned loans.
- Cannot add/edit/delete catalog records.
- Cannot view audit logs.
- Cannot approve AI catalog changes.

## Authentication

Production currently exposes GitHub SSO. Access is allowlisted by email/domain:

- `ADMIN_EMAILS`
- `USER_EMAILS`
- `ALLOWED_EMAIL_DOMAINS`

Demo credential login exists only for local review when `DEMO_AUTH=true`. Production keeps `DEMO_AUTH=false`.

GitHub callback URL:

```text
https://libraryops-valsoft.vercel.app/api/auth/callback/github
```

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

For local testing without SSO credentials:

```bash
DEMO_AUTH="true"
```

Local demo accounts:

- `admin@libraryops.test`
- `user@libraryops.test`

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

Only SSO providers with configured credentials appear on the login screen.

## Verification

Run:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

<<<<<<< HEAD
=======
With the local dev server running, run:

```bash
npm run smoke:browser
```

The test suite covers:

- role permissions
- OAuth allowlisting
- search parsing and matching
- server-side form validation
- AI fallback and schema validation

The browser smoke test launches headless Chrome against a running local app. It verifies demo login, user/admin navigation, overdue search, checkout/checkin, AI page access, and audit events.

To add or refresh the extra recognizable demo titles without resetting the database:

```bash
npm run db:upsert-demo-books
```

## Deploy To Vercel

Required production variables:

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
>>>>>>> 10aebd6 (Proper modifs)

Deploy:

```bash
npm run deploy
```

Vercel runs:

```bash
npm run build:vercel
```

## Demo Flow

1. Sign in as admin.
2. Show dashboard metrics and collection brief.
3. Search the catalog, including checked-out and overdue examples.
4. Add a book and first copy.
5. Open a book detail page and add another copy.
6. Sign in as a user and check out an available copy.
7. Check the same copy back in.
8. Sign in as admin and review the audit trail.
9. Use AI Cataloger, approve a stored suggestion, and confirm the new book appears in the catalog.

<<<<<<< HEAD
1. Sign in with GitHub SSO.
2. Show the dashboard metrics and Collection Intelligence Brief.
3. Search the catalog.
4. Open a book detail page and show copy-level availability.
5. Check out an available copy from the Circulation page.
6. Check the same copy back in.
7. Open the AI page and generate an AI Cataloger suggestion.
8. Approve the suggestion to create a book.
9. Sign in as admin to show the audit trail and admin-only controls.
=======
## Product Notes

The app keeps the assignment small enough to review while still demonstrating product judgment: users can borrow books, admins control inventory, circulation is transaction-safe, AI suggestions require approval, and important state changes are auditable.
>>>>>>> 10aebd6 (Proper modifs)
