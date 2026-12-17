
# Modular Development Guide

This document outlines the architectural patterns for the **Schoolex** project. All new features and modules should adhere to these conventions to maintain consistency.

## 1. Directory Structure
All domain-specific code resides in `src/modules/[module-name]/`.

```text
src/modules/[module-name]/
├── actions/      # Server Actions: Form handling, mutations
├── components/   # Feature-specific UI components
├── repositories/ # Database interaction layer (Prisma)
├── schemas/      # Zod validation schemas
├── services/     # Business logic/orchestration
└── types/        # TypeScript definitions
```

## 2. Core Principles

### A. Repository-Driven Data Access
*   **Location:** `repositories/`
*   **Rule:** This is the **only** layer allowed to import `prisma` and perform database queries. 
*   **Purpose:** Decouples the business logic from the database schema.

### B. Service-First Business Logic
*   **Location:** `services/`
*   **Rule:** Orchestrate repository calls and business rules here. Never call `prisma` directly from a service.
*   **Purpose:** Centralizes business logic and makes it easily testable.

### C. Server-Action Pattern
*   **Location:** `actions/`
*   **Workflow:**
    1.  **Auth:** Perform authorization checks (e.g., `requireAdmin()`).
    2.  **Validate:** Use Zod schemas from `schemas/`.
    3.  **Execute:** Call a service function.
    4.  **Respond:** Return a structured `FormState` object (including error messages/fields).

### D. Standardized List/Table Pattern
*   **Hooks:** Use `src/hooks/use-table-params.ts` to manage URL-based state (sorting, pagination, search).
*   **Components:** Leverage `src/components/shared/data-table/` for consistent table controls.

## 3. Workflow for a New Feature

1.  **Define:** Create necessary types in `types/` and validation schemas in `schemas/`.
2.  **Repository:** Write the data access functions in `repositories/`.
3.  **Service:** Write the business logic in `services/`.
4.  **Action:** Create the server action in `actions/` that ties validation, auth, and the service together.
5.  **UI:**
    *   **Page:** Use a server component in `src/app/.../page.tsx` to fetch data.
    *   **Component:** Pass the fetched data to a client component for rendering.
