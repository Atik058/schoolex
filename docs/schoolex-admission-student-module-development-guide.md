# Schoolex — Online Admission & Student Module Development Guide

**Version:** 1.0  
**Date:** 9 December 2026  
**Purpose:** Development handoff and reference for updating the SRS, user stories, and implementation.

## 1. Confirmed decisions

Schoolex will support an online admission workflow initiated by a guardian/applicant.

- The guardian creates an authentication account through the existing Clerk sign-up flow.
- The guardian submits a multi-step admission application containing student details, guardian details, and the requested class.
- An administrator reviews and approves or rejects the application.
- **Admission fee payment is mandatory for every approved application.**
- Payment must be verified by Schoolex using the payment gateway's server-side verification/callback mechanism.
- After successful payment verification, Schoolex creates the official Student and Guardian records and links the guardian's existing Clerk identity to a Schoolex User record.
- The administrator separately assigns the student to an academic year, class, and section.
- A student may later create their own Clerk account and request association with their existing Student record, subject to verification/approval.

The admission application, payment, official student/guardian records, and academic enrollment are separate concepts and must not be treated as one operation.

## 2. Admission workflow

1. **Guardian sign-up:** The guardian creates a Clerk account using the existing sign-up page. Do not collect or store the guardian's password in the admission form or Schoolex database.
2. **Application form:** The authenticated guardian completes a multi-step form with student information, guardian information, relationship, and requested class.
3. **Submit application:** Schoolex creates an admission application in `PENDING_REVIEW`, associated with the authenticated applicant's Clerk identity. No official Student, Guardian, or Enrollment record is created yet.
4. **Administrator review:** The administrator reviews the application and approves or rejects it. Rejected applications cannot proceed to payment.
5. **Payment:** Once approved, the mandatory admission fee becomes payable. The applicant initiates payment through the configured gateway.
6. **Payment verification:** Schoolex verifies the transaction server-side. A browser redirect or client-side success message is not proof of payment.
7. **Official record creation:** After confirmed payment, Schoolex creates the Student, Guardian, guardian User association, and StudentGuardian relationship. Related database writes must be atomic and safe to retry.
8. **Enrollment:** The administrator assigns the student to an academic year, class, and section. The requested class is an application preference, not a completed enrollment.
9. **Student account:** The student can later register a separate account against the newly created Student record, subject to the account-association verification process.

For the initial implementation, assume one student per admission application. If applications must support multiple students, the data model and workflow must be revised before development.

## 3. Application and payment lifecycle

Keep admission status separate from payment status.

### Admission application status

| Status | Meaning |
|---|---|
| `PENDING_REVIEW` | Submitted and waiting for administrator review. |
| `APPROVED_AWAITING_PAYMENT` | Approved; mandatory payment is outstanding. |
| `PAYMENT_COMPLETED` | Payment verified and official records created successfully. |
| `REJECTED` | Rejected by the administrator. |

The implementation may introduce an operational failure state if record creation fails after payment verification. A paid application must remain identifiable as paid and recoverable; it must not require the applicant to pay again.

### Payment status

Use a status rather than a Boolean `payment` field. Suggested states:

- `PENDING`
- `INITIATED`
- `PAID`
- `FAILED`
- `CANCELLED`
- `EXPIRED` (the checkout session expired; the attempt may still be verified with the provider)
- `REFUND_PENDING`
- `REFUNDED`

Use a separate Payment record so the system can retain gateway transaction references, amount, currency, status, timestamps, and multiple payment attempts. The exact gateway fields depend on the selected provider.

**Mandatory-fee rule:** An approved application cannot become a completed admission and must not create official student records until the required fee is successfully verified. Do not add a fee-waiver path unless the requirement is changed explicitly.

## 4. Core business and security rules

- Only authenticated applicants can submit and view their own applications.
- The server derives the applicant identity from the authenticated Clerk session; never trust a client-submitted Clerk ID.
- Validate all application input on the server.
- Do not create official Student or Guardian records at draft or application-submission time.
- Do not create a student login account automatically.
- Link the guardian's Clerk identity to the official Guardian record only after approval and verified payment.
- A guardian's access to student information is determined by the official StudentGuardian relationship.
- The requested class does not create an Enrollment. Enrollment requires a valid academic year and section and is completed by an administrator.
- Verify payment using the gateway's server-side verification/callback mechanism. Never trust the return URL alone.
- Process callbacks idempotently. Repeated callbacks or payment retries must not create duplicate payments, students, guardians, or relationships.
- Use database transactions for official record creation and account association.
- Handle the case where payment succeeds but record creation fails: preserve the verified payment and provide a safe retry/recovery path.
- Enforce authorization in Server Actions, services where appropriate, and protected data queries. Hiding UI controls is not authorization.

## 5. Existing database context

The current Prisma schema already contains:

- `User` with unique `clerkId`, role, `isActive`, and optional one-to-one Student/Guardian relations.
- `Student` with unique `admissionNo`, optional unique `userId`, personal/contact fields, `guardians`, and `enrollments`.
- `Guardian` with optional unique `userId`, contact fields, and `students`.
- `StudentGuardian` as the many-to-many junction with `relationship`, `isPrimary`, and `isEmergencyContact`.
- `Enrollment` with unique `[studentId, academicYearId]` and required `sectionId`.

These models provide part of the required foundation, but they do not yet represent the admission application or payment lifecycle. Design the additional models and migrations only after inspecting the current complete Prisma schema and related enums. Do not assume the supplied model excerpts are the complete schema.

The current Student model does not yet represent every SRS field (for example, separate present/permanent addresses, blood group, previous education, photo, and documents). Review the intended v1 field scope before changing the schema. Upload provider, file constraints, and retention rules are not decided; do not invent them.


## 7. Required module architecture and coding conventions

**Follow the established Schoolex modular project structure and existing coding patterns. Do not introduce a new architecture or invent conventions.**

The existing `src/modules/` structure is used. Follow the Section module as the primary reference when its implementation is applicable:

```text
schoolex/src/modules/section/
├── actions/section.actions.ts
├── components/admin/admin-section-list.tsx
├── repositories/section.repository.ts
├── schemas/section.schema.ts
└── services/section.service.ts
```

Other existing reference files:

```text
schoolex/src/modules/classes/types/class-query-params.ts

schoolex/src/components/shared/data-table/
├── sort-select.tsx
└── search-input.tsx

schoolex/src/app/globals.css

schoolex/src/app/(auth)/sign-up/[[...sign-up]]/page.tsx
```

Respect the established responsibilities:

- **App routes:** route handling, access checks, data loading, and page composition.
- **Repositories:** Prisma access, database queries, filtering, pagination, and transactions.
- **Schemas:** Zod validation.
- **Services:** business rules and use cases.
- **Server Actions:** authentication/authorization, input validation, service calls, and revalidation.
- **Components:** UI only; keep client components small and do not import Prisma/repositories into them.
- **Types:** module-specific query parameters and result types.

Use existing shared table, search, sort, pagination, form, and theme conventions where applicable. Do not duplicate shared components unnecessarily.

### Mandatory codebase inspection rule

Before implementation, inspect the actual files and current code. If a required detail is not available in the conversation or cannot be confirmed from the supplied files, **ask the user to provide the relevant file(s). Do not guess, fabricate file contents, or assume an implementation pattern.**

At minimum, inspect the relevant current files for:

- Student and Guardian modules, if already present.
- Section module files listed above.
- Existing Clerk sign-up page and authentication/user synchronization flow.
- Existing authorization helpers and User creation logic.
- Complete Prisma schema, Prisma configuration, and relevant migrations.
- Existing shared data-table and form components.
- Current route/layout conventions and `globals.css`.
- Payment gateway configuration and integration, if any.

Do not start coding until the relevant existing patterns and the remaining design decisions have been checked with the user.

## 8. Suggested implementation phases

1. **Codebase inspection and design confirmation:** inspect the files listed above; confirm admission fields, one-student-per-application rule, admission number generation, fee amount/currency, gateway, and upload scope.
2. **Database design:** add admission application and payment models/statuses; create and test the migration.
3. **Applicant workflow:** integrate with the existing Clerk sign-up/authentication flow and build the multi-step application form.
4. **Administrator workflow:** application list, search/filter, detail view, approval, and rejection.
5. **Payment integration:** initiate payment, verify server-side, process callbacks idempotently, and handle retries/failures.
6. **Finalization:** transactionally create official Student/Guardian/User/StudentGuardian records after verified payment.
7. **Enrollment and account access:** administrator assigns enrollment; implement and test guardian/student resource-scoped access.
8. **Testing:** cover duplicate applications, rejected applications, failed payments, repeated callbacks, payment success with record-creation failure, unauthorized access, and duplicate record prevention.

## 9. Decisions still required before implementation

Do not silently choose these values:

- Payment gateway/provider.
- Admission fee amount and currency.
- Whether one application can contain one student only (this guide currently assumes one).
- Final mandatory and optional admission form fields.
- Admission number generation/assignment rule.
- Student photo/document upload scope and storage provider.
- Whether the applicant can edit or withdraw an application while it is pending.
- Whether payment attempts expire and how long an approved application remains payable.
- Whether refunds are required for any exceptional post-payment rejection/cancellation case.

These decisions affect the schema and workflow. Ask the user when the relevant phase is reached.

---

**Development instruction:** Implement incrementally, use the Section module and the supplied global files as references, and request actual source files whenever project-specific information is missing. Do not make assumptions about the existing codebase.

Implementation roadmap
1. 1. Inspect the existing codebase
   
   Review your current Prisma schema, Clerk authentication flow, Section module conventions, and existing Student/Guardian modules. This prevents us from duplicating existing functionality or breaking established patterns.
2. 2. Design the database changes
   
   Define the new models and relationships:
   - AdmissionApplication
   - AdmissionDocument (or an equivalent document metadata model)
   - Payment
   Define application and payment statuses, unique constraints, and the relationship with Clerk identity.
3. 3. Implement admission application submission
   
   Build the authenticated guardian application workflow, including student information, guardian information, requested class, photo, and supporting document uploads.
4. 4. Implement the admin admission module
   
   Admin can view applications, inspect details and documents, approve, or reject. Enforce the application status transitions on the server.
5. 5. Integrate SSLCOMMERZ sandbox
   
   Implement payment initiation, success/failure handling, IPN, and server-side transaction validation. Never trust the payment success redirect alone.
6. 6. Finalize admission after verified payment
   
   Create the official Student and Guardian records, link the guardian's Clerk identity, create the StudentGuardian relationship, and generate the admission number. Use a database transaction and idempotent processing.
7. 7. Test the complete workflow
   
   Test duplicate submissions, rejected applications, repeated payment callbacks, failed payments, and payment-success/database-failure recovery.

Recommended development sequence
1. 1. Admin Admission Management
   Build next
   - Admission application list.
   - Search and filter by status.
   - View application details.
   - View student photograph and supporting documents through secure signed URLs.
   - Approve or reject an application.
   - Require a rejection reason when rejecting.
   - Record reviewer and review timestamp.
2. 2. Applicant Application Status
   - Show submitted application details.
   - Show current status: Pending Review, Approved, Rejected, or Payment Completed.
   - Show rejection reason when applicable.
   - Show a payment button only when approved.
3. 3. Admission Payment Integration
   - Integrate SSLCOMMERZ sandbox.
   - Create payment initiation endpoint.
   - Redirect applicant to the gateway.
   - Verify payment through the server-side validation/IPN flow.
   - Handle successful, failed, and cancelled payments.
   - Prevent duplicate payment processing.
4. 4. Official Student and Guardian Creation
   
   After verified payment:
   - Create the official Student record.
   - Create or associate the Guardian record.
   - Create the StudentGuardian relationship.
   - Generate the admission number.
   - Link the records to the original application.
   All operations should be transactional and idempotent.
5. 5. Student Enrollment
   - Admin selects academic year.
   - Admin assigns class and section.
   - Create the Enrollment record.
   - Do not automatically enroll the student in the requested class from the application.