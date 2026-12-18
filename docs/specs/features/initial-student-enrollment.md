# Initial Student Enrollment

**Status:** Approved feature specification  
**Date:** 2026-12-18

## 1. Objective

Allow an administrator to enroll the official student record created from a paid admission application.

The enrollment is created from the administrator admission application details page after payment has completed. The administrator selects an academic year, class, and section in a modal. The only active academic year is preselected when exactly one exists; the requested class is preselected. All values remain server-validated before an `Enrollment` record is created.

No Prisma schema migration is required. The feature uses the existing `Enrollment`, `AcademicYear`, `Class`, `Section`, and `Student` models and relationships.

## 2. Scope

### 2.1 In Scope

- Enrolling an official student record for an admission application.
- Blocking enrollment if an application is marked `PAYMENT_COMPLETED` but its official Student record is missing.
- Selecting only active academic year choices in the enrollment modal.
- Selecting a class and a section that belongs to that class.
- Preselecting the only active academic year, when exactly one exists, and the application's requested class.
- Preventing duplicate enrollment for the same student and academic year.
- Preventing enrollment in a section that has reached capacity.
- Confirming success and showing actionable validation errors.

### 2.2 Out of Scope

- Promoting or re-enrolling an existing student.
- Changing the student's admission number or application record.
- Creating an official student or guardian record before payment completion.
- Editing an existing enrollment.
- Bulk enrollment.
- Creating academic years, classes, or sections from this modal.
- Admission fee changes or payment processing.
- Payment-provider changes.
- Waitlists or capacity override approvals.
- A schema or migration change.
- Feature-level scheduling, timetable, or class-subject assignment changes.

## 3. Actors

| Actor | Responsibility |
|---|---|
| Administrator | Opens the paid application, opens the enrollment modal, selects enrollment details, and confirms enrollment. |
| System | Authenticates and authorizes the administrator, verifies application/payment state and the existing Student record, validates data and capacity, and creates the enrollment. |

## 4. Preconditions

The following must be true:

1. The user is authenticated and has the `ADMIN` role.
2. The admission application exists.
3. The application's status is `PAYMENT_COMPLETED`.
4. The application has a verified paid payment record.
5. The application has a requested class.
6. There is at least one active academic year; when multiple years are active, the Administrator must choose one.
7. The selected class has at least one section.
8. The selected section belongs to the selected class.
9. The student is not already enrolled in the selected academic year.

## 5. Existing Data and Implementation Context

The feature will use existing models:

- `AdmissionApplication`
- `AdmissionPayment`
- `Student`
- `AcademicYear`
- `Class`
- `Section`
- `Enrollment`

Relevant relationships:

- `AdmissionApplication.student` links a paid application to an official `Student`.
- `Enrollment.studentId` and `Enrollment.academicYearId` are protected by `@@unique([studentId, academicYearId])`.
- `Enrollment.sectionId` links the enrollment to a section.
- `Section.classId` identifies the class that owns the section.
- `Section.capacity` is optional:
  - a positive value is a fixed maximum;
  - `null` means unlimited.
- `AcademicYear.isActive` identifies active academic years.

No migration is assumed.

## 6. Workflow

### 6.1 Open the Details Page

1. The administrator opens `/management/admission/[id]`.
2. The page loads the application and verifies Administrator authorization.
3. The page displays the application's requested class and current payment status.
4. If the application status is `PAYMENT_COMPLETED`, the details page shows an `Enroll Student` action.

### 6.2 Open the Enrollment Modal

1. The administrator selects `Enroll Student`.
2. The system loads active academic years and classes; it loads section availability for the selected academic year and class.
3. The modal defaults:
   - academic year: the only active academic year, if exactly one exists; otherwise no year is preselected;
   - class: the application's `requestedClassId`;
   - section: no section by default, unless one valid section is preselected by a future feature-level decision.
4. Sections are filtered to the selected class.
5. When the class changes, the section list refreshes and the previous section selection is cleared unless it belongs to the new class.
6. Sections display their available or full state.

### 6.3 Confirm Enrollment

1. The administrator selects the academic year, class, and section.
2. The administrator confirms the modal action.
3. The system re-authenticates and re-authorizes the Administrator.
4. The system verifies the application is `PAYMENT_COMPLETED` and has a PAID payment.
5. The system verifies that the official Student record exists. If it does not, enrollment is blocked and the administrator is told that the record requires separate recovery.
6. The system validates the academic year, class, section, capacity, and duplicate-enrollment conditions.
7. The system creates the `Enrollment` within a database transaction.
8. The modal closes after success.
9. The details page refreshes and shows that the student is enrolled.

### 6.4 Missing Official Student Record

If payment is completed but the official Student record is missing:

1. Enrollment shall not invoke admission finalization or payment verification.
2. No Student, Guardian, User, StudentGuardian, payment, or application record shall be created or modified by the enrollment flow.
3. No enrollment shall be created.
4. The administrator shall see a clear message that the official Student record is missing and must be recovered through a separate process.

This preserves existing admission and payment behavior. A paid application with missing official records is an inconsistent state that this feature reports but does not repair.

## 7. Functional Requirements

| ID | Requirement |
|---|---|
| ISE-FR-01 | The system shall show `Enroll Student` only for an application in `PAYMENT_COMPLETED` status and for an authenticated Administrator. |
| ISE-FR-02 | The system shall open an enrollment modal from the admin admission details page. |
| ISE-FR-03 | The modal shall default the academic year only when exactly one active academic year exists. |
| ISE-FR-04 | The modal shall default the class to the admission application's requested class. |
| ISE-FR-05 | The academic year options shall include active academic years only. |
| ISE-FR-06 | The class options shall include valid classes. |
| ISE-FR-07 | The section options shall contain only sections belonging to the selected class. |
| ISE-FR-08 | Changing the class shall clear or invalidate an incompatible section selection. |
| ISE-FR-09 | The system shall calculate section occupancy from `Enrollment` records for the selected academic year. |
| ISE-FR-10 | The system shall prevent enrollment in a section when its current occupancy has reached its fixed capacity. |
| ISE-FR-11 | A section with `capacity = null` shall be treated as unlimited. |
| ISE-FR-12 | The system shall prevent duplicate enrollment for the same student and academic year. |
| ISE-FR-13 | The system shall create `Enrollment` with the selected student, academic year, and section. |
| ISE-FR-14 | The system shall revalidate all submitted IDs and relationships on the server. |
| ISE-FR-15 | The system shall block enrollment if the official Student record is missing and shall not modify admission or payment records. |
| ISE-FR-16 | The system shall block enrollment if the official Student record is missing and shall not modify admission or payment records. |
| ISE-FR-17 | The system shall revalidate the details page after successful enrollment. |
| ISE-FR-18 | The system shall not require a Prisma schema migration. |
| ISE-FR-19 | If exactly one academic year is active, the system shall preselect it. If multiple academic years are active, it shall list them and require the Administrator to choose one. |

## 8. Business Rules

| ID | Rule |
|---|---|
| ISE-BR-01 | Initial enrollment is allowed only after the admission application is `PAYMENT_COMPLETED` and the payment is PAID. |
| ISE-BR-02 | The only active academic year shall be preselected; if multiple years are active, the Administrator must select one. |
| ISE-BR-03 | The modal shall list active academic years only. |
| ISE-BR-04 | The application's requested class shall be preselected but may be changed by the administrator. |
| ISE-BR-05 | Sections shall belong to the selected class. |
| ISE-BR-06 | Fixed section capacity shall include all enrollment records for the selected academic year and section. |
| ISE-BR-07 | A full section shall be shown but blocked on submission; capacity override is not allowed. |
| ISE-BR-08 | `null` capacity means unlimited. |
| ISE-BR-09 | A student may have only one enrollment for each academic year. |
| ISE-BR-10 | If an enrollment already exists for the student and selected academic year, the system shall block the action and show an already-enrolled message. |
| ISE-BR-11 | The existing enrollment is not changed or replaced by this feature. |
| ISE-BR-12 | The enrollment flow shall not create or recover official admission records. |
| ISE-BR-13 | If the official Student record is missing, enrollment shall be blocked without modifying admission or payment state. |
| ISE-BR-14 | The admission requested class does not become enrollment placement until the Administrator confirms the enrollment. |
| ISE-BR-15 | If exactly one academic year is active, it shall be preselected. If multiple are active, all active years shall be available and the Administrator must choose one. |

## 9. UI Behavior

### 9.1 Admission Details Page

- Add an enrollment action in the payment/completion area.
- The action appears only for `PAYMENT_COMPLETED` applications.
- The action should be disabled or hidden if the application is already enrolled.
- The UI should show the existing academic year, class, and section after successful enrollment.
- If the official Student record is missing, enrollment is unavailable and the page explains that separate admission-record recovery is required.

### 9.2 Enrollment Modal

Use the existing modal, form, theme, and feedback conventions.

Required fields:

1. Academic Year
2. Class
3. Section

Behavior:

- Academic-year options are active academic years only.
- The only active year is selected by default; if multiple active years exist, none is preselected and the Administrator must choose one.
- If no active year exists, enrollment is unavailable and a configuration error is shown.
- The requested class is selected by default.
- Sections show as `Name — X of Y seats available` for fixed-capacity sections.
- Sections with no fixed capacity show `Unlimited` or existing unlimited-capacity wording.
- Full sections remain visible; selecting one may be attempted, but submission is blocked with a capacity error.
- The confirm button is disabled until valid academic year, class, and section values are present.
- The submit action shows a pending state and prevents duplicate submission.
- Cancel and backdrop/Escape behavior follows the existing modal conventions.

### 9.3 Feedback

Success:

- `Student enrolled successfully.`

Validation:

- `Please select an academic year.`
- `Please select a class.`
- `Please select a section.`
- `This section is full. Please select another section.`
- `This student is already enrolled in the selected academic year.`
- `This application has not completed admission payment.`
- `The official Student record is missing. Enrollment is unavailable until the admission record is recovered.`

## 10. Validation

The server shall validate:

- application ID is a valid UUID;
- user is an active Administrator;
- application exists and is `PAYMENT_COMPLETED`;
- a paid admission payment exists;
- academic year ID exists and is active;
- class ID exists;
- section ID exists;
- section belongs to the selected class;
- section capacity is not exceeded for the selected academic year;
- no enrollment exists for `[studentId, academicYearId]`;
- the official Student record exists and is linked to the application;
- the application has an associated paid payment record;
- submitted values are not stale or changed between form load and submission.

Database constraints remain the final protection against concurrent duplicate enrollment.

## 11. Security

- Enforce Administrator authorization in the page and mutation/service entry point.
- Derive the Student and application from the server-side application ID.
- Do not accept a client-provided Student ID unless it is independently resolved and verified against the application.
- Do not trust the requested class or selected IDs until the server validates them.
- Use server-side capacity counting.
- Do not expose unrelated application or student records.
- Use existing Prisma and server-only patterns.
- Keep database access in repositories.
- Keep business rules in services.
- Keep mutation entry points in Server Actions.

## 12. Concurrency and Integrity

The system shall use a transaction for enrollment creation. It shall not run admission finalization or modify admission/payment records.

The implementation shall account for concurrent submissions and changes:

- two Administrators may open the modal at the same time;
- another enrollment may fill the final capacity slot before submission;
- another enrollment may be created for the student and academic year;

The server shall re-check capacity and duplicate enrollment inside the transaction.

Database protection shall include:

- existing `Enrollment @@unique([studentId, academicYearId])`;
- Section relationship validation;
- no fixed database capacity constraint, therefore application/service and transaction checks are required.

## 13. Acceptance Criteria

1. Given a paid completed admission application, when an Administrator opens the details page, the `Enroll Student` action is available.
2. Given no active academic year, when the Administrator opens the modal, the system does not allow enrollment and shows a configuration error.
3. Given exactly one active academic year and a requested class, the modal displays those values by default; when multiple years are active, it requires an explicit year selection.
4. Given a class change, only sections belonging to the new class are displayed.
5. Given a section with fixed capacity, the system shows its occupancy and remains unable to submit at capacity.
6. Given a section with `capacity = null`, the system allows enrollment.
7. Given a valid selection, enrollment creates an `Enrollment` connected to the correct Student, AcademicYear, and Section.
8. Given a student already enrolled in the chosen academic year, the system blocks the operation and does not create or replace an enrollment.
9. Given a full section, the system blocks enrollment even if the UI or client request is stale.
10. Given concurrent submissions for the final section seat, only one valid enrollment succeeds.
11. Given a completed application without an official Student record, the system blocks enrollment, does not create or modify admission/payment records, and shows a clear recovery-required message.
12. Given an application with an official Student record, the system does not run admission finalization as part of enrollment.
13. Given successful enrollment, the modal closes and the details page refreshes with enrollment information.
14. Given an inactive year ID, invalid class ID, mismatched section ID, or non-Administrator, the server rejects the request.
15. No Prisma migration or schema change is required.

## 14. Error Cases

| Condition | Expected result |
|---|---|
| Application is not found | Not found or clear application error |
| Application is not paid | Enrollment is blocked |
| Application payment is not PAID | Enrollment is blocked |
| Active academic year is missing | Modal shows configuration error |
| Invalid academic year | Request rejected |
| Invalid class | Request rejected |
| Section does not belong to class | Request rejected |
| Section is full | No enrollment and clear capacity error |
| Duplicate enrollment | No enrollment and already-enrolled error |
| Missing official Student record | No enrollment; show that separate admission-record recovery is required |
| Concurrent duplicate | Database/application uniqueness result handled clearly |

## 15. Unresolved Feature-Level Decisions

The following items were not established by this specification and require later decisions:

- whether a section should be preselected when the class has exactly one section;
- exact enrollment display fields and status label;
- whether enrollment is permanent or can later be changed through a separate management feature;
- audit/history fields for who enrolled the student;
- notification behavior after enrollment;
- exact administration copy for the missing-record state.

## 16. Implementation Guidance

Implementation should follow existing patterns:

- add a Zod enrollment schema;
- add repository functions for active academic years, class sections, occupancy, duplicate checks, and enrollment creation;
- add a service for authorization-independent business validation;
- add a Server Action for the modal mutation;
- keep section and capacity checks inside the transaction;
- use existing modal, theme, error, and toast/form conventions.

This is a specification; it does not require or approve a Prisma migration.
