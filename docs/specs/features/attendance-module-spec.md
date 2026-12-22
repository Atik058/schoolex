# Attendance Module — Feature Specification

**Document:** `docs/specs/features/attendance-management.md`  
**Project:** Schoolex  
**Status:** Finalized scope  
**Module:** Student Attendance

---

## 1. Purpose

This document defines the student Attendance module for Schoolex, including attendance marking by teachers and attendance viewing, monitoring, and reporting for administrators and guardians.

The Attendance module is responsible for recording and presenting daily student attendance. It does not manage teacher/staff attendance.

Refer to the following project documents for global requirements, architecture, coding conventions, and technical constraints:

- `AGENTS.md`
- `docs/specs/SRS.md`
- `docs/specs/TECHNICAL_SPEC.md`

Do not duplicate their general requirements in this feature specification.

## 2. Scope

### Included

- Daily student attendance for a class and section.
- Teacher attendance marking and submission.
- Admin attendance dashboard, records, and submission monitoring.
- Student attendance reports.
- Guardian attendance overview and history.
- Role-based access to attendance information.

### Excluded

- Teacher or staff attendance.
- Student login or Student Portal attendance pages.
- Subject-wise attendance.
- Attendance editing after submission.
- Attendance approval workflows.
- Automatic attendance marking.
- SMS, email, or push notifications.
- Biometric, RFID, or device-based attendance.
- Leave application and leave approval workflows.

---

## 3. Attendance Rules

### 3.1 Attendance Statuses

Only two attendance statuses are used:

- `PRESENT`
- `ABSENT`

The teacher marking interface must use a simple tick/checkbox interaction:

- Checked: Present.
- Unchecked: Absent.

The interface should make the meaning of the checkbox clear. For example, use a column labelled **Present** and a checked checkbox to indicate presence. An unchecked checkbox means absent.

Do not add Late, Excused, or other statuses.

### 3.2 Attendance Frequency

- Attendance is recorded once per student per school day.
- Attendance is not recorded separately for each subject or class period.
- A student must not receive multiple attendance records for the same school date.
- Attendance applies to students enrolled in the selected class section for the relevant academic year.

### 3.3 Section-Level Submission

Attendance is submitted as one section-level operation for a selected date.

- A teacher selects an assigned class/section and date.
- The system loads the students enrolled in that section for the applicable academic year.
- The teacher marks each student as present or absent.
- The teacher reviews and submits the section's attendance.
- Submission creates the attendance records for the students in that roster as one logical operation.
- The system must prevent partial submission if a failure occurs while saving the section's attendance.

### 3.4 Who Can Mark Attendance

- Only the teacher assigned to the selected class and section may submit its attendance.
- Teachers may mark attendance only for their own assigned sections.
- Administrators can monitor and view attendance but cannot mark or edit attendance through the normal attendance workflow.
- Guardians have read-only access to attendance for their associated children.
- Students have no attendance portal access in the current MVP because student accounts are not implemented.

### 3.5 Submission and Editing

- A section may have only one successful attendance submission for a given school date.
- Duplicate submissions for the same section and date must be prevented.
- Once submitted, attendance is read-only.
- Teachers cannot edit or resubmit submitted attendance.
- The system must retain the submitting teacher and submission timestamp.
- Do not implement an admin correction or override workflow in this MVP.

### 3.6 Enrollment and Academic-Year Rules

- Only students enrolled in the selected section for the relevant academic year appear in the teacher's marking roster.
- Students who are not enrolled in that section must not be included.
- Attendance history must remain accessible after an academic year ends.
- The active academic year should be the default context where applicable.
- Historical attendance queries must use the academic year and enrollment context associated with the attendance date/record, rather than assuming the currently active year.

### 3.7 School Days

- Attendance is expected on school working days.
- The system should not automatically create attendance records for weekends, holidays, or other non-school days.
- If the Academic Calendar module is not yet available, do not invent a holiday calendar or hardcode assumptions beyond existing project configuration.
- Calendar-based validation can be integrated when the Academic Calendar module is implemented.

### 3.8 Attendance Percentage

For a selected student and reporting period:

`Attendance Percentage = (Present Days / Total Recorded Attendance Days) × 100`

- Total recorded attendance days include both Present and Absent records.
- Do not count dates without an attendance submission.
- Do not count non-school days for which attendance was not expected.
- Display the percentage with a consistent rounding convention.

---

## 4. Admin Portal

### A1. Attendance Dashboard

Provide an overview of school attendance for a selected date, defaulting to the current local school date.

Display:

- Total students expected to have attendance for the selected date, based on eligible enrollments.
- Total present students.
- Total absent students.
- Overall attendance percentage.
- Class-wise or section-wise attendance summary.
- Number of sections with submitted attendance.
- Number of sections with pending attendance.

Requirements:

- Counts must be based on submitted attendance records and eligible enrollment data.
- Pending sections must not be treated as if their students were absent.
- Clearly distinguish submitted attendance from pending attendance.
- Allow the administrator to select another date where historical data exists.

### A2. Attendance Records

Allow administrators to view attendance records across the school.

Provide filters for:

- Academic year.
- Date or date range.
- Class.
- Section.
- Student.
- Attendance status (Present/Absent).

Display relevant information:

- Student name.
- Admission number.
- Class and section.
- Attendance date.
- Attendance status.
- Submitting teacher.
- Submission timestamp, where useful.

Requirements:

- Admin access is read-only.
- Do not provide attendance marking, editing, or deletion controls.
- Do not expose records outside the selected school's data.

### A3. Attendance Reports

Provide attendance reporting for administrators.

Reports should include:

**Student-wise report**
- Attendance history for an individual student.
- Total recorded days.
- Present days.
- Absent days.
- Attendance percentage.

**Class/section-wise report**
- Attendance summary for a selected class or section.
- Present and absent counts by date or reporting period.
- Attendance percentage for the selected period.

**Daily and monthly summaries**
- Daily school-wide and class/section attendance summaries.
- Monthly attendance summary.
- Present and absent totals.
- Attendance percentage.

**Absence-focused report**
- Students with recorded absences.
- Absence history within a selected date range.
- Frequent-absence identification based only on recorded absence data.

Requirements:

- Reports must distinguish missing submissions from student absences.
- A date with no submitted section attendance must not increase the absent count.
- Report calculations must use the attendance records that exist for the selected reporting period.
- Export functionality is not required unless already provided by established shared reporting infrastructure.

### A4. Attendance Submission Monitoring

Allow administrators to monitor whether attendance has been submitted for each class/section on a school date.

Display:

- Academic year.
- Date.
- Class and section.
- Assigned teacher, where available.
- Submission status: Submitted or Pending.
- Submission timestamp for submitted sections.

Requirements:

- A section is Submitted only after its section-level attendance transaction succeeds.
- A section is Pending when no attendance submission exists for that date.
- Admin can open and inspect submitted attendance.
- Admin cannot submit or edit attendance through this page.
- Pending status must not be interpreted as all students being absent.

---

## 5. Teacher Portal

### T1. My Attendance Classes

Display the classes and sections assigned to the authenticated teacher for the relevant academic year.

Requirements:

- Default to the active academic year.
- Show each assigned class and section.
- Show the attendance submission status for a selected date.
- Allow the teacher to select a date.
- Provide access to the attendance marking page for eligible sections/dates.
- Restrict the page to the authenticated teacher's own assignments.

### T2. Daily Attendance Marking

This is the primary attendance operation for teachers.

Workflow:

1. Teacher selects an assigned class and section.
2. Teacher selects the attendance date.
3. System loads students enrolled in that section for the relevant academic year.
4. Teacher marks each student using a checkbox.
5. Checked means Present; unchecked means Absent.
6. Teacher reviews the roster and attendance selections.
7. Teacher submits attendance for the entire section and date.
8. System confirms successful submission and displays the submitted state.

Interface requirements:

- Display student name and admission number.
- Display student photo only if an existing supported photo source is available; do not introduce a new photo upload mechanism for attendance.
- Provide a clear **Present** checkbox/column.
- Provide a bulk **Mark All Present** action for convenience.
- The teacher must be able to uncheck individual students to mark them Absent.
- Before submission, make it clear that unchecked students will be recorded as Absent.
- Require an explicit submission action.
- Show a review/confirmation step before final submission.
- Prevent submission when the roster is unavailable or the teacher is not authorized.

Validation and security:

- Verify the teacher's assignment on the server.
- Verify the selected section belongs to the relevant class and academic year.
- Verify the students are enrolled in that section for the relevant academic year.
- Do not trust client-supplied teacher, class, section, or student identifiers.
- Reject duplicate section/date submissions.
- Save all student attendance records atomically as one logical section submission.
- Do not allow a teacher to submit attendance for another teacher's section.

### T3. Attendance Submission and History

Allow teachers to review their own submitted attendance.

Requirements:

- Show submitted attendance for the teacher's assigned sections.
- Provide date, class, and section context.
- Display student-wise Present/Absent status.
- Display submission timestamp.
- Once submitted, records are read-only.
- Do not provide edit, delete, or resubmit actions.
- Prevent duplicate submission for the same section and date.

### T4. My Class Attendance Overview

Allow teachers to view attendance summaries for their assigned sections.

Display:

- Daily attendance summaries.
- Student-wise attendance history.
- Monthly attendance summaries.
- Present and absent totals.
- Attendance percentage for a selected reporting period.
- Students with frequent recorded absences.

Requirements:

- Limit data to the authenticated teacher's assigned sections and permitted academic-year context.
- Do not expose unrelated classes, sections, or students.
- This is a read-only view; attendance changes are not allowed after submission.

---

## 6. Guardian Portal

### G1. Child Attendance Overview

Allow guardians to view an attendance summary for each child associated with their Guardian account.

Display:

- Child name.
- Current academic year context.
- Total recorded attendance days.
- Present days.
- Absent days.
- Attendance percentage.

Requirements:

- A guardian may view only children linked through the existing StudentGuardian relationship.
- If a guardian has multiple associated children, provide a way to select or switch between them.
- Do not include pending section dates in the child's absent count.
- Do not expose another guardian's child's attendance.

### G2. Child Attendance History

Allow guardians to view daily attendance records for an associated child.

Display:

- Attendance date.
- Present/Absent status.
- Class and section context where relevant.

Provide:

- Academic-year selection where historical records exist.
- Date-range filtering.
- Monthly attendance history.

Requirements:

- Read-only access.
- Enforce Guardian-to-Student authorization on the server.
- Do not trust a client-supplied student ID without verifying the StudentGuardian relationship.

---

## 7. Student Portal

Student login accounts are not implemented in the current Schoolex MVP.

Therefore:

- Do not implement Student Portal attendance pages.
- Students' attendance can be viewed by their guardians.
- A student-facing attendance page may be added when student accounts are introduced.

---

## 8. Data and Integrity Requirements

Inspect the existing Prisma schema before proposing or implementing database changes.

The data model must support, either through existing models or an approved extension:

- Student attendance status (Present/Absent).
- Attendance date.
- Student identity.
- Relevant enrollment, academic-year, class, and section context.
- Submitting teacher.
- Section-level submission identity or equivalent reliable mechanism.
- Submission timestamp.

Integrity requirements:

- Enforce one attendance record per student per school date.
- Enforce one successful section submission per section and school date.
- Use database constraints where appropriate; application-only duplicate checks are insufficient for concurrent requests.
- Save a section submission and its student attendance records atomically.
- Preserve historical attendance records.
- Do not cascade-delete historical attendance when a teacher account is deactivated.
- Define appropriate foreign-key deletion behavior after inspecting existing project relationships.
- Store dates consistently using the project's established date-handling conventions and the school's local date semantics.
- Avoid storing a timestamp as the sole representation of the school attendance date if it could introduce timezone boundary errors.

Do not create duplicate models or fields if the current schema already supports these requirements. Any necessary schema change must be justified against the actual schema and project architecture.

---

## 9. Authorization Matrix

| Operation | Admin | Assigned Teacher | Guardian | Student |
|---|---|---|---|---|
| View school attendance dashboard | Yes | No | No | No |
| View school-wide attendance records | Yes, read-only | No | No | No |
| View school attendance reports | Yes | No | No | No |
| Monitor section submissions | Yes | Own sections only | No | No |
| Mark attendance | No | Own assigned sections | No | No |
| View submitted attendance | Yes | Own assigned sections | Associated children only | No |
| Edit submitted attendance | No | No | No | No |
| View child/student attendance summary | Yes | Assigned sections | Associated children only | No |

All authorization must be enforced server-side. Hiding navigation items or filtering data in the client is not sufficient.

---

## 10. Recommended Implementation Sequence

Implement the module in the following phases:

### Phase 1 — Attendance Foundation
- Inspect existing schema and enrollment/assignment relationships.
- Confirm the attendance data model and any required schema changes.
- Implement validation, authorization, duplicate prevention, and atomic section submission.
- Establish date-handling rules.

### Phase 2 — Teacher Attendance
- My Attendance Classes.
- Daily Attendance Marking.
- Section-level submission.
- Submission confirmation and history.
- My Class Attendance Overview.

### Phase 3 — Admin Attendance
- Attendance Dashboard.
- Attendance Records.
- Attendance Submission Monitoring.

### Phase 4 — Attendance Reports
- Student-wise reports.
- Class/section-wise reports.
- Daily and monthly summaries.
- Absence-focused reports.

### Phase 5 — Guardian Attendance
- Child Attendance Overview.
- Child Attendance History.

---

## 11. Implementation Constraints

1. Read `AGENTS.md`, `docs/specs/SRS.md`, and `docs/specs/TECHNICAL_SPEC.md` before implementation.
2. Inspect the actual Prisma schema and existing enrollment, section, teacher assignment, Guardian, and StudentGuardian implementations.
3. Follow the existing Section module architecture and established project conventions.
4. Reuse existing authentication, authorization, validation, repository, service, action, and UI patterns where appropriate.
5. Keep repository code focused on database operations; keep business rules in services; keep authentication, authorization, validation, and revalidation in the established action layer.
6. Use Server Components by default and follow existing client-component conventions for interactive attendance marking.
7. Enforce all role and record-level authorization on the server.
8. Do not silently change approved attendance rules.
9. Do not implement teacher/staff attendance.
10. Do not add Late, Excused, or other attendance statuses.
11. Do not allow editing after submission.
12. Do not implement admin attendance correction or override in this MVP.
13. Do not introduce notifications, exports, or unrelated functionality unless already required by shared project infrastructure.
14. Do not make unrelated changes to completed modules.
15. Before implementation, inspect the project and present a phased plan identifying affected files, schema changes, dependencies, and verification steps. Ask for clarification only when a necessary product or technical decision cannot be established from the project specifications or existing code.
