# Schoolex — Project Development Guidelines

## 1. Project Overview

Schoolex is a School Management System (SMS) designed to manage academic operations, school administration, teachers, students, guardians, attendance, examinations, results, and related activities.

The project follows a modular monolithic architecture using Next.js App Router.

### Technology Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Authentication:** Clerk
- **Validation:** Zod
- **Styling:** Tailwind CSS
- **UI:** React Server Components and Client Components

Use the existing versions and configurations in the project. Do not upgrade dependencies or introduce alternative technologies without a clear requirement.

---

## 2. Project Architecture

The project follows a layered modular monolithic architecture.

The main source directory is `src/`.

```text
src/
├── app/
├── components/
│   ├── landing/
│   ├── layouts/
│   └── shared/
├── hooks/
├── lib/
├── modules/
└── types/
```

### Folder Responsibilities

| Directory | Responsibility |
|---|---|
| `app/` | App Router pages, layouts, route composition, API routes and webhooks |
| `components/landing/` | Landing page components |
| `components/layouts/` | Application layouts and navigation components |
| `components/shared/` | Reusable components shared across modules |
| `hooks/` | Reusable React hooks |
| `lib/` | Shared infrastructure, utilities and configurations |
| `modules/` | Business modules and their implementation |
| `types/` | Types shared across multiple modules |

Follow the existing folder structure. Do not introduce alternative architectural directories such as `features/`.

### Module Development

Each business module generally follows this structure:

```text
module-name/
├── actions/
├── components/
├── repositories/
├── schemas/
├── services/
└── types/
```

Not every module requires every directory. Create only what is necessary.

**Important:** Before implementing or modifying a module, read `src/modules/CLAUDE.md` and follow its module-specific development guidelines.

---

## 3. Architectural Principles

### Modular Monolith

- Keep business functionality separated into modules.
- Each module should own its business logic and data-access responsibilities.
- Avoid unnecessary dependencies between modules.
- Reuse existing shared infrastructure instead of duplicating it.
- Do not introduce microservices, CQRS, event sourcing, or additional architectural patterns without a concrete requirement.

### Separation of Concerns

Maintain clear responsibilities:

- Pages compose UI and load data.
- Components handle presentation and user interaction.
- Server Actions handle mutation requests.
- Services implement business rules and use cases.
- Repositories handle database access.
- Schemas validate external input.

Do not mix these responsibilities unnecessarily.

---

## 4. Next.js Development Guidelines

### Server Components by Default

- Prefer React Server Components.
- Use Client Components only when client-side functionality is required.
- Keep `"use client"` boundaries as small as possible.
- Avoid unnecessary client-side data fetching when server-side data loading is sufficient.
- Do not import Prisma, repositories, or server-only modules into Client Components.

### Data Fetching

- Use server-side services or repositories for data access.
- Avoid calling Server Actions from Server Components merely to retrieve data.
- Fetch only the data required by the page.
- Use database-level filtering, sorting, and pagination.

### Server Actions

- Use Server Actions for mutations initiated by the application UI.
- Authenticate and authorize every protected mutation.
- Validate external input on the server.
- Return serializable results.
- Revalidate affected routes or data after successful mutations.
- Keep business logic inside services rather than Server Actions.

### Routing

- Keep route files focused on access checks, parameter handling, data loading, and page composition.
- Follow the existing App Router conventions.
- Preserve established route names and paths unless a deliberate route change is required.
- Do not introduce unnecessary API routes when Server Actions or Server Components are sufficient.

---

## 5. Database and Prisma Guidelines

- Use the existing shared Prisma client from `@/src/lib/prisma`.
- Do not create additional Prisma client instances.
- Keep database access on the server.
- Prefer Prisma ORM operations over raw SQL.
- Use `select` to retrieve only the necessary fields.
- Use transactions when multiple related database operations must succeed or fail together.
- Respect existing relations, foreign keys, unique constraints, and deletion policies.
- Handle Prisma errors appropriately.
- Never assume a database schema change is complete without the required migration.

### Data Integrity

- Treat database constraints as the final source of data integrity.
- Application-level checks may provide friendly validation messages but do not replace database constraints.
- Handle unique constraint violations and concurrent requests.
- Do not silently ignore failed database operations.

---

## 6. Authentication and Authorization

Clerk is used for authentication.

Follow the existing authentication and authorization implementation.

- Reuse existing authentication helpers and authorization services.
- Never trust role, user ID, ownership ID, or school ID supplied by the client.
- Enforce authorization on the server.
- Protect every relevant Server Action, service entry point, and data-access operation according to its access requirements.
- Scope database queries to the authorized user, role, or school where applicable.
- Hiding a button or menu item is not sufficient authorization.
- Do not introduce a separate authentication system.

---

## 7. Validation and Type Safety

- Use TypeScript throughout the application.
- Avoid `any` unless there is a strong technical justification.
- Use Zod for validating external input.
- Keep validation schemas close to their relevant business modules.
- Infer TypeScript types from Zod schemas where appropriate.
- Handle missing, empty, null, and invalid values explicitly.
- Do not rely exclusively on client-side validation.

Avoid unnecessary type duplication and unsafe type assertions.

---

## 8. Error Handling

Handle errors according to their actual nature:

- Validation errors
- Authentication errors
- Authorization errors
- Not-found errors
- Business rule violations
- Database constraint errors
- Unexpected application errors

Guidelines:

- Return understandable messages to users.
- Do not expose raw database errors, stack traces, secrets, or internal implementation details.
- Log unexpected server errors appropriately.
- Do not silently swallow errors.
- Follow existing project error-handling conventions.

---

## 9. UI and Styling Guidelines

- Follow the existing Tailwind CSS configuration and design system. 
- Reuse existing theme tokens and shared components.
- Maintain consistent spacing, typography, colors, borders, and interaction patterns.
- Use semantic HTML.
- Ensure accessible labels and keyboard interactions.
- Include loading, pending, empty, validation, success, and error states where appropriate.
- Avoid duplicating shared UI components.
- Do not introduce another UI library without a clear reason.

### Existing Theme Tokens

Use the established theme classes inside @globals.css, including:

- `bg-background`
- `bg-surface`
- `bg-muted`
- `text-foreground`
- `text-muted-foreground`
- `border-border`
- `bg-primary`
- `text-primary`

Inspect the existing styles before introducing new colors or design patterns.

---

## 10. Security and Performance

- Never expose secrets, environment variables, or sensitive server-side information to the client.
- Do not trust client-provided data.
- Avoid unnecessary database queries.
- Prevent N+1 query patterns where practical.
- Use database-level pagination and filtering.
- Avoid fetching entire tables when only a subset is required.
- Keep client-side JavaScript minimal.
- Use appropriate loading and caching strategies based on the data's requirements.
- Do not add caching that could expose stale or unauthorized data.

---

## 11. Development Workflow

Before implementing a feature:

1. Understand the requested functionality and business requirements.
2. Inspect the existing project structure.
3. Read the relevant global and module-specific instructions.
4. Examine related Prisma models and relationships.
5. Inspect existing implementations of similar functionality.
6. Identify authentication, authorization, and validation requirements.
7. Propose an implementation plan when the task has multiple architectural or business decisions.

During implementation:

- Follow existing project conventions.
- Reuse existing utilities and components.
- Make the smallest reasonable changes.
- Avoid unrelated refactoring.
- Keep responsibilities separated.
- Consider edge cases and data integrity.

After implementation:

- Run relevant linting and TypeScript checks.
- Run relevant tests when available.
- Review the modified files for unintended changes.
- Report what was implemented and which checks were actually performed.
- Mention any required Prisma migration or manual setup steps.

Never claim that a test, migration, or build succeeded unless it was actually executed successfully.

---

## 12. General Instructions for Claude Code

- Inspect existing code before proposing replacements.
- Prefer consistency with established project patterns over introducing new abstractions.
- Do not assume that a feature or utility does not exist without checking.
- Do not modify unrelated files.
- Do not rename existing routes, directories, models, or fields as incidental cleanup.
- Do not introduce unnecessary dependencies.
- Do not overwrite existing functionality without understanding its purpose.
- Ask for clarification when an important business requirement is ambiguous.
- Explain significant architectural decisions and their trade-offs.
- Prioritize maintainability, data integrity, security, and practical implementation.

**Most importantly:** Treat the existing Schoolex codebase as the source of truth. These guidelines establish general development principles, but actual implementation must remain consistent with the project's current code, configuration, and established conventions.