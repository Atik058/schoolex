# Classes Services Documentation

This document provides an overview of the business logic and orchestration services in the **Classes** module (`src/modules/classes/services/`).

In accordance with the modular architecture guidelines, services orchestrate repository calls and encapsulate business rules without directly interacting with Prisma.

---

## Service Files

### 1. `admin-class.service.ts`
Handles administrative operations related to classes.
- **`getAdminClasses(params: ClassQueryParams)`**: Wraps and calls `findAdminClasses` from the repositories layer to fetch filtered/paginated classes for administrators.

### 2. `create-section.service.ts`
Handles the business logic for creating a new section within a class.
- **`createSectionService(data: CreateSectionData)`**:
  - Validates that the target class exists (`findClassById`). Throws `CLASS_NOT_FOUND` if it does not exist.
  - Checks for duplicate section names within the same class (`findSectionByClassAndName`). Throws `SECTION_ALREADY_EXISTS` if a conflict is found.
  - Delegates section creation to the repository (`createSection`).

### 3. `get-classes-for-user.service.ts`
Orchestrates role-based class retrieval based on the user's role.
- **`getClassesForUser(user, params)`**:
  - Inspects the user's role (`ADMIN`, `TEACHER`, `STUDENT`).
  - Routes to the appropriate service/repository query (currently implemented for `ADMIN`, with placeholders for `TEACHER` and `STUDENT`).
  - Throws an `UNAUTHORIZED` error if the role is unrecognized or unsupported.
