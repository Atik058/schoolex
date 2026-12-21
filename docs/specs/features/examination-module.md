# Examination Module — Feature Specification

**Document:** `docs/specs/features/examination-module.md`  
**Project:** Schoolex  
**Status:** Admin, Teacher, and Guardian workflows implemented; verification complete with unrelated lint/build blockers; Student portal deferred  
**Module:** Examinations, Marks, and Results

## 1. Purpose

This document defines the first-release examination-management flow for Schoolex. It records the agreed product decisions, the selected Prisma migration direction, and the remaining implementation prerequisites.

Refer to [SRS.md](../SRS.md) for product-wide requirements and [TECHNICAL_SPEC.md](../TECHNICAL_SPEC.md) for architecture and implementation conventions. The approved schema changes and migration are implemented. The migration preflight confirmed the target database had no examination data that would be affected, and the migration was applied.

## 2. Scope

### Included

- Administrator setup of examinations for an academic year and participating classes.
- Subject-level setup for each participating class.
- Teacher mark entry for students in assigned class sections.
- Percentage marks from 0 through 100.
- Explicit absent and exempt outcomes, distinct from a missing mark.
- Immediate read-only result visibility to guardians as marks are saved.
- Administrator completion, locking, and reopening of an examination.
- Role- and relationship-restricted examination and result access.

### Excluded from this release

- Multiple weighted components within a subject.
- Totals, averages, annual-result calculation, or pass/fail calculation.
- Letter-grade conversion.
- Separate result approval or publication workflow.
- Report-card layouts, exports, or notifications.
- Promotion decisions derived from examination results.
- Student portal result viewing and student-account provisioning. These are deferred until student account provisioning is available and separately scoped.
- Teacher/staff attendance or other unrelated academic operations.

## 3. Confirmed Feature Decisions

The following decisions were provided for this feature:

1. An examination contains one mark record per student and subject; no weighted components.
2. Teachers enter a percentage directly rather than entering obtained marks and a denominator.
3. A student outcome can be explicitly marked absent or exempt; neither is represented as a zero or an unmarked result.
4. The first release displays subject percentages only. It does not calculate totals, averages, or pass/fail.
5. Guardian views update as marks are saved; there is no separate publication step. Student result viewing is deferred.
6. Teachers can edit marks while entry is open. An Administrator completes and locks the examination and can reopen it for corrections.
7. New examinations start in Draft. An Administrator explicitly opens mark entry; completion locks it, and reopening returns it to Open.
8. Use a percentage-first schema: replace raw-mark fields with a percentage, record percentage/absent/exempt outcomes distinctly, and retain the existing optional-subject flag without using it in this release.

These are feature-level decisions and do not resolve the SRS's separate open topics, such as school-wide examination types, report-card formats, or promotion thresholds.

## 4. Roles and Permissions

| Role | Permitted operations |
|---|---|
| Administrator | Create and configure examinations; view all authorized examination data; complete/lock and reopen examinations. |
| Teacher | View examinations and enter or edit marks only for subjects and sections assigned to that teacher, while mark entry is open. |
| Guardian | View examination marks only for associated students. |

Authorization must be enforced on the server for every read and mutation. Hiding controls in the interface is not authorization.

Administrator mark entry is not included in the normal mark-entry workflow. Any administrative correction is made by reopening the examination and using an authorized assigned teacher workflow unless an explicit administrator-edit policy is approved.

Student result access and student-account provisioning are deferred. Do not change authentication or account-provisioning workflows as part of this module.

## 5. Examination Rules

### 5.1 Setup

- An examination belongs to one academic year and may include one or more classes.
- The Administrator provides a name and may provide a start and end date.
- When both dates are provided, the end date must not be before the start date.
- An examination name must be unique within its academic year.
- For each participating class, the Administrator selects subjects offered to that class in the same academic year.
- Each examination/class/subject combination is configured once.
- This release has one percentage value per student and configured subject. It does not expose a maximum-mark or weighting entry form.
- An examination may be set up for a historical academic year; marks and rosters must use that exact year rather than assuming the currently active year.
- Administrators may reconfigure an examination only while it is in Draft. Opening freezes its academic year, dates, classes, and subjects; reopening a Completed examination only restores mark editing.

### 5.2 Eligible students and teacher assignments

- Mark entry is organized by examination, class, subject, and section.
- The roster for a selected section contains only students with an enrollment in that section for the examination's academic year.
- A teacher may enter marks only when a teacher assignment matches the teacher, section, subject, and academic year.
- The server must verify that the section belongs to the selected class and that the subject is configured for the examination/class.
- Students without an eligible enrollment must not appear or receive marks for that section.

### 5.3 Mark values and outcomes

Each student/subject outcome is one of:

- **Percentage:** a numeric value from 0 through 100 inclusive.
- **Absent:** the student was absent for the subject examination.
- **Exempt:** the student is exempt from the subject examination.
- **Not entered:** no outcome has been submitted yet; this is incomplete, not zero.

Percentage values must be validated on the server and stored to two decimal places.

Absent, exempt, and not-entered states must remain distinguishable in teacher, Administrator, and Guardian views. “Not entered” is represented by the absence of a student-mark record. This release does not define how absent or exempt outcomes affect future totals, averages, or pass/fail calculations because those calculations are out of scope.

### 5.4 Saving and editing marks

- Teachers can save and edit outcomes only while the examination is open for mark entry.
- A student can have at most one outcome per examination subject.
- Saving a corrected outcome updates the existing student/subject outcome; it must not create a duplicate.
- Validation failures and authorization failures must be surfaced clearly.
- The system must prevent mark changes after an Administrator completes the examination.
- Reopening an examination restores mark editing for authorized assigned teachers.
- Mark changes become visible to authorized Guardian views when saved.

### 5.5 Completion and visibility

- Completion is an administrative action that locks mark entry; it is not an approval or publication step.
- Guardian views are available immediately as outcomes are saved, including while some subjects are still incomplete.
- A missing outcome must be displayed as not entered, not as zero.
- Reopening is restricted to Administrators and must restore editability without deleting existing marks.
- A newly created examination is in Draft and does not accept mark entry until an Administrator opens it.
- Only an Open examination accepts teacher mark entry. A Completed examination is read-only until reopened.
- Reopening does not allow changes to the examination's academic year, dates, classes, or subjects.

## 6. User Workflows

### A1. Administrator examination setup

1. Open the examination list and create an examination.
2. Select the academic year, enter the examination name, and optionally provide its date range.
3. Select participating classes.
4. For each class, select its subjects offered in that academic year.
5. Review and save the configuration.
6. Save the examination in Draft.
7. Open the examination when setup is ready for assigned-teacher mark entry.

### A2. Teacher mark entry

1. Open the teacher's assigned examination/section/subject.
2. Review the section roster for the examination's academic year.
3. Enter a percentage or select Absent/Exempt for each student.
4. Save the entries. Existing entries are updated rather than duplicated.
5. Review incomplete entries and make corrections while the examination remains open.

### A3. Administrator completion and correction

1. Review the examination's mark-entry status.
2. Complete the examination to lock further changes by teachers.
3. If a correction is required, reopen the examination.
4. An assigned teacher corrects the outcome; the saved correction is immediately reflected in Guardian views.
5. Complete the examination again to restore the lock.

### G1. Guardian result viewing

- Guardians see outcomes only for students associated with their account.
- Results are grouped by academic year, examination, class/subject as appropriate to the existing portal navigation.
- Each subject displays its percentage, Absent, Exempt, or Not entered state.
- No annual aggregate, grade, or pass/fail result is displayed.
- Student-facing results are deferred; do not add them to the Student dashboard in this release.

## 7. Data and Schema Fit

The current [Prisma schema](../../prisma/schema.prisma) already contains:

- `Examination` linked to an academic year, with a name and optional date range.
- `ExaminationClass` linking an examination to participating classes.
- `ExaminationSubject` linking a class/examination to a subject, retaining `isOptional` without using it in this release.
- `StudentMark` linked to an enrollment and examination subject, with a nullable percentage, explicit outcome, timestamps, and a unique enrollment/subject constraint.
- `TeacherAssignment` linked to a teacher, section, and class subject.
- `AnnualResult`, which represents an annual enrollment result rather than the subject-only examination view in this release.

The implemented schema uses an examination lifecycle status and stores marks as percentage/Absent/Exempt outcomes. The former raw-mark, maximum-mark, and pass-mark fields are no longer part of this workflow.

### 7.1 Agreed migration direction

Create a new migration; do not edit the historical initial migration. The planned schema changes are:

- Add an examination lifecycle enum with `DRAFT`, `OPEN`, and `COMPLETED`; new examinations default to `DRAFT`. Reopening transitions `COMPLETED` back to `OPEN`.
- Rename `StudentMark.obtainedMarks` to `percentage` and use a nullable `Decimal(5,2)` value.
- Add a mark outcome enum with `PERCENTAGE`, `ABSENT`, and `EXEMPT`. A percentage outcome requires a percentage from 0 through 100 inclusive; absent and exempt outcomes require a null percentage.
- Enforce the outcome/percentage relationship and percentage range with a PostgreSQL check constraint as well as application validation.
- Drop `ExaminationSubject.maxMarks` and `passMarks`, which are not used in the approved percentage-only workflow. Retain `isOptional` unchanged but do not expose or use optional-subject behavior in this release.
- Preserve the unique student-enrollment/examination-subject constraint. “Not entered” remains the absence of a `StudentMark` row.
- Do not change or populate `AnnualResult`.

The examination models were created in the original migration. The new migration is additive in migration history, even though it renames or drops columns in the current schema. The product owner reported that no existing examination or mark data needs preservation. Preflight confirmed the target database had no `Examination`, `ExaminationSubject`, or `StudentMark` rows; the migration was applied through the project's normal workflow without resetting the database.

### 7.2 Related portal scope

The Guardian feature specification includes read-only result presentation in the existing child experience. Examination queries and business rules remain owned by this module and are exposed through its Guardian service.

Student result presentation is deferred. The current Student dashboard is a placeholder and student-account provisioning is incomplete; do not change authentication or provisioning as part of this feature.

## 8. Acceptance Criteria

1. An Administrator can create an examination for an academic year and associate one or more classes.
2. The system prevents a duplicate examination name within the same academic year.
3. The subject choices for a class come from that class's offerings for the examination's academic year.
4. A teacher sees only the sections and subjects assigned to them for the relevant academic year.
5. The mark-entry roster contains only students enrolled in the selected section and academic year.
6. A percentage below 0, above 100, or with unsupported precision is rejected server-side.
7. Absent and Exempt are stored and displayed as distinct outcomes; neither is converted to zero.
8. A student/subject outcome cannot be duplicated by repeated submissions, and an edit updates the existing outcome.
9. A teacher cannot enter or change outcomes for an unassigned subject/section or after completion.
10. Completing an examination prevents teacher edits; reopening restores authorized editing without removing existing outcomes.
11. A saved outcome is visible without a separate publish action to the correct associated Guardian accounts.
12. A Guardian cannot view outcomes for an unassociated student.
13. Incomplete outcomes are visibly distinct from zero and from Absent/Exempt.
14. A Draft examination rejects mark entry; an Open examination accepts authorized teacher entry; a Completed examination rejects edits until an Administrator reopens it.
15. Examination setup can be reconfigured only in Draft; a configuration with saved marks cannot be replaced.
16. No totals, averages, letter grades, pass/fail status, Student portal access, or `AnnualResult` mutation is introduced in this release.

## 9. Implementation Guidance

Implement in reviewable phases:

1. **Scope and migration preflight:** align this document with the Guardian feature specification; verify the target database has no `Examination`, `ExaminationSubject`, or `StudentMark` rows affected by the migration.
2. **Schema and persistence:** update Prisma models, add the new migration and database constraints, regenerate the Prisma client, and implement server-side validation and repository/service operations.
3. **Administrator setup (implemented):** exam list/create/edit, academic-year/class/subject configuration, Draft/Open/Completed transitions, and completion/reopen controls. The sidebar now points to the existing `/management/exam` route.
4. **Teacher mark entry (implemented):** assignment-scoped section rosters, percentage/Absent/Exempt entry, edits while Open, and server-side lock enforcement.
5. **Guardian results (implemented):** authorized read-only subject outcomes are grouped by academic year and examination in the child details view. Draft examinations are excluded; open and completed outcomes, including Not entered, are displayed. Student portal access and account provisioning remain deferred.
6. **Verification (completed):** Prisma validation and migration status pass; TypeScript, examination-related lint, five schema tests, and whitespace checks pass. Repository-wide lint and production build still fail on pre-existing issues outside this module. Authorization, academic-year/enrollment scoping, duplicate prevention, percentage/outcome constraints, and lifecycle transitions were verified against the service, repository, schema, and migration. No database integration-test harness currently exists for these workflows.

Follow the existing module conventions in [TECHNICAL_SPEC.md](../TECHNICAL_SPEC.md): database access remains server-only; mutation inputs are validated; server authorization is mandatory; expected domain errors are surfaced; and data integrity is enforced by the application and database where appropriate.