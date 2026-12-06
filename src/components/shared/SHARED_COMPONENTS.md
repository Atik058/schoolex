# Shared Components Overview

This document describes the shared UI components and utilities located under `src/components/shared/`. These components provide reusable controls and data presentation mechanisms (such as tables, search inputs, pagination controls, and empty states) used across various modules in the Schoolex application.

---

## 1. Generic Table Components

### `Table.tsx`
A generic, type-safe React table component designed to render tabular data.

- **Props:**
  - `columns`: Array of `TableColumn<T>` definitions.
  - `data`: Array of generic data items of type `T[]`.
  - `renderRow`: A render prop callback `(item: T) => ReactNode` that specifies how each table row (`<tr>`) should be rendered.
- **How it works:**
  - Renders a styled, responsive HTML table inside a scrollable container.
  - Iterates over `columns` to build the `<thead>` with styled column headers.
  - Delegates row rendering in `<tbody>` to the `renderRow` prop for full custom control over row cells and action buttons.
  - Displays a built-in fallback empty state if `data` is empty (`data.length === 0`).

### `TableColumn.ts`
TypeScript type definition for configuring table columns.

- **Fields:**
  - `header`: String displayed as the column header title.
  - `accessor`: Property key of `T` or string identifier used as the unique React list `key`.
  - `className?: string`: Optional custom CSS classes applied to the column header (`<th>`).

---

## 2. Data Table Controls (`src/components/shared/data-table/`)

These components work alongside table views to handle user interactions like searching, page size selection, page navigation, and sorting.

### `search-input.tsx` (`SearchInput`)
A debounced search input field component used for filtering lists.

- **Props:** `value`, `onSearch(val)`, `placeholder?`, `disabled?`
- **How it works:**
  - Maintains internal local state (`search`) for immediate user feedback while typing.
  - Uses an `useEffect` with a 350ms debounce timeout so `onSearch` is triggered only after the user stops typing, preventing excessive server requests or state re-renders.
  - Syncs internal state when external `value` prop changes (e.g., via URL navigation).

### `pagination.tsx` (`Pagination`)
A pagination control bar featuring previous/next navigation buttons.

- **Props:** `pagination` (`{ page, totalPages, total }`), `onPageChange(page)`, `isPending?`
- **How it works:**
  - Displays current page context (e.g., `Page 1 of 5 · 50 records`).
  - Automatically hides itself (`returns null`) if `totalPages <= 1`.
  - Disables the "Previous" button on page 1 and the "Next" button on the final page, or when `isPending` is `true`.

### `page-size-select.tsx` (`PageSizeSelect`)
A dropdown select control allowing users to choose the number of records displayed per page.

- **Props:** `value`, `onChange(val)`, `disabled?`
- **How it works:**
  - Renders a `<select>` dropdown with preset page size options (10, 20, 50 per page).
  - Triggers `onChange` with the selected string value.

### `sort-select.tsx` (`SortSelect`)
A generic dropdown select component for changing sort order or sort fields.

- **Props:** `value`, `onChange(val)`, `options` (`{ label, value }[]`), `disabled?`
- **How it works:**
  - Maps an array of key-value option pairs into `<option>` tags inside a styled `<select>` element.

---

## 3. Feedback Components (`src/components/shared/feedback/`)

### `empty-state.tsx` (`EmptyState`)
A standalone fallback component for displaying user feedback when lists or sections contain no data.

- **Props:** `title?` (defaults to `"No records found"`), `description?` (defaults to `"There are no records to display."`)
- **How it works:**
  - Renders a styled card container displaying a prominent title and secondary muted description text.
