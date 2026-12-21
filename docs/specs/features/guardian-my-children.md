# Feature Specification: Guardian Portal — My Children & Child Details

## 1. Overview

### 1.1 Objective

Implement a read-only student information feature in the Guardian Portal.

An authenticated guardian should be able to view all students (children) associated with their guardian account and access each child's personal, guardian and enrollment information.

This feature includes read-only examination outcomes for a guardian's associated children. Examination data and business rules remain owned by the Examination module.

### 1.2 Scope

This feature includes:

- Guardian's children list.
- Individual child details page.
- Student personal information.
- Guardian relationship information.
- Current enrollment information.
- Enrollment history.
- Read-only examination outcomes for associated students, provided by the Examination module.
- Guardian-specific data access and authorization.

### 1.3 Out of Scope

The following are not included:

- Student login or student portal.
- Student creation or deletion.
- Editing student information by guardians.
- Editing guardian information by guardians.
- Guardian registration or account management.
- Enrollment creation, modification or transfer.
- Attendance information.
- Assignment management.
- Payment or fee management.
- Student lifecycle status management.

These features may be implemented in their respective modules.

---

## 2. Actors

### Guardian

An authenticated user with the `GUARDIAN` role.

A guardian can:

- View their associated children.
- View an individual child's information.
- View current enrollment information.
- View previous enrollment records.
- Navigate between their associated children.

A guardian cannot modify official student or enrollment records.

---

## 3. Routes and Navigation

Follow the existing Guardian Portal route conventions.

Suggested routes, subject to verification against the existing application:

| Route | Purpose |
|---|---|
| `/dashboard/gurdian/children` | List all associated children |
| `/dashboard/gurdian/children/[studentId]` | View an individual child's details |

Use the application's existing Guardian Portal layout and navigation.

Do not introduce a new dashboard layout or duplicate existing navigation components.

---

## 4. Functional Requirements

### 4.1 My Children Page

The Guardian Portal must provide a page displaying all students associated with the authenticated guardian.

#### Student card/list information

Each student entry should display:

- Student photo, if an existing photo reference is available.
- Student full name.
- Admission number.
- Current academic year, if enrolled.
- Current class and section, if enrolled.
- Action to view student details.

#### Behavior

1. Retrieve the authenticated guardian's record using the existing authentication and user relationship.
2. Retrieve students through the existing guardian-student relationship.
3. Display all associated students.
4. Allow the guardian to open an individual student's details page.
5. Support guardians associated with multiple students.
6. Handle guardians with no associated students gracefully.

#### Empty state

If the guardian has no associated students, display an appropriate empty state.

Do not display students belonging to other guardians.

### 4.2 Child Details Page

Provide a dedicated details page for an individual associated student.

The page should be organized into clear information sections.

#### A. Student Profile Header

Display:

- Student photo, if available.
- Student full name.
- Admission number.
- Current academic year.
- Current class and section, if enrolled.

If the student has no enrollment in the current academic year, do not display misleading current class or section information.

#### B. Personal Information

Display the following information when available:

| Field | Source |
|---|---|
| First name | Student |
| Last name | Student |
| Date of birth | Student |
| Gender | Student |
| Phone | Student |
| Present address | Student |
| Permanent address | Student |
| Admission number | Student |
| Admission date | Student |

Handle nullable fields appropriately. Do not display technical values such as `null` or `undefined`.

#### C. Guardian Information

Display guardian relationship information associated with the selected student.

Requirements:

- Show the authenticated guardian's own relationship information.
- Do not expose unnecessary private information belonging to other guardians.
- Only display additional guardian information when it is appropriate under existing school data-access rules and the existing schema supports it.

Do not assume relationship fields or guardian contact fields. Verify the existing Prisma models.

#### D. Current Enrollment

Display the student's enrollment for the active academic year, when one exists.

Information:

- Academic year.
- Class.
- Section.
- Enrollment date.

The class must be obtained through the enrollment's related section.

If the student has no enrollment in the active academic year, display an appropriate message indicating that no current enrollment is available.

Do not assume that payment completion automatically means the student is enrolled.

#### E. Enrollment History

Display the student's available enrollment records across academic years.

Information:

- Academic year.
- Class.
- Section.
- Enrollment date.

Requirements:

- Display records in descending academic-year order.
- Retrieve class information through the related section.
- Do not duplicate enrollment records.
- Do not modify enrollment data.

If no enrollment records exist, display an appropriate empty state.

#### F. Examination Results

Display the selected student's examination subject outcomes through the Examination module.

Requirements:

- Show only outcomes for the selected student and their relevant enrollment.
- Display the examination, academic year, subject, and the outcome: percentage, Absent, Exempt, or Not entered.
- Display saved outcomes immediately; there is no separate publication step.
- Distinguish an outcome that has not been entered from a score of zero.
- Do not display totals, averages, pass/fail, letter grades, annual results, or report-card exports in this feature.
- Keep the results read-only. Mark entry, examination setup, and lifecycle changes belong to the Examination module.
- Do not expose examination results for a student who is not associated with the authenticated guardian.

---

## 5. Business Rules

1. A guardian can view only students associated with their authenticated guardian account.
2. Student association must be verified through the existing `StudentGuardian` relationship.
3. A student may be associated with multiple guardians.
4. A guardian may be associated with multiple students.
5. Student information is read-only in the Guardian Portal.
6. Enrollment information must come from existing `Enrollment` records.
7. The current enrollment must be determined using the active academic year.
8. Enrollment history must include the student's existing enrollment records.
9. A student without an enrollment must still be accessible if associated with the guardian.
10. No student login account is required for this feature.
11. Examination outcomes must be retrieved through the Examination module's read path and filtered to the authorized student.
12. Guardian result access is read-only and limited to associated students.
13. Percentage, Absent, Exempt, and Not entered outcomes remain distinct in the Guardian view.
14. Examination results are shown as saved without a separate publish action.

---

## 6. Authorization and Data Security

This feature must enforce authorization on the server side.

### 6.1 Authentication

- Require an authenticated user.
- Require the `GUARDIAN` role.
- Use the existing authentication and authorization utilities.

### 6.2 Student Access

Never trust a client-provided `studentId` as proof of authorization.

Before returning student details:

1. Identify the authenticated user.
2. Retrieve the associated Guardian record.
3. Verify the requested student through the existing `StudentGuardian` relationship.
4. Return the student's information only after successful verification.

### 6.3 Unauthorized Access

If a guardian attempts to access a student who is not associated with their account:

- Do not return the student's information.
- Return an appropriate not-found or unauthorized response, following existing application conventions.

The same authorization requirement applies to all server actions, services and data-fetching entry points.

### 6.4 Data Exposure

- Do not expose other guardians' sensitive information unnecessarily.
- Do not expose internal database identifiers unless required by the existing application architecture.
- Do not allow client-side filtering to act as the security boundary.
- Retrieve only the information required by the page.

---

## 7. UI and UX Requirements

1. Follow the existing Guardian Portal design system.
2. Use existing shared components where appropriate.
3. Use existing semantic theme classes.
4. Support desktop and mobile layouts.
5. Provide loading, empty and error states.
6. Clearly distinguish current enrollment from enrollment history.
7. Keep student information read-only.
8. Support navigation between multiple children.
9. Provide the examination-results section defined in section 4.2.F. Do not add empty attendance or assignment sections.

### Future Extensibility

The child details page can be extended by other modules to add their own academic information sections.

Potential future sections:

- Attendance.
- Assignments.
- Announcements.

Attendance, assignments, and announcements remain outside this feature's current scope.

The Student module should not become the owner of attendance, examination or result data. Each respective module remains responsible for its own data and business logic.

---

## 8. Data and Schema Constraints

Use the existing Prisma models and relationships.

Relevant models include:

- `User`
- `Guardian`
- `Student`
- `StudentGuardian`
- `Enrollment`
- `AcademicYear`
- `Section`
- `Class`
- `Examination`
- `ExaminationClass`
- `ExaminationSubject`
- `StudentMark`

Use the examination data model and migration defined by [examination-module.md](./examination-module.md). This Guardian feature consumes authorized read data; it does not define or own examination persistence.

Important constraints:

- Do not create Guardian-specific examination models or duplicate examination data.
- Do not make schema changes in the Guardian module. Required examination schema changes belong to the Examination module and its approved migration.
- Do not create student user accounts.
- Do not duplicate guardian or student records.
- Do not duplicate enrollment information.
- Do not assume the fields of `StudentGuardian` without inspecting the schema.

### Student Photo

Inspect the existing admission document and file-storage implementation.

Determine whether the student photo can be retrieved safely from the existing admission document relationship.

Do not duplicate the uploaded photo or introduce a new storage mechanism unnecessarily.

If no suitable reusable photo reference exists, report the limitation rather than introducing an unapproved schema change.

---

## 9. Architecture and Implementation Guidelines

Follow `AGENTS.md` and `docs/specs/TECHNICAL_SPEC.md`.

Use the existing module conventions.

Expected responsibilities:

- **Repository:** Database queries only.
- **Service:** Data retrieval and business logic.
- **Action:** Authentication, authorization, input validation and service invocation.
- **Component:** Presentation and user interaction.

Prefer server-side data retrieval using the existing architecture.

Avoid:

- Duplicating database queries.
- Accessing Prisma directly from UI components.
- Creating unnecessary APIs or abstractions.
- Putting guardian-specific authorization only in client components.
- Importing another module's repository directly without respecting module boundaries.

Expose Guardian result retrieval through the Examination module's service boundary; do not import its repository directly. Use the existing Section module as an architectural reference where appropriate.

---

## 10. Acceptance Criteria

The feature is considered complete when the following conditions are satisfied.

### My Children

- [ ] An authenticated guardian can access the My Children page.
- [ ] All students associated with the guardian are displayed.
- [ ] Each student displays the available basic information.
- [ ] A guardian with multiple children can view all of them.
- [ ] A guardian without associated students sees an appropriate empty state.
- [ ] Students belonging to other guardians are never displayed.

### Child Details

- [ ] A guardian can open an associated student's details page.
- [ ] Personal information is displayed correctly.
- [ ] Guardian relationship information is displayed according to access rules.
- [ ] Current enrollment is displayed when an active-year enrollment exists.
- [ ] An appropriate message appears when no current enrollment exists.
- [ ] Enrollment history is displayed correctly.
- [x] Examination outcomes display the selected child's percentage, Absent, Exempt, or Not entered status.
- [x] Examination results are read-only and visible immediately after a mark is saved.
- [x] Examination results are not exposed for an unrelated student.
- [ ] Nullable fields are handled gracefully.
- [ ] Student information remains read-only.

### Authorization

- [ ] Non-authenticated users cannot access the pages.
- [ ] Non-guardian users cannot access the pages.
- [ ] A guardian cannot access an unrelated student's details by changing the URL.
- [ ] Server-side authorization protects all student data retrieval.

### Quality

- [ ] Existing admission and enrollment workflows remain unaffected.
- [ ] No Guardian-specific Prisma schema changes are introduced.
- [ ] Existing project coding conventions are followed.
- [ ] Relevant TypeScript and lint checks pass.
- [ ] Desktop and mobile layouts work correctly.

---

## 11. Implementation Boundary

This specification covers the Guardian Portal's read-only access to associated student information and examination outcomes.

Do not expand this task into:

- Admin Student Management.
- Teacher Student Management.
- Attendance Management.
- Examination setup, mark entry, and lifecycle management.
- Student portal results.
- Assignment Management.

Examination setup and mark management are defined by the Examination module and integrated here through its read-only Guardian service boundary. Student portal results remain deferred.