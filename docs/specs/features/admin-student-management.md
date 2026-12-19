# Admin Student Management — Feature Specification

**Feature:** Admin Student Management
**Module:** Student
**Document Type:** Feature Specification
**Status:** Proposed

---

## 1. Objective

Provide school administrators with a centralized interface to manage official student records.

Administrators should be able to find students, view their profiles, update personal information, manage guardian relationships, and inspect students' academic enrollment history.

Student records are created through the existing admission finalization workflow. This feature focuses on managing those existing records rather than duplicating admission or enrollment functionality.

## 2. Scope

### 2.1 In Scope

- Student directory.
- Student search, filtering, sorting, and pagination.
- Student profile and details.
- Editing student personal information.
- Viewing associated guardians.
- Associating an existing guardian with a student.
- Removing an existing guardian relationship.
- Viewing student enrollment information and history.
- Navigating to the relevant enrollment information or workflow where appropriate.

### 2.2 Out of Scope

- Public admission and application processing.
- Admission approval and payment.
- Creating or modifying enrollment records.
- Student promotion and re-enrollment.
- Attendance management.
- Examination, marks, and result management.
- Student login and student dashboard.
- Guardian portal and teacher portal functionality.
- Student deletion and student lifecycle status management.
- Bulk student import/export.

These features belong to their respective modules or require separate approval.

## 3. Actors and Access

**Primary actor:** ADMIN

Only an authorized administrator can access the Admin Student Management interface and perform its management operations.

No student login account is required. Student records are managed through the administrator's authenticated account.

## 4. Functional Requirements

### 4.1 Student Directory

The system shall provide an administrative student directory containing registered student records.

The directory shall support:

- Displaying student name.
- Displaying admission number.
- Displaying gender, where available.
- Displaying admission date, where available.
- Displaying current academic placement when available.
- Searching by student name or admission number.
- Filtering by academic year.
- Filtering by class.
- Filtering by section.
- Sorting by student name, admission number, and admission date.
- Pagination.

#### Directory data rules

1. The directory represents official Student records, not AdmissionApplication records.
2. A student shall appear only once in the directory, even if the student has multiple enrollment records.
3. Academic placement filters shall use the student's enrollment for the selected academic year.
4. The default academic-year context should be the active academic year when available.
5. Students without an enrollment in the selected academic year must not be incorrectly assigned to a class or section.
6. The interface should distinguish between students with and without an enrollment in the selected academic year.

### 4.2 Student Details Page

Each student shall have a dedicated details page.

The page shall display the following information.

#### A. Personal Information

- First name.
- Last name.
- Date of birth.
- Gender.
- Phone number.
- Present address.
- Permanent address.

### Student Photo Display

The system shall display the student's admission photo in the student directory and student details page.

Business and implementation rules:

1. Retrieve the photo from the associated AdmissionApplication's AdmissionDocument records.
2. Only use the document whose type is `STUDENT_PHOTO`.
3. Generate temporary signed URLs server-side because the admission-files Supabase storage bucket is private.
4. Do not expose raw storage paths or make the bucket public.
5. If the student has no associated admission application, no student photo document, or the photo cannot be loaded, display a default avatar.
6. The photo must not prevent the student directory or details page from loading when unavailable.
7. Do not introduce a new Prisma field or migration for this display-only functionality.

**UI requirements:**

- Student directory: Display a small profile thumbnail beside each student's name.
- Student details page: Display a larger profile photo in the student overview section.

#### B. Identification Information

- Admission number.
- Admission date.

Admission number is the student's unique institutional identifier and should be treated as read-only during ordinary profile editing.

#### C. Guardian Information

Display all guardians currently associated with the student.

For each guardian, display available information such as:

- Guardian name.
- Relationship to the student, if supported by the existing StudentGuardian model.
- Contact number.
- Email address, where available.

Provide access to the guardian relationship management functionality.

#### D. Academic Enrollment Information

Display the student's enrollment records.

For each enrollment, show:

- Academic year.
- Class.
- Section.
- Enrollment date.

Identify the enrollment belonging to the active academic year, if one exists.

If the student has no enrollment, display an appropriate empty state instead of showing misleading academic placement information.

#### E. Admission Information

Where an associated admission application exists, provide a way to view relevant admission information.

Do not duplicate the admission management workflow or expose unnecessary application/payment information.

### 4.3 Edit Student Information

Administrators shall be able to edit a student's personal information.

Editable fields:

- First name.
- Last name.
- Date of birth.
- Gender.
- Phone number.
- Present address.
- Permanent address.

Non-editable fields in this workflow:

- Student ID.
- Admission number.
- Admission application relationship.
- User relationship.
- Enrollment relationships.
- Creation timestamp.

#### Editing rules

1. The edit interface should be pre-populated with the existing student information.
2. Validate all submitted fields before updating the record.
3. Apply the validation rules consistent with the existing Student schema and project conventions.
4. Optional fields may remain empty where the schema permits.
5. Do not allow an administrator to modify another student's record through an unauthorized request.
6. Display appropriate success and error feedback.
7. Refresh or revalidate affected student information after a successful update.
8. Editing personal information must not modify existing guardian relationships or enrollment records.

### 4.4 Guardian Relationship Management

Administrators shall be able to manage the association between students and existing guardians.

A guardian may be associated with multiple students, and a student may have multiple guardians.

#### A. View Guardian Relationships

- Display all guardians associated with the selected student.
- Display available guardian contact information.
- Display relationship information if supported by the existing schema.

#### B. Associate an Existing Guardian

Administrators shall be able to associate an existing Guardian record with the selected student.

Expected workflow:

1. Open the guardian management section on the student details page.
2. Select the option to associate a guardian.
3. Search for an existing guardian using available identifying information.
4. Select the intended guardian.
5. Provide relationship information if the existing StudentGuardian model supports it and the information is required.
6. Confirm the association.
7. Display the updated guardian list.

Business rules:

- Only existing Guardian records may be selected.
- Do not create duplicate Guardian or User accounts.
- Do not allow duplicate student-guardian relationships.
- Validate that both records exist before creating the relationship.
- Preserve existing guardian relationships when adding another guardian.

#### C. Remove Guardian Relationship

Administrators shall be able to remove an incorrect guardian association.

Expected behavior:

- Require confirmation before removal.
- Remove only the StudentGuardian relationship.
- Do not delete the Guardian record.
- Do not delete the Guardian's User account.
- Do not affect the guardian's relationships with other students.

If the existing schema supports a primary guardian or similar designation, ensure that removing a relationship does not leave an invalid relationship state.

### 4.5 Enrollment Overview

The student details page shall provide access to the student's enrollment history.

For each enrollment, display:

- Academic year.
- Class.
- Section.
- Enrollment date.

Business rules:

1. Enrollment information must come from existing Enrollment records.
2. Class information must be derived through the associated Section.
3. A student may have multiple enrollments across different academic years.
4. The existing database constraint allowing only one enrollment per student per academic year must remain respected.
5. Students without enrollment records must still be accessible through Student Management.
6. This feature must not create, update, or delete enrollment records.

Enrollment creation, promotion, and re-enrollment remain responsibilities of the Enrollment module.

## 5. User Interface Requirements

### 5.1 Student Directory Page

The directory should contain:

- Page title and description.
- Search input.
- Academic-year filter.
- Class filter.
- Section filter.
- Sort control.
- Student data table.
- Pagination controls.

Suggested table columns:

| Column         | Description                            |
| -------------- | -------------------------------------- |
| Admission No.  | Unique student identifier              |
| Student Name   | Full student name                      |
| Gender         | Gender, if available                   |
| Class          | Class for the selected academic year   |
| Section        | Section for the selected academic year |
| Admission Date | Official admission date                |
| Actions        | View student details                   |

The table should support loading, empty, and error states.

Class and section information must reflect the selected academic year rather than an arbitrary enrollment record.

### 5.2 Student Details Page

Organize the page into clear sections:

1. Student overview.
2. Personal information.
3. Guardian information.
4. Enrollment history.
5. Admission information, when available.

Provide appropriate actions for editing student information and managing guardian relationships.

### 5.3 Edit Student Interface

Use a modal or dedicated form according to existing project UI conventions.

The interface must:

- Display current values.
- Indicate required fields.
- Show field-level validation errors.
- Prevent accidental duplicate submissions.
- Provide cancel and save actions.

### 5.4 Guardian Management Interface

Provide an interface to:

- View associated guardians.
- Search and select an existing guardian.
- Add a relationship.
- Remove an existing relationship with confirmation.

Avoid displaying unrelated guardian records unnecessarily.

## 6. Data and Business Rules

The implementation must use the existing Student, Guardian, StudentGuardian, Enrollment, AcademicYear, Class, Section, and User relationships where applicable.

Important rules:

1. Student identity is independent of academic enrollment.
2. A student can exist without an enrollment in the active academic year.
3. A student must not be duplicated when viewing different academic years.
4. Admission number must remain unique and immutable through ordinary editing.
5. Guardian association must reference an existing Guardian record.
6. Removing a guardian relationship must not delete the guardian account.
7. Student personal information updates must not affect enrollment or admission records.
8. Do not introduce a Student status field or other schema changes as part of this feature without approval.
9. Do not assume fields in StudentGuardian that have not been verified in the actual Prisma schema.

## 7. Security and Data Integrity

- All administrative operations must require admin authorization.
- Verify authorization on the server, not only through UI visibility.
- Validate record identifiers and submitted data on the server.
- Do not trust client-provided relationships or ownership information.
- Prevent unauthorized access to student records.
- Prevent duplicate guardian associations.
- Handle missing or deleted related records safely.
- Use database transactions where multiple related database changes must succeed or fail together.
- Handle unique constraint and foreign-key errors appropriately.

## 8. Acceptance Criteria

### Student Directory

- [ ] Admin can access the student directory.
- [ ] Directory displays existing Student records.
- [ ] Admin can search by student name.
- [ ] Admin can search by admission number.
- [ ] Admin can filter by academic year.
- [ ] Admin can filter by class and section.
- [ ] Sorting and pagination work correctly.
- [ ] A student with multiple enrollment records appears only once.
- [ ] Students without enrollment records are handled correctly.

### Student Details

- [ ] Admin can open an individual student details page.
- [ ] Personal and identification information is displayed correctly.
- [ ] Associated guardians are displayed correctly.
- [ ] Enrollment history is displayed correctly.
- [ ] Admission information is available where applicable.
- [ ] Missing optional information does not break the page.

### Student Editing

- [ ] Admin can edit permitted personal information.
- [ ] Existing information is pre-populated.
- [ ] Validation prevents invalid updates.
- [ ] Admission number cannot be modified through the ordinary edit form.
- [ ] Updating personal information does not modify enrollment or guardian relationships.
- [ ] Changes persist and are reflected in the UI.

### Guardian Management

- [ ] Admin can view associated guardians.
- [ ] Admin can search for existing guardians.
- [ ] Admin can associate an existing guardian with a student.
- [ ] Duplicate associations are prevented.
- [ ] Admin can remove an existing guardian relationship.
- [ ] Removing a relationship does not delete the Guardian or User record.
- [ ] Other student-guardian relationships remain unaffected.

### Security and Integrity

- [ ] Non-admin users cannot access administrative student management operations.
- [ ] Server-side authorization is enforced.
- [ ] Invalid or nonexistent student identifiers are handled safely.
- [ ] Database constraints are respected.
- [ ] Existing admission and enrollment workflows continue working.

## 9. Implementation Guidance

Before implementation:

1. Inspect the actual Prisma models and relations, especially StudentGuardian and Guardian.
2. Inspect existing Student-related files and the Section module as an architectural reference.
3. Identify existing reusable components, schemas, and services.
4. Verify existing routes and naming conventions before introducing new ones.
5. Identify any missing requirements or conflicts before making assumptions.

Implement this feature incrementally:

- Phase 1: Student directory.
- Phase 2: Student details page.
- Phase 3: Edit student information.
- Phase 4: Guardian relationship management.
- Phase 5: Enrollment overview and final integration/testing.

Do not implement unrelated portal features or modify the database schema without explicit approval.

---

**End of Feature Specification**
