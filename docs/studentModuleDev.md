# Schoolex — Student & Guardian Account Registration Development Context

## Project
Schoolex is a single-school management application for a school in Bangladesh.

### Technology stack
- Next.js App Router
- TypeScript
- Prisma ORM
- PostgreSQL (Supabase)
- Clerk authentication
- Zod validation
- Tailwind CSS
- Node.js 22

Current relevant versions:
- Next.js 16.4.6
- Prisma 7.10.1
- Clerk 7.10.9

## Confirmed account registration policy

Students and guardians can register their own login accounts, but only for official Student or Guardian records that an administrator has already created.

The system uses a registration request and administrator approval workflow.

Important distinctions:
1. Student/Guardian record = official school record.
2. User account = login identity.
3. Enrollment = student's class/section placement for an academic year.

These are separate operations.

### Student workflow
1. Administrator creates the official Student record.
2. Student submits a registration request and creates a Clerk account without an invitation.
3. Schoolex stores a PENDING registration request.
4. Administrator verifies the applicant against an existing Student record.
5. Administrator selects the correct Student record and approves.
6. Schoolex creates an application User record, links it to Student, and sets isActive=true.
7. Student can access only their own permitted information.

### Guardian workflow
1. Administrator creates the official Guardian record and StudentGuardian relationships.
2. Guardian submits a registration request and creates a Clerk account without an invitation.
3. Schoolex stores a PENDING registration request.
4. Administrator verifies the applicant against an existing Guardian record and checks its StudentGuardian relationships.
5. Administrator selects the correct Guardian record and approves.
6. Schoolex creates an application User record, links it to Guardian, and sets isActive=true.
7. Guardian can access all students associated with that Guardian record.

### Important restrictions
- Registration must not create an official Student or Guardian record.
- Registration must not create Enrollment.
- Guardian registration must not automatically create StudentGuardian relationships.
- Admission number alone is not sufficient identity proof.
- A guardian cannot gain access to a student merely by submitting that student's admission number.
- No Clerk invitation system.
- Pending and rejected requests cannot access protected application data.
- Application roles and account associations are controlled server-side.
- User.isActive must be checked server-side; setting it false does not automatically revoke Clerk sessions.

## Proposed registration request model

A separate AccountRegistrationRequest model is recommended, with:
- id
- clerkId (unique)
- email
- role (STUDENT or GUARDIAN)
- status (PENDING, APPROVED, REJECTED)
- submitted identity information
- reviewedAt
- reviewedBy
- reviewNote
- createdAt
- updatedAt

Guardian requests may need a separate request-to-student relation to retain multiple student identifiers submitted for verification. Finalize this design before migration.

Do not create a User record for every pending request unless there is a clear reason. The proposed approach is to create the application User record during successful administrator approval.

## Existing data model support

User:
- id
- username (unique)
- email (optional, unique)
- clerkId (unique)
- role
- isActive
- lastLoginAt
- student (one-to-one)
- guardian (one-to-one)
- teacher (one-to-one)

Student:
- userId String? @unique
- user User?
- guardians StudentGuardian[]
- enrollments Enrollment[]

Guardian:
- userId String? @unique
- user User?
- students StudentGuardian[]

StudentGuardian:
- composite primary key [studentId, guardianId]
- relationship
- isPrimary
- isEmergencyContact

Student.userId and Guardian.userId already support zero-or-one User account per official record.

## Project architecture

Use the existing `src/modules/` structure.

Example:
src/modules/<feature>/
  actions/
  components/
  repositories/
  schemas/
  services/
  types/

Responsibilities:
- app/: route files, access checks, params parsing, data loading, page composition.
- repositories/: all Prisma access, database filtering, pagination, transactions.
- services/: business rules and use cases.
- actions/: Server Action boundary; authorization, Zod validation, service calls, revalidation.
- schemas/: Zod schemas.
- components/: UI components.
- types/: module-specific types.

Rules:
- Repository is the only layer that imports Prisma.
- Do not import repositories or Prisma into Client Components.
- Server Components call services directly for data retrieval, not Server Actions.
- Server Actions independently authorize every mutation.
- Enforce resource-level access on the server.
- Use database-level filtering and pagination.
- Use transactions for related writes.
- Do not trust client-provided role, Student ID, Guardian ID, or ownership information.
- Do not introduce generic role-permission maps.
- Use the Section module as the authoritative reference for the current project structure and coding conventions.
- Preserve existing route/folder spellings unless explicitly asked to change them.

## Existing authorization helpers

```ts
import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import { getCurrentUser } from "@/src/modules/auth/services/auth.service";
```

`requireAdmin()` is used for administrator-only pages and actions.
`requireRole([...])` is used for multiple-role access.
All protected operations must perform server-side authorization.

## Relevant existing modules
- src/modules/students/
- src/modules/guardians/
- src/modules/auth/
- src/modules/section/
- src/modules/enrollment/

## Existing account creation decision
Teacher account creation currently works through direct administrator-created Clerk accounts. Student and guardian accounts will use the new self-registration plus administrator approval workflow. Do not reintroduce the Clerk invitation flow.

## Development approach

Before writing implementation code:
1. Inspect the existing Student and Guardian module files.
2. Inspect the Section module files to follow the current authoritative pattern.
3. Inspect existing Clerk sign-up, webhook, and auth services to understand how Clerk identities are currently synchronized.
4. Finalize registration request schema and identity verification fields.
5. Finalize guardian multiple-student request representation.
6. Finalize rejected-request resubmission and Clerk identity handling.
7. Then implement incrementally: Prisma schema/migration, repository, schema/service, Server Actions, UI, access control, tests.

Do not invent existing code or assume file contents. Ask me for the specific files needed before making code changes.

## User's coding preferences
- Explain technical decisions in accessible language, from an expert perspective.
- Prefer practical, maintainable solutions over overengineering.
- Keep code modular and consistent with existing project patterns.
- Use the Section module as the final pattern when existing modules differ.
- Ask for actual source files when necessary.
- Do not start implementation until the design details have been finalized.