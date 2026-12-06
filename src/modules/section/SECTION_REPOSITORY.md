# Section Repository Documentation

This document provides an overview of the data access layer for the **Section** module (`src/modules/section/repositories/section.repository.ts`).

## Overview

The section repository handles all database queries and interactions with Prisma for the `Section` model. Following the modular architecture guidelines, this is the **only** layer within the section module authorized to import `prisma` and perform database operations.

---

## Types & Data Structures

### `GetSectionsParams`
Parameters used for filtering, sorting, and pagination when listing sections:
- `page`: `number` (1-indexed page number)
- `limit`: `number` (items per page, capped at 100)
- `search?: string` (search term matched against section name or parent class name)
- `classId?: string` (filter by a specific class ID)
- `sortOrder?: "asc" | "desc"` (sorting order for section names, defaults to `"asc"`)

### `AdminSectionListItem`
The payload type returned by `getSections`, containing selected section details along with parent class information and enrollment counts for active academic years.

---

## Repository Functions

### 1. `getSections(params: GetSectionsParams)`
Retrieves a paginated list of sections based on search criteria, class filter, and sorting options. 
- Performs a Prisma transaction to fetch both the data list and the total count.
- Includes related class information and active enrollment counts.
- Sorts by class sort order, then section name, and lastly by ID for stability.

### 2. `getSectionSummary()`
Fetches summary statistics for sections and students:
- Total number of sections.
- Total number of enrolled students in active academic years.

### 3. `getSectionById(id: string)`
Retrieves detailed information for a single section by its unique identifier, including its associated class.

### 4. `createSection(data: CreateSectionData)`
Creates a new section with a given name, class ID, and optional capacity.

### 5. `updateSection(id: string, data: UpdateSectionData)`
Updates an existing section's details (such as name or capacity) by its unique identifier.
