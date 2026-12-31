# Schoolex Technical Specification

**Status:** Current codebase-derived specification  
**Date:** 2026-12-18

## 1. Purpose and Evidence Rules

This document describes the Schoolex codebase as it exists in the repository. It is not a replacement for product requirements or architecture proposals.

- **Verified** means supported by source code, configuration, Prisma schema, migrations, or package manifests.
- **Unclear** means existing documentation or code does not establish a final requirement.
- **Assumption** means a reasonable interpretation that should not be treated as a committed design decision.

The draft [HLD](../System_Design/HLD.md) and [LLD](../System_Design/LLD.md) contain proposed or future-state statements. They are useful for product context, but this specification gives verified implementation facts precedence. The [README](../../README.md) is a minimal Create Next App document and does not describe the current Schoolex implementation accurately.

## 2. System Summary

Schoolex is a Next.js school management application intended to manage school users and academic operations. The verified implementation includes:

- Clerk authentication and a Schoolex `User` profile linked to Clerk identity.
- Role-based routing for `ADMIN`, `TEACHER`, `STUDENT`, and `GUARDIAN`.
- Prisma/PostgreSQL models for users, students, guardians, teachers, academic years, classes, sections, subjects, enrollments, assignments, timetables, attendance, examinations, marks, results, promotions, announcements, and admissions.
- An admission workflow with private document uploads, application review, payment models, and a mock payment provider.
- Server-rendered dashboards and management pages.
- Server Actions for administrative mutations.
- Route Handlers for admission upload/submission and Clerk webhooks.

The application is implemented as a **modular monolith**, not as separate deployed backend services. This is verified by the one Next.js application and the domain modules under `src/modules`.

## 3. Technology Stack

### 3.1 Verified Runtime and Framework

| Area | Verified implementation |
|---|---|
| Framework | Next.js `16.4.6` |
| UI library | React `19.3.0` and React DOM `19.3.0` |
| Language | TypeScript, strict mode |
| Styling | Tailwind CSS `4.3.3` |
| Authentication | Clerk Next.js `^7.10.9` |
| Database | PostgreSQL |
| ORM | Prisma `^7.10.1` |
| PostgreSQL driver | `pg` `^8.23.1` and Prisma PG adapter `^7.10.1` |
| Validation | Zod `^4.6.7` |
| Forms | React Hook Form `^7.93.0` |
| Form integration | `@hookform/resolvers` `^7.0.15` |
| Object storage | Supabase JS `^2.120.0` |
| Notifications | Sonner `^2.0.8` |
| Icons | Lucide React `^1.79.0`, React Icons `^5.7.0` |
| Webhook verification | Svix `^2.11.1` |
| Linting | ESLint 9 with Next Core Web Vitals and TypeScript configs |

Package declarations come from [package.json](../../package.json). The lockfile records the resolved dependency graph.

### 3.2 Next.js Configuration

The active [next.config.ts](../../next.config.ts) configuration declares:

- `cacheComponents: true`
- `partialPrefetching: true`
- `experimental.agentFeedback: true`
- A Tailwind Turbopack CSS loader rule

`tsconfig.json` enables strict TypeScript, no emitted output, bundler module resolution, isolated modules, incremental compilation, and the `@/*` alias mapped to the repository root.

The root layout uses the Poppins Google font. The README's reference to Geist is not reflected in the current layout.

## 4. Source Layout

### 4.1 Top-Level Source Structure

- `src/app`: App Router routes, layouts, API Route Handlers, and webhooks.
- `src/components`: Cross-domain UI.
- `src/hooks`: Reusable client hooks.
- `src/lib`: Shared infrastructure and integrations.
- `src/modules`: Business modules.
- `src/types`: Shared TypeScript types.
- `prisma`: Prisma schema and migrations.
- `generated/prisma`: Generated Prisma client code.
- `public`: Static public assets.
- `docs`: Requirements, design documents, module guides, and specifications.

The project guidance in [CLAUDE.md](../../CLAUDE.md) and [src/modules/CLAUDE.md](../../src/modules/CLAUDE.md) establishes the modular-monolith and separation-of-concerns conventions.

### 4.2 Module Structure

Verified modules include:

- `admission`
- `auth`
- `classes`
- `payment`
- `section`
- `subject`
- `teachers`

A module may use these established directories:

```text
src/modules/<module>/
├── actions/
├── components/
├── repositories/
├── schemas/
├── services/
└── types/
```

Not every module currently contains every directory. This structure is an established pattern, not a mandate to add empty folders.

### 4.3 Responsibility Boundaries

1. `app` route files compose layouts and pages, parse route parameters/search params, and call server-side services or repositories.
2. `components` render presentation and client interactions.
3. `actions` expose `"use server"` mutations.
4. `schemas` validate external input with Zod.
5. `services` implement business rules and orchestrate repositories.
6. `repositories` are the database access layer and import the shared Prisma client.

The module guide requires repository-driven database access. Existing modules follow this pattern, for example [subject.repository.ts](../../src/modules/subject/repositories/subject.repository.ts).

## 5. Next.js Frontend Architecture

### 5.1 Server Components

Server Components are the default for route pages and layouts. Representative list pages:

- [subjects/page.tsx](../../src/app/(dashboard)/management/subjects/page.tsx)
- [admission/page.tsx](../../src/app/(dashboard)/management/admission/page.tsx)

Pages perform server-side authentication/data loading and pass serialized data into feature components.

### 5.2 Client Components

Client Components are used only for browser interactions such as form state, URL table controls, modals, file selection, and navigation state. They declare `"use client"` at the top.

Examples include:

- [admission-application-form.tsx](../../src/modules/admission/components/applicant/admission-application-form.tsx)
- [sidebar.tsx](../../src/components/layouts/sidebar.tsx)
- [use-table-params.ts](../../src/hooks/use-table-params.ts)

Server-only Prisma, repository, and service modules are not imported into Client Components.

### 5.3 Route Organization

Verified route groups and areas include:

- `(auth)`: Clerk sign-in and sign-up flows.
- `(dashboard)`: authenticated application dashboards and management pages.
- `admission`: applicant-facing admission pages.
- `api/admission`: upload authorization and admission submission.
- `api/webhooks/clerk`: Clerk webhook endpoint.
- `auth/redirect`: role/profile redirect.

The [src/proxy.ts](../../src/proxy.ts) file installs Clerk middleware and applies it to application and API routes while excluding Next.js assets and static file extensions.

### 5.4 Dashboard Layout

The dashboard layout combines the sidebar and navbar around a main content region. It also declares `export const instant = false`, as implemented in [dashboard/layout.tsx](../../src/app/(dashboard)/layout.tsx).

Navigation and route behavior are currently mixed across layout/components and individual pages. The spec does not infer a final authorization model for every route; server-side checks must be verified per mutation and protected page.

## 6. Authentication

### 6.1 Clerk Integration

Clerk is provided at the root layout through `ClerkProvider`. Clerk middleware is installed in [src/proxy.ts](../../src/proxy.ts).

The application uses:

- `auth()` for the Clerk session identity.
- `clerkClient()` where server code needs Clerk user details, such as primary email.
- Clerk sign-in and sign-up App Router pages.

### 6.2 Schoolex User Linking

[auth.service.ts](../../src/modules/auth/services/auth.service.ts) resolves the Clerk `userId` to a Prisma `User` through `clerkId`.

`getCurrentUser()` returns `null` when:

- there is no Clerk session;
- no matching Schoolex `User` exists; or
- the Schoolex account is inactive.

This means a valid Clerk account can exist without an active or linked Schoolex account. The auth redirect route sends such users to `/admission/apply`.

### 6.3 Authorization

[authorization.service.ts](../../src/modules/auth/services/authorization.service.ts) provides server-side helpers:

- `requireRole(allowedRoles)`
- `requireAdmin()`
- `requireAuthenticatedClerkUser()`

The helpers redirect unauthenticated or unauthorized users. Mutations call these helpers before validation or service execution. The `UserRole` enum is stored in Prisma and is distinct from `AccountProfileType`, which is a separate currently-defined admission/account concept.

### 6.4 Verified Roles

| Role | Verified use |
|---|---|
| `ADMIN` | Administrative pages and mutations |
| `TEACHER` | Role-specific dashboard routing |
| `STUDENT` | Role-specific dashboard routing |
| `GUARDIAN` | Role-specific dashboard routing |

Role constants and profile records come from [schema.prisma](../../prisma/schema.prisma).

## 7. Server Actions

Server Actions use the `"use server"` directive and are primarily located in `src/modules/*/actions`.

A representative action is [subject.actions.ts](../../src/modules/subject/actions/subject.actions.ts). Its established workflow is:

1. Call `requireAdmin()` or another authorization helper.
2. Convert `FormData` to a plain input object.
3. Validate with a Zod schema.
4. Execute a service function.
5. Map expected domain errors to field errors or messages.
6. Call `revalidatePath()` and, where appropriate, `redirect()`.

Action results commonly use serializable state objects containing:

- `success`
- `message`
- optional `fieldErrors`

Create actions may redirect after success. Update actions commonly return a success/error state for the active form.

## 8. API Route Patterns

### 8.1 Route Handlers

API Route Handlers live under `src/app/api`. Current verified endpoints include:

- `POST /api/admission/upload/authorize`
- `POST /api/admission/submit`
- `POST /api/webhooks/clerk`

Route Handlers use `NextRequest`/`NextResponse`, parse JSON defensively, use Zod where request structure is validated, and return explicit HTTP statuses.

### 8.2 Admission Submission Pattern

The admission routes implement a more security-sensitive pattern:

1. Verify Clerk authentication.
2. Parse and validate the JSON body.
3. Validate file metadata against Zod schemas.
4. Generate or verify a signed upload manifest.
5. Verify uploaded objects in Supabase Storage.
6. Call the admission service.
7. Return serializable success/error data.

This pattern is verified in [submit/route.ts](../../src/app/api/admission/submit/route.ts) and [authorize/route.ts](../../src/app/api/admission/upload/authorize/route.ts).

### 8.3 Clerk Webhook

The Clerk webhook uses `verifyWebhook` and returns an acknowledgement. The implementation explicitly records that Schoolex does not currently process Clerk webhook events because official accounts are created through admin workflows.

## 9. Validation and Error Handling

Zod is used for:

- Mutation/form input.
- URL query parameters.
- API request bodies.
- Admission file metadata.

Representative schemas are under [src/modules/subject/schemas](../../src/modules/subject/schemas) and [src/modules/admission/schemas](../../src/modules/admission/schemas).

Established patterns include:

- `safeParse()` for user-facing validation.
- Zod issue collection by field.
- Schema transforms for normalized values such as uppercase subject codes.
- Explicit service error classes for expected business errors.
- Mapping Prisma `P2002` unique constraint failures to domain-level duplicate errors.
- Logging unexpected server errors, then returning generic user-facing messages.

No application-wide structured exception/response framework is currently verified. New code should follow the module's existing domain error pattern rather than introducing a new framework.

## 10. Prisma and PostgreSQL

### 10.1 Shared Prisma Setup

The shared server client is [src/lib/prisma.ts](../../src/lib/prisma.ts). It:

- imports the generated Prisma client;
- creates a `PrismaPg` adapter;
- requires `DATABASE_URL`;
- reads `prisma/certs/supabase-ca.crt`;
- enables a shared cached Prisma instance outside production.

The Prisma generator uses:

```prisma
provider = "prisma-client"
output   = "../generated/prisma"
```

Database access is server-only. The repository guide and `server-only` imports keep this boundary established.

### 10.2 Database Model Areas

The [Prisma schema](../../prisma/schema.prisma) covers the following model groups:

1. Identity: `User`, `Student`, `Guardian`, `StudentGuardian`, `Teacher`.
2. Academic structure: `AcademicYear`, `Class`, `Section`, `Subject`, `ClassSubject`.
3. Enrollment: `Enrollment`.
4. Teaching: `TeacherAssignment`, `Period`, `TimetableEntry`.
5. Attendance: `Attendance`.
6. Assessment: `Examination`, `ExaminationClass`, `ExaminationSubject`, `StudentMark`, `AnnualResult`.
7. Progression: `PromotionBatch`, `PromotionBatchItem`.
8. Communication: `Announcement`, `AnnouncementRoleAudience`, `AnnouncementClassAudience`.
9. Admission: `AdmissionApplication`, `AdmissionDocument`, `AdmissionPayment`.

Primary keys are UUID strings in the application model. The schema uses PostgreSQL enums, unique constraints, foreign keys, cascade/restrict deletion rules, and indexes.

### 10.3 Data Integrity Pattern

The verified implementation uses:

- transactions for combined list/count queries;
- explicit Prisma `select` objects;
- case-insensitive search for current PostgreSQL text filters;
- deterministic secondary ordering where pagination needs it;
- bounded page sizes;
- unique constraints plus application duplicate pre-checks;
- database relationships and on-delete policies rather than relying only on UI checks.

Representative repository behavior is [subject.repository.ts](../../src/modules/subject/repositories/subject.repository.ts).

### 10.4 Migrations

Nine migration folders are committed under [prisma/migrations](../../prisma/migrations). The migration sequence demonstrates:

- initial school-management schema;
- Clerk replacing the earlier password field;
- account/invitation support;
- removal of a subject-name unique constraint;
- admission models;
- admission upload batch identifier;
- admission payment fields;
- mock payment enum;
- payment model additions.

Schema changes require committed Prisma migrations; the repository's package scripts do not add custom migration shortcuts.

## 11. Supabase Storage

### 11.1 Configuration

The project has separate browser and server Supabase clients:

- [supabase/client.ts](../../src/lib/supabase/client.ts) uses public Next.js environment variables.
- [supabase/admin.ts](../../src/lib/supabase/admin.ts) uses server-only Supabase credentials.

The browser client is used for direct authorized uploads. The server admin client verifies uploaded files and creates signed URLs.

### 11.2 Admission Storage

Admission files use the private `admission-files` bucket. Storage paths use the shape:

```text
admissions/<batch-uuid>/<file-uuid>.<jpg|png|webp|pdf>
```

Verified restrictions include:

- exactly one `STUDENT_PHOTO`;
- at least one `SUPPORTING_DOCUMENT`;
- server-generated UUID filenames;
- MIME and extension consistency;
- size limits declared in admission file schemas;
- signature verification;
- 5-minute signed URL default for viewing;
- 2-hour signed upload manifest TTL.

The signed manifest implementation uses HMAC SHA-256 and timing-safe signature comparison in [admission-upload-manifest.service.ts](../../src/modules/admission/services/admission-upload-manifest.service.ts).

## 12. Admission and Payment

### 12.1 Admission States

`AdmissionApplicationStatus` has:

- `PENDING_REVIEW`
- `APPROVED_AWAITING_PAYMENT`
- `PAYMENT_COMPLETED`
- `REJECTED`

`AdmissionPaymentStatus` covers pending, initiated, paid, failed, cancelled, expired,
refund-pending, and refunded states. An expired checkout attempt may still be verified
with the provider and marked paid only after successful verification.

### 12.2 Admission Workflow

The established workflow is:

1. An applicant submits personal, guardian, education, and file details.
2. An application and documents are persisted.
3. An administrator reviews and approves or rejects the application.
4. An approved application can initiate payment.
5. A payment provider checkout is created or reused.
6. Payment verification marks the application/payment as paid.
7. Admission finalization may create the official student/guardian account records.

The detailed admission module guide is [schoolex-admission-student-module-development-guide.md](../schoolex-admission-student-module-development-guide.md).

### 12.3 Payment Provider Pattern

The [payment module](../../src/modules/payment) uses a provider interface/factory. The verified implementation includes a mock provider and disables it in production. Only `MOCK` is active in the factory. `SSLCOMMERZ` is present in type/schema fields and appears in comments or enum migrations, but no live provider implementation is currently verified.

Provider checkout creation is protected by a persisted idempotency key and database-backed
claim/lease on `AdmissionPayment`. Provider calls remain outside database transactions.
Provider implementations must explicitly declare whether creation is idempotent, whether
reconciliation is supported, and whether a definite provider-side not-found result authorizes
a safe retry. The current MOCK implementation is deterministic for repeated creation calls,
but does not claim provider reconciliation support.

## 13. Shared Frontend Components

### 13.1 Shared Layout

[src/components/layouts](../../src/components/layouts) contains navigation, sidebar, logo, footer, and navbar components.

The sidebar supports:

- desktop collapsed mode;
- medium and large breakpoint behavior;
- mobile overlay/open-close behavior;
- active route highlighting.

### 13.2 Shared Tables

The established table pattern combines:

- [Table.tsx](../../src/components/shared/Table.tsx)
- [TableColumn.ts](../../src/components/shared/TableColumn.ts)
- `src/components/shared/data-table/*`

Shared controls cover:

- search;
- pagination;
- page size;
- sort selection.

[use-table-params.ts](../../src/hooks/use-table-params.ts) synchronizes table state into URL search params and resets pagination when filters or sorting change.

List pages parse query params through Zod, repository query methods perform filtered/paginated queries, and repositories cap page size.

### 13.3 Theme

The [global stylesheet](../../src/app/globals.css) uses Tailwind 4 `@theme inline` tokens for:

- typography;
- background, foreground, surface, muted, border;
- primary, secondary, warning, danger, success;
- card/button radius.

Both light and dark CSS variable sets exist. `:root` and `.dark` define theme values, and components use established semantic utilities such as `bg-background`, `bg-surface`, `text-foreground`, and `border-border`.

### 13.4 Feedback

The root layout installs Sonner as the global toast outlet. Shared module components include an empty state, and forms implement inline messages/errors. Sonner, inline state, and redirects are the verified feedback mechanisms; no global toast/error service is established.

## 14. Environment and Setup

### 14.1 Environment Variables

The following variables are referenced or observed in source/configuration:

**Application and database**

- `DATABASE_URL`
- `DIRECT_URL`
- `NEXT_PUBLIC_APP_URL`

**Clerk**

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `CLERK_WEBHOOK_SIGNING_SECRET`
- `INITIAL_ADMIN_CLERK_ID`
- `INITIAL_ADMIN_EMAIL`

**Supabase**

- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Legacy/alternate Supabase and PostgreSQL variable names also exist in local environment configuration. The current code explicitly requires only the variables named in the Supabase and Prisma modules plus Clerk SDK configuration.

**Admission and payment**

- `ADMISSION_UPLOAD_TOKEN_SECRET` (required to contain at least 32 bytes)
- `PAYMENT_PROVIDER` (currently `MOCK` is supported outside production)

Do not commit real secret values. `.env.local` is present locally but should not be used as a source file or documented with its contents.

### 14.2 Database Setup

The implementation requires:

- PostgreSQL.
- `DATABASE_URL`.
- a valid Supabase CA certificate at `prisma/certs/supabase-ca.crt` because the shared client reads it directly.
- committed Prisma migrations to be applied to the target database.

The exact local database provisioning process is unclear from scripts and README; no custom database setup script is present.

### 14.3 Local Development

The package scripts are:

```bash
npm run dev
npm run build
npm run start
npm run lint
```

Direct Prisma commands are available through the installed Prisma package:

```bash
npx prisma generate
npx prisma migrate dev
npx prisma migrate deploy
npx prisma migrate status
npx prisma studio
```

These are Prisma CLI capabilities and standard repository operations, not custom scripts declared in `package.json`.

## 15. Verification and Testing

No focused test files or test script are currently verified in the repository. `package.json` has no `test` script.

Vitest and Playwright are proposed in the draft LLD but are not configured dependencies or scripts in the current project.

Before changes, use the smallest relevant check:

```bash
npm run lint
npm run build
npx tsc --noEmit
```

The build, lint, or migration checks have not been inferred to have passed merely because source code exists.

## 16. Technical Constraints

- Single Next.js application: no separate deployed microservices backend is verified.
- PostgreSQL is centralized through Prisma.
- Clerk is authoritative for authentication, while Prisma `User` records and `isActive` remain authoritative for application account status and roles.
- Server Components and Server Actions must not be used to expose Prisma/repository internals to the browser.
- Protected mutations require server-side authorization; route visibility alone is insufficient.
- Database constraints and Prisma migrations are the final data-integrity mechanism.
- Supabase Storage is private and admission uploads require server authorization and verification.
- The mock payment provider must not be used in production.
- External hosting/deployment details are not established by executable configuration.
- Exact performance, concurrency, availability, backup, and retention targets are unclear.
- The repository contains both current code and draft design documents that use future-tense or proposed technologies.

## 17. Established Patterns for Future Features

New domain features should follow these verified patterns:

1. Read [src/modules/CLAUDE.md](../../src/modules/CLAUDE.md) and the relevant module guide before implementation.
2. Place domain code under `src/modules/<module>`.
3. Put external input in Zod schemas.
4. Put authorization in server actions, route handlers, or page/service entry points as required.
5. Keep Prisma access in repositories.
6. Keep business orchestration and domain errors in services.
7. Keep route files focused on parameter parsing, access checks, data loading, and page composition.
8. Prefer Server Components and small Client Component boundaries.
9. Use URL search params and shared table controls for list/filter/sort/pagination behavior.
10. Revalidate affected pages after mutations.
11. Use the shared theme tokens and shared feedback/empty/table components.
12. Add Prisma migrations with schema changes.
13. Add focused tests when testing infrastructure is introduced or an existing test convention is established.

Do not add microservices, a separate API framework, an additional authentication system, a second Prisma client, or a new UI library unless a concrete requirement requires it.

## 18. Unclear Areas and Future Decisions

The following items are not conclusively defined by the executable project:

- Production hosting and deployment configuration.
- Database backup, retention, and disaster recovery.
- Browser support targets and observability/error-reporting integration.
- Automated test strategy and coverage threshold.
- Whether all management routes are consistently protected at page level.
- Role-based dashboard behavior beyond current routing and role switches.
- A live SSLCommerz or other payment provider implementation.
- Production payment callback verification and refund operations.
- The relationship and rollout plan for local draft requirements/design documents versus implementation.
- Exact account invitation/initial-admin provisioning automation.

These areas should be decided only when implementation or deployment requirements explicitly establish them.
