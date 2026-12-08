<!-- # Schoolex — Code Reuse & Performance Audit

This document reports concrete duplications, missed reuse opportunities, and performance bottlenecks found inside `src/` of the Schoolex codebase. Each finding is grounded in actual files (with line references) and includes a suggested fix. Findings are ranked by impact.

> Scope: only files under `src/` were audited. Prisma schema (`prisma/schema.prisma`) is referenced where it informs a finding, but schema-level recommendations are kept brief.

---

## Table of Contents

1. [Summary](#1-summary)
2. [Duplicated Code & Components](#2-duplicated-code--components)
   - 2.1 [The Section Module Is Implemented Twice](#21-the-section-module-is-implemented-twice)
   - 2.2 [`getFormString` Is Defined Three Times](#22-getformstring-is-defined-three-times)
   - 2.3 [Form Action Boilerplate Is Repeated](#23-form-action-boilerplate-is-repeated)
   - 2.4 [Form Input/Labelling Tailwind Strings Are Duplicated](#24-form-inputlabelling-tailwind-strings-are-duplicated)
   - 2.5 [Card Surface Style Is Duplicated Everywhere](#25-card-surface-style-is-duplicated-everywhere)
   - 2.6 [Two Different Row-Action Components](#26-two-different-row-action-components)
   - 2.7 [Two Different Filter/URL-State Hooks](#27-two-different-filterurl-state-hooks)
   - 2.8 [Pagination Component API Drift](#28-pagination-component-api-drift)
   - 2.9 [EmptyState Is Defined but Not Always Used](#29-emptystate-is-defined-but-not-always-used)
   - 2.10 [Summary/Stat Card Pattern](#210-summarystat-card-pattern)
   - 2.11 [`Table` Component Has a Built-in Empty State That Bypasses `EmptyState`](#211-table-component-has-a-built-in-empty-state-that-bypasses-emptystate)
   - 2.12 [Role-Based Dispatch Pattern Is Repeated](#212-role-based-dispatch-pattern-is-repeated)
   - 2.13 [`PageHeading` + Back Link Pattern Is Repeated](#213-pageheading--back-link-pattern-is-repeated)
3. [Performance Bottlenecks](#3-performance-bottlenecks)
   - 3.1 [Classes Page Uses `include: { sections: true }` — Fetches Every Section Row](#31-classes-page-uses-include-sections-true--fetches-every-section-row)
   - 3.2 [Admin Section List Fetches All Classes (limit: 100) for Filters](#32-admin-section-list-fetches-all-classes-limit-100-for-filters)
   - 3.3 [Create Section Page Fetches All Classes (limit: 100)](#33-create-section-page-fetches-all-classes-limit-100)
   - 3.4 [Teachers List Has No Pagination or Search](#34-teachers-list-has-no-pagination-or-search)
   - 3.5 [`getCurrentUser` Uses `include` Instead of `select`](#35-getcurrentuser-uses-include-instead-of-select)
   - 3.6 [No `<Suspense>` / `loading.tsx` Boundaries Anywhere](#36-no-suspense--loadingtsx-boundaries-anywhere)
   - 3.7 [Section Summary Runs Two Count Queries in a Transaction](#37-section-summary-runs-two-count-queries-in-a-transaction)
   - 3.8 [Section List `_count.enrollments` Filtered Count Is Expensive](#38-section-list-_countenrollments-filtered-count-is-expensive)
   - 3.9 [Prisma Imported Directly Into a Page (Server-only Leak)](#39-prisma-imported-directly-into-a-page-server-only-leak)
   - 3.10 [Sequential Queries Where Parallel Would Be Faster](#310-sequential-queries-where-parallel-would-be-faster)
   - 3.11 [No `revalidatePath` on Teacher Creation](#311-no-revalidatepath-on-teacher-creation)
   - 3.12 [Date Formatting Is Re-computed Per Row](#312-date-formatting-is-re-computed-per-row)
4. [Cross-Cutting Observations](#4-cross-cutting-observations)
5. [Priority Action Plan](#5-priority-action-plan)

---

## 1. Summary

The codebase has good foundations: a shared `Table`, shared `data-table/*` controls, a `useTableParams` hook, and a layered module structure. But several patterns have been re-implemented per-module instead of being lifted into `src/components/shared/` or `src/lib/`. The most impactful finding is that **the Section feature exists twice** — once under `src/modules/section/` and once (in part) under `src/modules/classes/` — with duplicate schemas, services, repositories, actions, and forms. On the performance side, the largest wins are: replacing `include` with `select` in the classes list, paginating the teachers list, adding `loading.tsx`/`<Suspense>` boundaries, and stopping the fetch of 100 classes purely to populate filter dropdowns.

---

## 2. Duplicated Code & Components

### 2.1 The Section Module Is Implemented Twice

**Files involved:**

| Concern | Section module | Classes module |
|---|---|---|
| Schema | [src/modules/section/schemas/section.schema.ts](src/modules/section/schemas/section.schema.ts) | [src/modules/classes/schemas/section-schema.ts](src/modules/classes/schemas/section-schema.ts) |
| Service | [src/modules/section/services/section.service.ts](src/modules/section/services/section.service.ts) | [src/modules/classes/services/create-section.service.ts](src/modules/classes/services/create-section.service.ts) |
| Repository | [src/modules/section/repositories/section.repository.ts](src/modules/section/repositories/section.repository.ts) | [src/modules/classes/repositories/section.repository.ts](src/modules/classes/repositories/section.repository.ts) |
| Action | [src/modules/section/actions/section.actions.ts](src/modules/section/actions/section.actions.ts) (`createSectionAction`) | [src/modules/classes/actions/create-section-action.ts](src/modules/classes/actions/create-section-action.ts) (`createSectionAction`) |
| Form component | [src/modules/section/components/admin/section-form.tsx](src/modules/section/components/admin/section-form.tsx) | [src/modules/classes/components/create-section.tsx](src/modules/classes/components/create-section.tsx) |

**What's duplicated:**

- Two `createSectionSchema` definitions with near-identical field rules (name `min(1).max(50).trim()`, classId `uuid`, capacity `int.positive().nullable()`). The section module's version is more complete (adds `updateSectionSchema`, `sectionQuerySchema`); the classes version uses a `z.preprocess` to coerce strings.
- Two `createSectionService` functions that do the same "check class exists → check section name unique → create" flow. The section module's version additionally catches `P2002`; the classes version throws bare `Error("CLASS_NOT_FOUND")`.
- Two `findSectionByClassAndName` and `createSection` repository functions hitting the same `prisma.section` table with the same `classId_name` unique key.
- Two `getFormString` helpers (see [2.2](#22-getformstring-is-defined-three-times)).
- Two create-section form components with the same fields, same labels, same cancel/submit footer, and same feedback banner.

**Cross-module import smell:** [src/modules/section/services/section.service.ts:21](src/modules/section/services/section.service.ts#L21) imports `findClassById` from `../../classes/repositories/section.repository` — i.e., the section service depends on the classes module's repository. This is exactly the kind of cross-module deep import that `src/modules/CLAUDE.md` warns against.

**Suggested fix:**

1. Pick one canonical home for section CRUD. Recommend `src/modules/section/` since it already has the fuller schema, the update flow, the query schema, and the admin list/table UI.
2. Delete `src/modules/classes/schemas/section-schema.ts`, `src/modules/classes/services/create-section.service.ts`, `src/modules/classes/repositories/section.repository.ts`, `src/modules/classes/actions/create-section-action.ts`, and `src/modules/classes/components/create-section.tsx` — or re-export from the section module.
3. Move `findClassById` into a `src/modules/classes/repositories/class.repository.ts` (or keep it where it is but make the section module import from a public `index.ts` barrel rather than a deep repository path).
4. Add ESLint `no-restricted-imports` rules (via `eslint-plugin-import`) to prevent `modules/X` from importing `modules/Y/repositories/*` or `modules/Y/services/*` directly — only public barrels.

**Estimated LOC saved:** ~250 lines.

---

### 2.2 `getFormString` Is Defined Three Times

**Files:**

- [src/modules/section/actions/section.actions.ts:40](src/modules/section/actions/section.actions.ts#L40)
- [src/modules/classes/actions/create-section-action.ts:11](src/modules/classes/actions/create-section-action.ts#L11)
- [src/modules/teachers/actions/create-teacher-action.ts:8](src/modules/teachers/actions/create-teacher-action.ts#L8)

All three are the same 4-line function:

```ts
function getFormString(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}
```

**Suggested fix:** Move to `src/lib/form.ts` (or `src/lib/actions/form-helpers.ts`) and import everywhere. The section module already has sibling helpers (`getFormCapacity`, `getFieldErrors`, `getValidationMessage`, `getActionErrorMessage`) that should also be lifted — see [2.3](#23-form-action-boilerplate-is-repeated).

**Estimated LOC saved:** ~8 lines per module × 3 = ~24 lines.

---

### 2.3 Form Action Boilerplate Is Repeated

**Files:**

- [src/modules/section/actions/section.actions.ts](src/modules/section/actions/section.actions.ts) — `createSectionAction`, `updateSectionAction`
- [src/modules/classes/actions/create-section-action.ts](src/modules/classes/actions/create-section-action.ts) — `createSectionAction`
- [src/modules/teachers/actions/create-teacher-action.ts](src/modules/teachers/actions/create-teacher-action.ts) — `createTeacherAction`

Every action repeats the same shape:

```ts
export async function createXAction(prevState, formData) {
  try {
    await requireAdmin();
    const parsed = schema.safeParse({...});
    if (!parsed.success) {
      return { success: false, message: "...", errors: parsed.error.flatten().fieldErrors };
    }
    await service(parsed.data);
    revalidatePath("/management/x");
    return { success: true, message: "..." };
  } catch (error) {
    console.error("...", error);
    return { success: false, message: "Could not ..." };
  }
}
```

The section module additionally has `getFieldErrors`, `getValidationMessage`, `getActionErrorMessage` helpers that the other two modules don't have — so the same logic is implemented three different ways.

**Suggested fix:** Create `src/lib/actions/create-action.ts` exporting a factory:

```ts
export function createAction<I, S>({
  schema, service, revalidatePath, successMessage, errorMessage,
}: CreateActionOptions<I, S>) {
  return async (prevState: FormState, formData: FormData): Promise<FormState> => {
    await requireAdmin();
    const input = Object.fromEntries(formData.entries());
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return { success: false, message: "Please correct the form.", errors: parsed.error.flatten().fieldErrors };
    }
    try {
      await service(parsed.data);
      if (revalidatePath) revalidatePath(revalidatePath);
      return { success: true, message: successMessage };
    } catch (error) {
      console.error(error);
      return { success: false, message: errorMessage };
    }
  };
}
```

Each action then becomes a one-liner. This also standardises the `FormState` shape (`success`, `message`, `errors`) — currently `SectionActionState` uses `fieldErrors` while the others use `errors`.

**Estimated LOC saved:** ~40–60 lines.

---

### 2.4 Form Input/Labelling Tailwind Strings Are Duplicated

**Files:**

- [src/modules/classes/components/create-section.tsx:34-38](src/modules/classes/components/create-section.tsx#L34-L38)
- [src/modules/teachers/components/create-teacher-form.tsx:26-30](src/modules/teachers/components/create-teacher-form.tsx#L26-L30)

Both define the same two strings:

```ts
const inputClass =
  "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

const labelClass =
  "mb-1.5 block text-sm font-medium text-foreground";
```

And the section module's form ([src/modules/section/components/admin/section-form.tsx](src/modules/section/components/admin/section-form.tsx)) and edit modal ([section-edit-modal.tsx](src/modules/section/components/admin/section-edit-modal.tsx)) re-write the same input/label classes inline (with minor variations: `rounded-button` vs `rounded-lg`, `text-label` vs `text-sm`).

**Suggested fix:** Create `src/components/shared/form/` with:

- `<TextInput label error required name ... />`
- `<SelectInput label options ... />`
- `<TextArea label ... />`

Each encapsulates the label + input + error paragraph pattern. This would also eliminate the duplicated `{fieldError("name") && <p ...>}` blocks (which appear ~10 times across the two forms).

**Estimated LOC saved:** ~100+ lines, plus consistency.

---

### 2.5 Card Surface Style Is Duplicated Everywhere

**Files:** 15+ files use the literal class string `"rounded-xl border border-border bg-surface"` (with variations in padding and shadow):

- [src/app/(auth)/sign-up/[[...sign-in]]/AcceptInvitationForm.tsx:100](src/app/(auth)/sign-up/%5B%5B...sign-in%5D%5D/AcceptInvitationForm.tsx#L100)
- [src/app/(dashboard)/management/section/create/page.tsx:44](src/app/(dashboard)/management/section/create/page.tsx#L44)
- [src/app/(dashboard)/management/section/[id]/page.tsx:56](src/app/(dashboard)/management/section/%5Bid%5D/page.tsx#L56)
- [src/components/landing/hero.tsx:130](src/components/landing/hero.tsx#L130), [:141](src/components/landing/hero.tsx#L141), [:175](src/components/landing/hero.tsx#L175)
- [src/components/layouts/NavbarClient.tsx:106](src/components/layouts/NavbarClient.tsx#L106), [:152](src/components/layouts/NavbarClient.tsx#L152)
- [src/components/layouts/sidebar.tsx:115](src/components/layouts/sidebar.tsx#L115)
- [src/components/shared/feedback/empty-state.tsx:12](src/components/shared/feedback/empty-state.tsx#L12)
- [src/modules/classes/components/admin-class-list.tsx:78](src/modules/classes/components/admin-class-list.tsx#L78), [:124](src/modules/classes/components/admin-class-list.tsx#L124)
- [src/modules/classes/components/create-section.tsx:77](src/modules/classes/components/create-section.tsx#L77)
- [src/modules/section/components/admin/section-filters.tsx:66](src/modules/section/components/admin/section-filters.tsx#L66)
- [src/modules/section/components/admin/section-form.tsx:54](src/modules/section/components/admin/section-form.tsx#L54)
- [src/modules/section/components/admin/section-summary.tsx:31](src/modules/section/components/admin/section-summary.tsx#L31)
- [src/modules/teachers/components/create-teacher-form.tsx:94](src/modules/teachers/components/create-teacher-form.tsx#L94)

**Suggested fix:** Add a `<Card>` component in `src/components/shared/Card.tsx` with a `padding` prop (`"sm" | "md" | "lg"`) and optional `shadow`. Replace the literal strings. This also gives you one place to change the card surface when the design system evolves.

---

### 2.6 Two Different Row-Action Components

**Files:**

- [src/modules/section/components/admin/section-actions.tsx](src/modules/section/components/admin/section-actions.tsx) — Eye / Pencil / Trash2 icon buttons, with a modal-based edit flow.
- [src/app/(dashboard)/management/teachers/TeacherActions.tsx](src/app/(dashboard)/management/teachers/TeacherActions.tsx) — Eye / Pencil / Trash2 icon buttons, with `window.confirm` delete and link-based edit.

Both render the same three lucide icons (`Eye`, `Pencil`, `Trash2`) with similar (but not identical) Tailwind classes. The section version uses bordered icon buttons; the teacher version uses bare text-coloured icons. The delete behaviour differs (modal-disabled vs `window.confirm` stub).

**Suggested fix:** Create `src/components/shared/RowActions.tsx` taking `{ onView, onEdit, onDelete, viewHref?, editHref? }` and rendering the three icons consistently. The modal-vs-confirm difference can be handled by the parent via the `onEdit`/`onDelete` callbacks.

---

### 2.7 Two Different Filter/URL-State Hooks

**Files:**

- [src/hooks/use-table-params.ts](src/hooks/use-table-params.ts) — generic `updateParam(key, value)` that resets `page` to 1 on non-page changes.
- [src/modules/section/components/admin/section-filters.tsx:37-56](src/modules/section/components/admin/section-filters.tsx#L37-L56) — inline `updateQuery(updates)` that sets multiple keys at once and resets `page` to 1.

The `useTableParams` hook is the shared one (per `src/modules/CLAUDE.md` §2.D), but the section filters component re-implements the same logic inline because it needs to set *multiple* keys in one transition (e.g., changing `classId` and resetting `sortOrder`). The shared hook only supports single-key updates.

**Suggested fix:** Extend `useTableParams` to return `updateParams(updates: Record<string, string>)` in addition to `updateParam(key, value)`. Then `section-filters.tsx` can use the shared hook and delete its inline `updateQuery`.

---

### 2.8 Pagination Component API Drift

**Files:**

- [src/components/shared/data-table/pagination.tsx](src/components/shared/data-table/pagination.tsx) — accepts only `{ pagination }` and manages URL state internally.
- [src/modules/classes/components/admin-class-list.tsx:183-187](src/modules/classes/components/admin-class-list.tsx#L183-L187) — calls `<Pagination pagination={pagination} onPageChange={...} isPending={isPending} />`, passing props the component doesn't accept.

The `AdminClassList` component is passing `onPageChange` and `isPending` props that `Pagination` ignores. This is dead code that suggests the `Pagination` API was changed at some point and `AdminClassList` wasn't updated. Either the props should be honoured, or the call site should be cleaned up.

**Suggested fix:** Decide on one API. Since `Pagination` already manages URL state via `useRouter`/`useSearchParams`, the `onPageChange`/`isPending` props are redundant. Remove them from `AdminClassList`. -->

---

### 2.9 `EmptyState` Is Defined but Not Always Used

**File:** [src/components/shared/feedback/empty-state.tsx](src/components/shared/feedback/empty-state.tsx)

**Usage found:**

- Used in [admin-class-list.tsx:116](src/modules/classes/components/admin-class-list.tsx#L116) ✓
- Used in [admin-section-list.tsx:88](src/modules/section/components/admin/admin-section-list.tsx#L88) ✓
- **Not** used in [teachers/page.tsx](src/app/(dashboard)/management/teachers/page.tsx) — when `teachers` is empty, the shared `Table` component renders its own built-in empty state (see [2.11](#211-table-component-has-a-built-in-empty-state-that-bypasses-emptystate)).
- **Not** used in several other list pages (attendance, announcements, results, exams, students, subjects, guardians) — those pages likely have the same issue.

**Suggested fix:** Audit every list page to render `<EmptyState>` when data is empty, or make the `Table` component accept an `emptyState` render prop.

---

### 2.10 Summary/Stat Card Pattern

**File:** [src/modules/section/components/admin/section-summary.tsx](src/modules/section/components/admin/section-summary.tsx) renders a grid of stat cards (`label`, `value`, `description`, `icon`). The classes list has a similar (but simpler) summary card at [admin-class-list.tsx:78-83](src/modules/classes/components/admin-class-list.tsx#L78-L83) (`"Total classes"` + number).

**Suggested fix:** Extract a `<StatCard label value description icon />` shared component. The section summary already has the right shape; just move it to `src/components/shared/StatCard.tsx`.

---

### 2.11 `Table` Component Has a Built-in Empty State That Bypasses `EmptyState`

**File:** [src/components/shared/Table.tsx:44-70](src/components/shared/Table.tsx#L44-L70)

The shared `Table` renders its own "No records found" empty state with an inline SVG, when `data.length === 0`. This duplicates the `EmptyState` component's purpose and uses different styling (`slate-*` colors instead of the theme tokens `border-border`, `text-muted-foreground`).

**Suggested fix:** Either remove the built-in empty state from `Table` and require callers to render `<EmptyState>` themselves, or have `Table` import and render `<EmptyState>`. The latter is more convenient; the former is more flexible.

---

### 2.12 Role-Based Dispatch Pattern Is Repeated

**Files:**

- [src/modules/section/services/get-section-for-user.ts](src/modules/section/services/get-section-for-user.ts)
- [src/modules/classes/services/get-classes-for-user.service.ts](src/modules/classes/services/get-classes-for-user.service.ts)
- [src/app/(dashboard)/management/section/page.tsx:34-46](src/app/(dashboard)/management/section/page.tsx#L34-L46)
- [src/app/(dashboard)/management/classes/page.tsx:40-52](src/app/(dashboard)/management/classes/page.tsx#L40-L52)

Both pages and both services follow the same pattern:

```ts
switch (user.role) {
  case "ADMIN": return <AdminView ... />;
  // case "TEACHER": ...
  // case "STUDENT": ...
  default: redirect("/unauthorized");
}
```

This is a small duplication today (two instances), but as teacher/student/guardian views are added, it will grow to 8+ instances.

**Suggested fix:** Create a generic `RoleBasedView` helper or a small dispatch utility. Or, since the pattern is just a `switch`, leave it — but at least centralise the `redirect("/unauthorized")` default and the role-check logic into one place.

---

### 2.13 `PageHeading` + Back Link Pattern Is Repeated

**Files:**

- [src/app/(dashboard)/management/section/create/page.tsx:23-39](src/app/(dashboard)/management/section/create/page.tsx#L23-L39)
- [src/app/(dashboard)/management/section/[id]/page.tsx:46-54](src/app/(dashboard)/management/section/%5Bid%5D/page.tsx#L46-L54)
- [src/modules/classes/components/create-section.tsx:43-59](src/modules/classes/components/create-section.tsx#L43-L59)
- [src/modules/teachers/components/create-teacher-form.tsx:59-76](src/modules/teachers/components/create-teacher-form.tsx#L59-L76)

All four render a heading + description + back/cancel link at the top of a create/edit page, with slightly different markup each time.

**Suggested fix:** Extract `<PageHeader title description backHref backLabel />` into `src/components/shared/PageHeader.tsx`.

---

## 3. Performance Bottlenecks

### 3.1 Classes Page Uses `include: { sections: true }` — Fetches Every Section Row

**File:** [src/modules/classes/repositories/roleBased.repository.ts:19-33](src/modules/classes/repositories/roleBased.repository.ts#L19-L33)

```ts
prisma.class.findMany({
  where,
  skip: (page - 1) * limit,
  take: limit,
  orderBy: { sortOrder },
  include: { sections: true },   // <-- fetches every column of every section
})
```

`include: { sections: true }` fetches **all columns** of **all section rows** for every class on the page. For a class with 6 sections, that's 6 full `Section` rows per class, plus the class row. Across 10 classes per page, that's 60+ section rows fetched just to render the class list.

**Why it's a bottleneck:** Payload size and memory. The class list only needs each section's `id`, `name`, and `capacity` (see [admin-class-list.tsx:158-170](src/modules/classes/components/admin-class-list.tsx#L158-L170)).

**Suggested fix:**

```ts
include: {
  sections: {
    select: { id: true, name: true, capacity: true },
  },
},
```

Or better, use `select` at the top level and project only what's needed.

---

### 3.2 Admin Section List Fetches All Classes (limit: 100) for Filters

**File:** [src/modules/section/components/admin/admin-section-list.tsx:31-34](src/modules/section/components/admin/admin-section-list.tsx#L31-L34)

```ts
const classResult = await getAdminClasses({ page: 1, limit: 100 });
const classes = classResult.data.map((item) => ({ id: item.id, name: item.name }));
```

This fetches up to 100 classes (with `include: { sections: true }` — see [3.1](#31-classes-page-uses-include-sections-true--fetches-every-section-row)) purely to populate a filter dropdown. The dropdown only needs `{ id, name }`.

**Why it's a bottleneck:** 100 class rows + all their section rows, fetched on every section list page load, just for a `<select>`.

**Suggested fix:**

1. Add a lightweight `getClassOptions()` repository function that selects only `{ id, name }` with no sections.
2. Cache the result with `unstable_cache` (reference data changes rarely).
3. Or, if the class list is always small (< 50), at least use `select` to avoid fetching sections.

---

### 3.3 Create Section Page Fetches All Classes (limit: 100)

**File:** [src/app/(dashboard)/management/section/create/page.tsx:12-15](src/app/(dashboard)/management/section/create/page.tsx#L12-L15)

Same issue as [3.2](#32-admin-section-list-fetches-all-classes-limit-100-for-filters): fetches 100 classes with sections just to populate a dropdown.

**Suggested fix:** Same as [3.2](#32-admin-section-list-fetches-all-classes-limit-100-for-filters) — use a `getClassOptions()` function with `select: { id: true, name: true }` and cache it.

---

### 3.4 Teachers List Has No Pagination or Search

**File:** [src/modules/teachers/repositories/teacher.repository.ts:51-67](src/modules/teachers/repositories/teacher.repository.ts#L51-L67)

```ts
export async function getTeachers() {
  return prisma.teacher.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, employeeNo: true, firstName: true, ... },
  });
}
```

No `skip`/`take`. No `where`. Fetches every teacher every time the teachers page loads. For a school with 200+ teachers, this means 200+ rows serialized to the client on every page load, with no way to search or paginate.

**Why it's a bottleneck:** Linear growth with teacher count. No database-level filtering.

**Suggested fix:** Add pagination parameters (`page`, `limit`, `search`) following the same pattern as `getSections` in [src/modules/section/repositories/section.repository.ts:60-142](src/modules/section/repositories/section.repository.ts#L60-L142). Use `$transaction` to fetch data + count.

---

### 3.5 `getCurrentUser` Uses `include` Instead of `select`

**File:** [src/modules/auth/services/auth.service.ts:16-25](src/modules/auth/services/auth.service.ts#L16-L25)

```ts
const user = await prisma.user.findUnique({
  where: { clerkId: userId },
  include: { student: true, teacher: true, guardian: true },
});
```

`include` fetches **all columns** of the related `student`, `teacher`, and `guardian` rows. Most pages only need `user.id`, `user.role`, `user.username`, `user.isActive`. The `student`/`teacher`/`guardian` relations are only needed on specific pages (e.g., a student dashboard).

**Why it's a bottleneck:** `getCurrentUser` is called on **every protected page** (via `requireAdmin`, `requireRole`, or direct `getCurrentUser` calls). Every page load fetches 3 extra related rows with all columns.

**Suggested fix:**

1. Default `getCurrentUser` to `select: { id, username, role, isActive, clerkId }` — no relations.
2. Add a `getCurrentUserWithProfile()` variant for pages that need the related profile, using `select` to project only the needed fields.

---

### 3.6 No `<Suspense>` / `loading.tsx` Boundaries Anywhere

**Finding:** `find src -name "loading.tsx" -o -name "error.tsx" -o -name "not-found.tsx"` returns **zero results**. No page has a loading boundary, error boundary, or not-found boundary.

**Why it's a bottleneck:** Every page with async data (section list, class list, teachers list) blocks the entire page render until the slowest query resolves. Users see a blank screen during database round-trips. With Clerk auth + Prisma queries, first load can take 500ms–2s.

**Suggested fix:**

1. Add `src/app/(dashboard)/management/section/loading.tsx` with a skeleton/table spinner.
2. Add `src/app/(dashboard)/management/classes/loading.tsx`.
3. Add `src/app/(dashboard)/management/teachers/loading.tsx`.
4. Wrap data-heavy sections in `<Suspense fallback={<TableSkeleton />}>` inside pages that fetch multiple things in parallel.
5. Add a root `src/app/error.tsx` and `src/app/not-found.tsx`.

---

### 3.7 Section Summary Runs Two Count Queries in a Transaction

**File:** [src/modules/section/repositories/section.repository.ts:148-168](src/modules/section/repositories/section.repository.ts#L148-L168)

```ts
const [totalSections, totalEnrolledStudents] = await prisma.$transaction([
  prisma.section.count(),
  prisma.enrollment.count({ where: { academicYear: { is: { isActive: true } } } }),
]);
```

`$transaction` with an array of independent queries doesn't give you atomicity benefits — it just batches them. For two independent counts, `Promise.all` is simpler and equally fast:

```ts
const [totalSections, totalEnrolledStudents] = await Promise.all([
  prisma.section.count(),
  prisma.enrollment.count({ where: { ... } }),
]);
```

More importantly, this summary is fetched on **every section list page load** ([admin-section-list.tsx:66-69](src/modules/section/components/admin/admin-section-list.tsx#L66-L69)) even though the numbers rarely change. The summary should be cached.

**Suggested fix:** Wrap with `unstable_cache` with a 60-second revalidate, or use React `cache()` for the request duration.

---

### 3.8 Section List `_count.enrollments` Filtered Count Is Expensive

**File:** [src/modules/section/repositories/section.repository.ts:37-49](src/modules/section/repositories/section.repository.ts#L37-L49)

```ts
_count: {
  select: {
    enrollments: {
      where: { academicYear: { is: { isActive: true } } },
    },
  },
},
```

This is a filtered count on a relation — Prisma translates this to a correlated subquery. For each section row returned (up to 100 per page), Postgres runs a count with a join to `academic_year`. On a large dataset this adds noticeable latency.

**Suggested fix:**

1. If the "active year" filter is always the same, consider denormalising: maintain a `currentEnrollmentCount` field on `Section` updated via triggers or application logic.
2. Or, fetch the active academic year ID once, then use a simpler `_count: { select: { enrollments: true } }` with a `where` on the enrollment query — but this requires a separate query.
3. At minimum, ensure `Enrollment(academicYearId, sectionId)` is indexed (it is: [prisma/schema.prisma:259](prisma/schema.prisma#L259) `@@index([academicYearId, sectionId])`).

---

### 3.9 Prisma Imported Directly Into a Page (Server-only Leak)

**File:** [src/app/(dashboard)/management/classes/create/page.tsx:1](src/app/(dashboard)/management/classes/create/page.tsx#L1)

```ts
import { prisma } from "@/src/lib/prisma";
```

This page imports Prisma directly, bypassing the repository layer. Per `src/modules/CLAUDE.md` §2.A, only `repositories/` should import `prisma`. This also means the query is not reusable and not cacheable through a service boundary.

**Suggested fix:** Move the query into `src/modules/classes/repositories/class.repository.ts` as `getClassesForSelect()` and call it from the page via a service.

---

### 3.10 Sequential Queries Where Parallel Would Be Faster

**File:** [src/modules/classes/services/create-section.service.ts](src/modules/classes/services/create-section.service.ts) (and the duplicate in [src/modules/section/services/section.service.ts:101-143](src/modules/section/services/section.service.ts#L101-L143))

```ts
const existingClass = await findClassById(data.classId);   // query 1
// ...
const existingSection = await findSectionByClassAndName(data.classId, data.name);  // query 2
// ...
return createSection(data);  // query 3
```

Queries 1 and 2 are independent — they could run in parallel:

```ts
const [existingClass, existingSection] = await Promise.all([
  findClassById(data.classId),
  findSectionByClassAndName(data.classId, data.name),
]);
```

**Suggested fix:** Use `Promise.all` for independent pre-checks. Saves one round-trip latency per section creation.

---

### 3.11 No `revalidatePath` on Teacher Creation

**File:** [src/modules/teachers/actions/create-teacher-action.ts](src/modules/teachers/actions/create-teacher-action.ts)

The `createTeacherAction` does **not** call `revalidatePath` after creating a teacher. Compare with [section.actions.ts:142](src/modules/section/actions/section.actions.ts#L142) which does. This means after creating a teacher, the teachers list page will show stale data until a manual refresh.

**Suggested fix:** Add `revalidatePath("/management/teachers")` after `createTeacherAccount` succeeds.

---

### 3.12 Date Formatting Is Re-computed Per Row

**Files:**

- [src/modules/section/components/admin/section-table.tsx:45-49](src/modules/section/components/admin/section-table.tsx#L45-L49)
- [src/app/(dashboard)/management/section/[id]/page.tsx:82-86](src/app/(dashboard)/management/section/%5Bid%5D/page.tsx#L82-L86)

Both call `new Date(section.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })` inline. This is fine for small lists, but the same formatting logic will be repeated in every table that shows a date.

**Suggested fix:** Add `formatDate` to `src/lib/format.ts` (or use `date-fns` if already a dependency — check `package.json`). Call it once per row. Minor, but keeps formatting consistent.

---

## 4. Cross-Cutting Observations

### 4.1 Inconsistent `FormState` Shape

- `SectionActionState` uses `fieldErrors` ([section.actions.ts:27](src/modules/section/actions/section.actions.ts#L27)).
- `TeacherFormState` and `SectionFormState` (classes module) use `errors`.

This forces every form component to know which shape its action returns. Standardise on one (recommend `errors` since it matches `zod`'s `flatten().fieldErrors` key name).

### 4.2 Inconsistent Error Handling

- Section module: custom `SectionServiceError` class with typed codes, `isUniqueConstraintError` helper.
- Classes module: bare `throw new Error("CLASS_NOT_FOUND")` strings.
- Teachers module: no structured errors at all — just `try/catch` with a generic message.

Standardise on a single `AppError` base class with a `code` field, and a shared `handleActionError` utility.

### 4.3 No Barrel Exports (`index.ts`) Per Module

Per `src/modules/CLAUDE.md`, modules should expose a public API. Currently there are no `index.ts` files, so cross-module imports use deep paths (e.g., `../../classes/repositories/section.repository`). This is the root cause of [2.1](#21-the-section-module-is-implemented-twice).

### 4.4 `student-class-view.tsx` and `teacher-class-list.tsx` Are Empty

[src/modules/classes/components/student-class-view.tsx](src/modules/classes/components/student-class-view.tsx) and [src/modules/classes/components/teacher-class-list.tsx](src/modules/classes/components/teacher-class-list.tsx) are empty files. They're referenced in commented-out code in [classes/page.tsx](src/app/(dashboard)/management/classes/page.tsx). Either delete them or implement them.

---

## 5. Priority Action Plan

| Priority | Action | Impact | Effort |
|---|---|---|---|
| **P0** | Consolidate the duplicated Section module ([2.1](#21-the-section-module-is-implemented-twice)) | Removes ~250 LOC, eliminates cross-module deep import | Medium |
| **P0** | Fix `include: { sections: true }` → `select` in classes repository ([3.1](#31-classes-page-uses-include-sections-true--fetches-every-section-row)) | Cuts classes page payload significantly | Small |
| **P0** | Add `loading.tsx` for section, classes, teachers pages ([3.6](#36-no-suspense--loadingtsx-boundaries-anywhere)) | Better FCP, no blank screens | Small |
| **P1** | Add pagination + search to teachers list ([3.4](#34-teachers-list-has-no-pagination-or-search)) | Prevents unbounded query growth | Medium |
| **P1** | Change `getCurrentUser` to `select` instead of `include` ([3.5](#35-getcurrentuser-uses-include-instead-of-select)) | Speeds up every protected page | Small |
| **P1** | Create `getClassOptions()` + cache it; stop fetching 100 classes for dropdowns ([3.2](#32-admin-section-list-fetches-all-classes-limit-100-for-filters), [3.3](#33-create-section-page-fetches-all-classes-limit-100)) | Removes a heavy query from two pages | Small |
| **P1** | Add `revalidatePath` to teacher creation ([3.11](#311-no-revalidatepath-on-teacher-creation)) | Fixes stale data bug | Trivial |
| **P2** | Extract shared form helpers: `getFormString`, `getFieldErrors`, action factory ([2.2](#22-getformstring-is-defined-three-times), [2.3](#23-form-action-boilerplate-is-repeated)) | ~60 LOC saved, consistency | Small |
| **P2** | Extract shared form components: `TextInput`, `SelectInput`, `Card`, `PageHeader` ([2.4](#24-form-inputlabelling-tailwind-strings-are-duplicated), [2.5](#25-card-surface-style-is-duplicated-everywhere), [2.13](#213-pageheading--back-link-pattern-is-repeated)) | ~150 LOC saved, consistency | Medium |
| **P2** | Standardise `FormState` shape and error handling ([4.1](#41-inconsistent-formstate-shape), [4.2](#42-inconsistent-error-handling)) | Consistency, fewer bugs | Medium |
| **P3** | Add barrel `index.ts` per module; add ESLint rules to enforce boundaries ([4.3](#43-no-barrel-exportstsexportsts-per-module)) | Enforces architecture | Medium |
| **P3** | Use `Promise.all` for independent pre-checks in section service ([3.10](#310-sequential-queries-where-parallel-would-be-faster)) | Saves one round-trip | Trivial |
| **P3** | Cache section summary with `unstable_cache` ([3.7](#37-section-summary-runs-two-count-queries-in-a-transaction)) | Avoids repeated counts | Small |
| **P3** | Delete empty `student-class-view.tsx` / `teacher-class-list.tsx` or implement them ([4.4](#44-student-class-viewtsx-and-teacher-class-listtsx-are-empty)) | Cleanup | Trivial |

---

*Generated with [Claude Code](https://claude.com/claude-code)*