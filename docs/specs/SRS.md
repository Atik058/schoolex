# Schoolex Software Requirements Specification

**Document status:** Draft source-of-truth specification  
**Date:** 2026-12-18

## 1. Purpose and Authority

This Software Requirements Specification (SRS) defines the product requirements and scope for Schoolex.

When approved decisions are stated elsewhere, they remain the baseline for this SRS. Where existing implementation differs from older draft documents, this SRS records implementation as the final current truth for the implemented behavior.

Implementation evidence does not itself approve a business requirement. Therefore, this document separately identifies:

- **Confirmed:** A documented product decision or established requirement.
- **Implemented:** A capability that exists in the current codebase.
- **Planned:** A required or documented capability that is not sufficiently implemented.
- **Excluded:** A capability explicitly outside the current product scope.
- **Unclear:** A requirement with unresolved rules that must be defined in a feature-level specification.

The [technical specification](./TECHNICAL_SPEC.md) defines how the system is implemented. This SRS defines what the product requires. Future feature specifications should take precedence over the high-level requirements in this document when they provide more detailed approved behavior.

## 2. Sources and Interpretation Precedence

The following documents were reconciled:

- [PRD](../requirements/PRD.md)
- [existing requirements SRS](../requirements/SRS.md)
- [user stories and acceptance criteria](../requirements/User_Stories_Acceptance_Criteria.md)
- [admission and student module development guide](../schoolex-admission-student-module-development-guide.md)
- [high-level design](../System_Design/HLD.md)
- [low-level design](../System_Design/LLD.md)
- [technical specification](./TECHNICAL_SPEC.md)

Precedence rules:

1. Approved product decisions override earlier proposals.
2. The current implemented behavior is final truth when it conflicts with older draft documents.
3. Proposed or future-state design statements do not become product requirements merely by appearing in a design document.
4. TBD, unresolved, or partially specified rules remain abstract in this SRS.
5. Feature-level specifications will define unresolved implementation rules.

## 3. Product Overview

Schoolex is a web-based, single-school School Management System for Bangladesh.

The product centralizes:

- user authentication and role-based access;
- student, guardian, and teacher records;
- academic years, classes, sections, and subjects;
- teacher assignments and schedules;
- student enrollment;
- admission applications and payments;
- attendance;
- examinations and results;
- announcements;
- dashboards and reports.

The application is a modular monolith delivered as one web application. It currently uses Next.js, React, TypeScript, Clerk, PostgreSQL, Prisma, Zod, Tailwind CSS, and Supabase Storage.

## 4. Product Scope

### 4.1 Confirmed Scope

- The initial product serves one educational institution.
- The initial interface language is English.
- The system is web-based and responsive across desktop, tablet, and mobile devices.
- The system supports role-based access.
- The supported primary roles are Administrator, Teacher, Student, and Guardian.
- Student records, guardian records, teacher records, academic structure, enrollment, attendance, examinations, results, dashboards, reporting, announcements, and admissions are in the product scope.
- The accountant role is not a confirmed primary role while fee management outside admission is excluded.

### 4.2 Current Implementation Truth

The following implemented capabilities define the current product behavior despite older draft text that excluded or proposed them differently:

- Online admission is in scope.
- Approved admission applications require a payment before official student and guardian records are created.
- Clerk provides identity and sign-in.
- Official Schoolex accounts are linked to Prisma `User` records and role profiles.
- Supabase is used for private admission document storage.
- PostgreSQL is the relational database.
- Mock payment behavior is used for current development.

## 5. Target Users and Roles

| Role | Confirmed responsibility |
|---|---|
| Administrator | Manage school users and official records; administer academic operations; review admissions; publish and manage authorized announcements. |
| Teacher | Use assigned academic responsibilities and view relevant schedules and information subject to role and assignment permissions. |
| Student | View permitted personal and academic information. |
| Guardian | View information for associated student records; complete applicant/admission activities as implemented. |

The detailed permissions for each operation remain governed by feature-level authorization specifications.

## 6. Confirmed Product Decisions

### 6.1 General Decisions

- The product is a single-school application.
- The interface language is English.
- Role-based authorization must be enforced by the server, not only hidden in the interface.
- Administrative users are restricted to Administrator-role operations.
- The system must preserve academic history across academic years.
- Submitted attendance must not be editable once submitted.
- Examination marks are stored as percentage values.
- Automatic letter-grade conversion is not required.
- Separate result approval or publication workflows are not required.
- Teacher, student, guardian, and academic operations must maintain database referential integrity.
- The system must prevent duplicate student identifiers, enrollment records for the same student/year, daily attendance, and duplicate examination marks where the relevant records are defined.

### 6.2 Admission Decisions

- Admission applicants authenticate through Clerk.
- Admission applications contain separate student, guardian, education, and document information.
- An application does not create an official Student, Guardian, or Enrollment record until the approved workflow has completed.
- Administrators can review and approve or reject admission applications.
- Approved applications must complete the configured mandatory admission fee.
- The applicant identity, application status, payment status, uploaded files, and official records remain separable lifecycle states.
- The mock payment provider is used for local development and automated tests; it is disabled in production.
- SSLCOMMERZ (Sandbox Easy Checkout embedded popup with safe redirect fallback) is the target payment gateway. Stripe is out of scope.
- Production payment verification must not rely on a browser redirect alone.
- A verified payment must not create duplicate official records or require repeated payment through repeated callbacks/retries.

### 6.3 Educational and Academic Decisions

- The system supports academic years, classes, sections, subjects, class-subject assignments, teacher assignments, and enrollments.
- A student may retain historical enrollments from previous academic years.
- Students are placed through administrator-managed enrollment; the admission-requested class is not itself an Enrollment.
- Timetables use periods and weekday-based entries.
- Student promotion and re-enrollment preserve historical academic records.

The following rules remain **Unclear** and require feature-level specifications:

- exact educational-level-to-class mapping;
- class progression and transitions;
- destination-section rules;
- promotion pass/fail thresholds and result calculation;
- schedule conflict rules;
- examination type and assessment structure;
- optional-subject and missing-mark behavior;
- report layouts and export formats;
- detailed record fields and mandatory/optional values.

## 7. Functional Requirements

### 7.1 Authentication and Account Management

#### Confirmed and implemented

- FR-AUTH-01: The system shall authenticate users through Clerk.
- FR-AUTH-02: Protected resources shall require authentication.
- FR-AUTH-03: Deactivated Schoolex users shall not access application functionality.
- FR-AUTH-04: The system shall resolve Clerk identity to a Schoolex `User` and application role.
- FR-AUTH-05: Users shall be redirected according to account and role state.
- FR-AUTH-06: Administrator mutations shall require the Administrator role.

#### Implemented

- Clerk sign-in and sign-up routes exist.
- Clerk middleware protects route traffic.
- A role-based auth redirect exists.
- A shared server-side role authorization helper exists.
- Initial account creation can create a teacher account and association.

#### Planned or unclear

- Password-reset-specific product behavior.
- Complete student and guardian account provisioning.
- Account invitation workflows.
- The exact approval flow for student and guardian account associations.
- Administrator account lifecycle details beyond active/inactive status.

### 7.2 Student Management

#### Confirmed

- FR-STU-01: The system shall maintain a unique official student record.
- FR-STU-02: A student record shall be associated with guardian relationships.
- FR-STU-03: A student shall have historical enrollment records.
- FR-STU-04: Official Student records shall not be created during admission submission or draft review; they are created under the confirmed admission finalization workflow.
- FR-STU-05: Students shall be restricted to their own permitted personal and academic information.

#### Implemented

- The Prisma `Student` model is implemented.
- Student identifiers, personal/contact/address fields, optional user association, guardian associations, admission application association, and enrollment relationships exist.

#### Planned

- A complete student-list and profile workflow.
- Search/filter student management screens.
- Student status management.
- Student document management beyond admission workflow support.
- Editable student field rules.

#### Unclear

- exact mandatory and optional student fields;
- student-ID format;
- photograph and document retention policy;
- blood group and previous education requirements.

### 7.3 Guardian Management

#### Confirmed

- FR-GRD-01: The system shall maintain official guardian records.
- FR-GRD-02: A student may be associated with multiple guardians.
- FR-GRD-03: A guardian may be associated with multiple students.
- FR-GRD-04: StudentGuardian relationships shall support relationship and primary/emergency flags.
- FR-GRD-05: Guardians shall only access associated student information.

#### Implemented

- Guardian and StudentGuardian Prisma models exist.
- Admission finalization creates or links guardian information and a guardian user association.

#### Planned

- Complete guardian management pages.
- Guardian search and profile updates.
- General student/guardian association administration outside admission.

#### Unclear

- mandatory versus optional guardian fields;
- association removal and reassignment rules;
- whether guardians can exist before admission finalization.

### 7.4 Teacher and Staff Management

#### Confirmed

- FR-TCH-01: The administrator shall manage official teacher records and employee status.
- FR-TCH-02: Teachers shall be assignable to class-subject-section activities.
- FR-TCH-03: Teacher accounts shall be associated with teacher records.

#### Implemented

- Teacher Prisma model.
- Teacher account creation for an administrator.
- Teacher assignments and timetable relationships in the data model.

#### Planned

- Complete teacher roster and profile management.
- Teacher search/filter/pagination beyond account creation.
- Detailed teacher assignment management UI.

#### Unclear

- staff versus teacher scope;
- employment-status workflows;
- assignment conflict rules.

### 7.5 Academic Structure

#### Confirmed

- FR-ACD-01: The system shall maintain academic years.
- FR-ACD-02: The system shall maintain classes and sections.
- FR-ACD-03: The system shall maintain subjects.
- FR-ACD-04: The system shall support class-subject assignments.
- FR-ACD-05: The system shall support unique sections within a class.
- FR-ACD-06: A student shall have at most one enrollment for an academic year.
- FR-ACD-07: Official enrollment shall require a valid student, academic year, and section.

#### Implemented

- AcademicYear, Class, Section, Subject, and ClassSubject Prisma models.
- Administrator create/update/list workflows for sections and subjects.
- Administrator class and class-subject management workflows.
- Active academic-year lookup and class-subject assignment behavior.

#### Planned

- Complete academic-year management screens.
- Student enrollment pages.
- Class/section management beyond existing implemented list/detail flows.
- Full timetable management UI.

#### Unclear

- exact class-level and educational-level structure;
- one-shift and schedule assumptions;
- period configuration behavior;
- schedule conflict detection.

### 7.6 Timetable and Periods

#### Implemented

- Period, weekday, and TimetableEntry data models exist.
- Timetable entries require a section, teacher assignment, period, and weekday.
- Duplicate section/weekday/period entries are prevented.

#### Planned

- Complete timetable creation and management UI.
- Teacher/student schedule viewing.

#### Unclear

- exact period names and times;
- break-period representation;
- conflict and swap rules;
- section schedule publication behavior.

### 7.7 Admission Applications

#### Confirmed

- FR-ADM-01: An authenticated applicant shall submit one admission application containing the confirmed admission form data.
- FR-ADM-02: An application shall be associated with the authenticated applicant identity.
- FR-ADM-03: An applicant shall not create official Student or Guardian records by submitting an application.
- FR-ADM-04: The administrator shall be able to list, filter, inspect, approve, and reject applications.
- FR-ADM-05: Rejection shall require a rejection reason.
- FR-ADM-06: Approved applications shall proceed to mandatory payment.
- FR-ADM-07: Verified payment shall trigger finalization of official records.
- FR-ADM-08: Admission status and payment status shall remain separate.
- FR-ADM-09: The requested class shall remain an application preference until separate enrollment is assigned.

#### Implemented

- Multi-step applicant form.
- Admission application and document models.
- Signed upload authorization and private Supabase document storage.
- Upload manifest verification and file-signature validation.
- Applicant submission Route Handler.
- Administrator application list/filter/detail/review actions.
- Application approval and rejection state transitions.
- Payment initiation and mock-payment confirmation.
- Payment, payment status, and transaction reference fields.
- Admission finalization service/repository flow.

#### Payment Provider Decision

- Mock payment is the only active provider.
- Stripe is planned for a later implementation.
- No live Stripe or SSLCommerz provider behavior is part of current product scope.
- Mock payment functionality shall be disabled in production.

#### Unclear

- payment gateway behavior beyond mock;
- fee amount and currency governance;
- payment expiry;
- refunds;
- application edit and withdrawal behavior;
- exact admissions fields;
- admission-number generation;
- document types, limits, and retention.

### 7.8 Student Attendance

#### Confirmed

- FR-ATT-01: Attendance shall associate a student enrollment with a date and status.
- FR-ATT-02: Supported statuses are Present, Absent, Late, and Excused.
- FR-ATT-03: A student shall have at most one attendance record for a date.
- FR-ATT-04: Submitted attendance shall not be editable.
- FR-ATT-05: Teachers shall record attendance only for authorized assigned classes.
- FR-ATT-06: Students shall view only their own permitted attendance.
- FR-ATT-07: Guardians shall view attendance only for associated students.

#### Implemented

- The Attendance model and uniqueness rules exist.

#### Planned

- Complete attendance recording screens.
- Attendance list, filtering, reports, and dashboards.
- Assignment-aware attendance authorization.

#### Unclear

- administrator override behavior;
- late-submission and backdating rules;
- exact attendance session or subject scope.

### 7.9 Examinations and Marks

#### Confirmed

- FR-EXM-01: Examinations shall be associated with academic years and classes.
- FR-EXM-02: Examination subjects shall define subject and marks structure.
- FR-EXM-03: Student marks shall remain within the approved percentage range.
- FR-EXM-04: A student shall have at most one mark for an examination-subject record.
- FR-EXM-05: Mark entry shall respect teacher assignments.
- FR-EXM-06: Students and guardians shall only view permitted results.
- FR-EXM-07: Letter-grade conversion is not required.

#### Implemented

- Examination, ExaminationClass, ExaminationSubject, StudentMark, and AnnualResult models exist.
- Mark and result fields support percentage, total, average, and final status storage.
- Administrators can configure examinations and manage Draft/Open/Completed status.
- Teachers can enter and edit assignment-scoped percentage, Absent, and Exempt outcomes while mark entry is open.
- Guardians can view associated children's subject outcomes, including incomplete outcomes.

#### Planned

- Result calculation workflows; calculation rules remain unresolved.
- Result and report-card presentation.

#### Unclear

- examination types;
- pass threshold;
- average and total calculation rules;
- missing, optional, or failed subject behavior;
- report-card layout;
- result publication behavior.

### 7.10 Promotion and Re-enrollment

#### Confirmed

- FR-PROM-01: Promotion shall preserve the source enrollment and academic history.
- FR-PROM-02: A promotion shall create a subsequent-year target enrollment.
- FR-PROM-03: Duplicate or conflicting target enrollment shall be prevented.
- FR-PROM-04: Promotion and re-enrollment outcomes shall be reported at the student level.
- FR-PROM-05: Bulk promotion shall exclude students that are not eligible.

#### Implemented

- PromotionBatch and PromotionBatchItem models exist.
- Promotion status values exist.

#### Planned

- Promotion list, individual promotion, bulk promotion, and re-enrollment workflows.

#### Unclear

- pass/fail determination;
- class progression;
- section assignment;
- re-enrollment placement;
- promotion filters.

### 7.11 Announcements

#### Confirmed

- FR-COM-01: The system shall support role-specific and class/section-specific announcement audiences.
- FR-COM-02: Announcement history shall be retained.

#### Implemented

- Announcement, role-audience, and class-audience Prisma models exist.

#### Planned

- Complete announcement creation and visibility workflows.
- Announcement search/history UI.
- Audience selection UI.

#### Unclear

- whether Teachers may publish announcements;
- edit/remove permissions;
- publication and expiry behavior.

### 7.12 Dashboards and Reporting

#### Confirmed

- FR-DASH-01: Administrator, Teacher, Student, and Guardian dashboards shall expose role-appropriate information.
- FR-DASH-02: Report data shall respect authentication and record-level permissions.
- FR-DASH-03: Filters and report results shall not expose unauthorized records.

#### Implemented

- Role-specific dashboard routes exist.
- The Administrator dashboard includes server-side Administrator authorization.

#### Planned

- Student, guardian, attendance, academic, admission, and financial statistics.
- Downloadable/exportable reports.
- Complete role dashboard content.

#### Unclear

- exact dashboard metrics;
- report definitions;
- export formats;
- reporting periods and filters.

## 8. Cross-Cutting Requirements

### 8.1 Security

- NFR-SEC-01: Protected resources shall enforce authentication.
- NFR-SEC-02: Mutations shall enforce authorization.
- NFR-SEC-03: Users shall not access records outside their role or relationship scope.
- NFR-SEC-04: Clerk credentials and secrets shall not be stored in the application database.
- NFR-SEC-05: Server-side request and file validation is required.
- NFR-SEC-06: Direct database access and unrestricted storage credentials shall not be exposed to the browser.

### 8.2 Data Integrity

- NFR-DATA-01: Unique constraints shall be enforced by the database.
- NFR-DATA-02: Related writes shall use transactions where consistency is required.
- NFR-DATA-03: Historical records shall not be silently deleted when a student progresses.
- NFR-DATA-04: Payment and official-record creation shall be safe to retry.
- NFR-DATA-05: Repeated callbacks or operations shall not create duplicate payments or official records.
- NFR-DATA-06: Database constraint violations shall be handled explicitly.

### 8.3 Usability

- NFR-USA-01: Forms shall provide clear validation and operation feedback.
- NFR-USA-02: Navigation shall be appropriate to the signed-in role.
- NFR-USA-03: Search, filter, pagination, and sorting shall be provided where list records are available.
- NFR-USA-04: Empty, loading, success, and error states shall be presented for relevant workflows.

### 8.4 Performance

- NFR-PER-01: Large lists shall use database-level filtering and pagination.
- NFR-PER-02: Common operations shall use only necessary database fields.
- NFR-PER-03: Expected response-time and concurrent-user targets are not confirmed and shall be defined later.

### 8.5 Reliability

- NFR-REL-01: Failed operations shall not leave known business operations in an inconsistent state.
- NFR-REL-02: Payment finalization shall preserve verified payment state if official-record creation fails.
- NFR-REL-03: Recovery and retry behavior shall be safe and visible.

Backup and recovery requirements are not confirmed for the current scope.

### 8.6 Maintainability

- NFR-MNT-01: Database schema changes shall use Prisma migrations.
- NFR-MNT-02: Business modules shall remain separated into action, component, repository, schema, service, and types where applicable.
- NFR-MNT-03: API behavior and feature behavior shall be documented in feature-level specifications as implementation evolves.

## 9. Excluded Features

The following features are excluded unless explicitly restored through a later approved feature specification:

- teacher attendance management;
- general fee management outside admission;
- live Stripe payment integration in the current mock-development phase;
- live SSLCommerz or other payment gateway integration;
- SMS notifications;
- email notifications beyond identity-provider functionality;
- native student mobile applications;
- native guardian mobile applications;
- library management;
- payroll;
- transportation management;
- AI examination evaluation;
- AI exam-hall monitoring;
- advanced academic analytics;
- multi-school SaaS support;
- multi-shift support as a committed feature.

Future product expansion shall not be assumed to be approved merely because it appears in older PRD or design documents.

## 10. Implemented Functionality Summary

The following areas have current implementation evidence:

- Clerk authentication and role redirection.
- Administrator authorization for protected mutations.
- Teacher account creation.
- Subject create/update/list functionality.
- Section create/update/list functionality.
- Class and class-subject management workflows.
- Admission application submission and document upload.
- Admission application review.
- Mock admission payment and payment records.
- Admission finalization and official-record creation services.
- Prisma models for users, students, guardians, teachers, academic structure, enrollment, attendance, examinations, marks, results, promotions, announcements, and admissions.

The following are route placeholders or incomplete from a product implementation perspective:

- student management;
- guardian management;
- attendance recording;
- examination management;
- result management;
- general announcement management;
- complete student/teacher/guardian dashboards;
- reporting.

These entries do not establish that placeholder routes are approved requirements; they are listed to distinguish implementation status from scope.

## 11. Planned Functionality

The following functionality is retained from the existing product scope and remains planned until implemented:

- complete student, guardian, teacher, academic-year, and enrollment management;
- attendance recording and reporting;
- timetable management and schedule viewing;
- examination and mark entry;
- result calculation and report cards;
- promotion and re-enrollment;
- complete dashboards;
- general reports;
- announcement management;
- Stripe payment integration;
- account association workflows;
- detailed operational audit and backup behavior.

## 12. Assumptions

The following assumptions are not approved requirements:

- Supabase Storage remains the practical admission-file implementation unless future technical decisions change it.
- Mock payment remains the development provider until Stripe implementation begins.
- The initial interface is English.
- One application represents one student unless a later decision changes it.
- The HLD size estimate of fewer than 500 accounts is not a committed performance target.
- Hosting and backup choices are technical deployment decisions, not product requirements until explicitly approved.

## 13. Open Decisions for Feature-Level Specifications

The following topics shall not be invented in product implementation or in this SRS:

1. Student mandatory and optional fields.
2. Student-ID format.
3. Guardian mandatory and optional fields.
4. Student, guardian, and teacher account association rules.
5. Admission fee, currency, waiver, expiry, and refund rules.
6. Stripe integration behavior.
7. Admission form edit and withdrawal behavior.
8. Admission document types, limits, retention, and deletion.
9. Educational-level mapping and class progression.
10. Promotion pass/fail rules.
11. Promotion destination-section and re-enrollment placement rules.
12. Result calculation, weighting, missing marks, and optional subjects.
13. Examination types and assessment structures.
14. Timetable period names, times, breaks, and conflict rules.
15. Attendance backdating and administrator override rules.
16. Announcement publishing permissions.
17. Dashboard metric definitions.
18. Report layouts and export formats.
19. Data retention and deletion.
20. Backup and recovery targets.
21. Performance targets.
22. Browser support and deployment targets.

## 14. Acceptance Basis

A feature is acceptable when:

- it satisfies the approved requirements applicable to that feature;
- its feature-level specification resolves any earlier abstract or unclear rules;
- authentication and authorization are enforced on the server;
- invalid and unauthorized requests are rejected;
- relevant data integrity constraints are enforced;
- success, validation, and failure states are visible to users;
- database relationships and historical data are preserved;
- no out-of-scope module behavior is introduced without an approved change.

Exact test scenarios, report formats, and performance thresholds shall be approved in feature-level specifications or test plans.

## 15. Source and Interpretation Notes

- Earlier PRD and SRS exclusions for online admission and fee/payment management conflict with current implementation. This SRS restores online admission and admission-fee payment as current scope based on the approved implementation-truth decision.
- Mock payment remains a development implementation. Stripe is planned for later delivery.
- Existing implementation is not used to approve rules that older documents mark TBD or that remain undefined. Those rules stay in the open-decisions section.
- Design documents contain proposed technical choices and future-state statements. They are supporting evidence, not product approval.

## 16. Approval

| Role | Name | Status |
|---|---|---|
| Product Owner | TBD | Pending |
| School Representative | TBD | Pending |
| Development Lead | TBD | Pending |
