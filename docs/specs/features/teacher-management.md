# Teacher Management — Remaining Development Specification

**Document:** `docs/specs/features/teacher-management.md`  
**Status:** Approved scope  
**Project:** Schoolex

## 1. Purpose

This document defines the remaining development requirements for the Admin Teacher Management and Teacher Portal features.

Teacher creation and the Admin Teacher List page are already implemented. These existing features are outside the implementation scope of this document.

Refer to the existing `AGENTS.md`, `docs/specs/SRS.md`, and `docs/specs/TECHNICAL_SPEC.md` for global product requirements, architecture, coding conventions, and technical constraints. Do not duplicate those specifications here.

---

## 2. Admin Portal

### A1. Admin Teacher Details Page

Implement a details page for an individual teacher.

Display the following information when supported by the existing database schema:

**Personal Information**
- Full name
- Employee/Teacher ID, if available
- Email
- Phone number
- Gender, if supported by the existing schema
- Date of birth, if supported by the existing schema
- Address, if supported by the existing schema

**Account Information**
- Login email
- Account status (active/inactive)
- Associated account role

**Professional Information**
- Display available professional information supported by the existing schema.

**Teaching Assignment Overview**
- Assigned academic years
- Classes
- Sections
- Subjects

Requirements:
- Assignment information must be read-only.
- Retrieve assignments from the existing assignment records.
- Do not implement assignment creation, editing, or deletion here.
- Do not assume fields exist without checking the actual Prisma schema.
- The current Teacher schema has one generic `address` field and does not have gender, date of birth, or separate present/permanent addresses. Display the generic address as-is and omit unsupported fields; do not add schema fields in this phase.

### A2. Admin Edit Teacher

Allow an administrator to edit an existing teacher's profile.

Editable fields:
- First name
- Last name
- Phone number
- Address
- Joining date, as professional information supported by the existing schema

Requirements:
- Do not include teacher photo upload or photo editing. Teacher profiles currently do not have photos.
- Preserve the existing Teacher ID.
- Preserve existing database relationships.
- Do not modify teaching assignments through this form.
- Keep login account management separate from profile editing.
- Do not change login email or credentials through this feature.
- With the current schema, the profile form may edit first name, last name, phone, generic address, and joining date. Do not add gender, date of birth, or separate address fields in this phase. Employee number, email, and account status are not editable in this form.

### A3. Admin Delete/Deactivate Teacher and Account Management

Implement teacher deactivation and reactivation instead of permanent deletion.

Requirements:
- Allow an administrator to deactivate a teacher.
- Allow an administrator to reactivate a previously deactivated teacher.
- Deactivation must prevent access to Schoolex application functionality. Clerk sign-in may still succeed; server-side application authorization must reject the inactive Schoolex account.
- Reactivation must restore access to Schoolex application functionality.
- Preserve the Teacher record and associated historical academic records.
- Do not permanently delete teacher records through the normal Admin interface.
- Display the teacher's active/inactive status in the Admin Teacher List.
- Account activation/deactivation must be handled within this feature. Do not create a separate A5 feature.

Implementation considerations:
- Inspect the existing User model and Clerk integration before implementing account deactivation.
- Keep `User.isActive` and `Teacher.isActive` consistent. `User.isActive` controls Schoolex application access and `Teacher.isActive` supplies the Admin roster status.
- Clerk authentication remains enabled when a Schoolex account is deactivated; database-backed application authorization is the approved behavior for this feature.
- Preserve historical records and assignment relationships.

### A4. Admin Teacher Assignment Overview

Display a teacher's teaching assignments on the Admin Teacher Details page.

Information:
- Academic year
- Class
- Section
- Subject

Requirements:
- Display current and historical assignments when supported by existing records.
- Keep this information read-only.
- Assignment creation, editing, and removal remain responsibilities of the Class/Section module.
- Do not duplicate assignment management functionality in Teacher Management.

---

## 3. Teacher Portal

### T1. Teacher Dashboard

Replace the existing placeholder dashboard with a useful teaching overview.

**Welcome Section**
- Display the authenticated teacher's name.
- Show a welcome message.

**Assigned Classes and Sections Summary**
- Show the number of assigned classes and sections.
- Display a summary of assignments for the active academic year.

**Assigned Subjects Summary**
- Show the assigned subjects.
- Display the number of assigned subjects.

**Teaching Assignments**
- Display class, section, and subject information for the active academic year.

**Sidebar Navigation**

Update the existing `sidebar.jsx` to handle Teacher navigation separately, following the existing role-specific navigation approach used for Admin and Guardian.

Teacher sidebar links:

1. My Profile
2. My Teaching Assignments
3. My Students
4. Class Routine
5. Attendance
6. Exams & Results
7. Academic Calendar
8. Announcements

Requirements:
- Do not mix Teacher navigation items with Admin or Guardian navigation items.
- Follow the existing sidebar component conventions.
- Navigation links must point to the appropriate Teacher Portal routes.
- The corresponding placeholder pages described in this document must be accessible.

**Future Integration**
The dashboard should be structured so that attendance, examination, and result summaries can be integrated when their respective modules are developed.

Do not implement those academic operations as part of the Teacher Dashboard.

### T2. Teacher My Profile

Implement a read-only profile page for the authenticated teacher.

Display available information:
- Personal information
- Professional information
- Account information, including login email and account status

Requirements:
- Teachers can view only their own profiles.
- Teachers cannot edit their profiles.
- Profile editing remains an Admin responsibility.
- Do not include photo functionality.
- Do not trust client-supplied teacher IDs to determine profile ownership.

### T3. Teacher My Teaching Assignments

Implement a read-only page showing the authenticated teacher's teaching assignments.

Display:
- Academic year
- Class
- Section
- Subject

Requirements:
- Default to the currently active academic year.
- Allow teachers to select another academic year to view historical assignments.
- Retrieve assignments belonging only to the authenticated teacher.
- Teachers cannot create, edit, or remove assignments.
- Do not allow access to another teacher's assignments by manipulating URL parameters.

### T4. Teacher My Students

Allow teachers to view students enrolled in their assigned sections.

**Student List**
- Display students from the teacher's assigned sections.
- Default to the active academic year.
- Allow filtering by class and section.
- Display student photo if an existing supported photo source is available.
- Display student name.
- Display admission number.
- Display class and section.

**Student Details**
Provide a read-only student details page containing:
- Basic personal information
- Guardian information
- Enrollment information

Requirements:
- Teachers may access only students enrolled in their assigned sections for the relevant academic year.
- Enforce access restrictions on the server.
- Do not rely on client-side filtering for authorization.
- Do not allow access to unrelated students by changing a student ID in the URL.
- Do not implement student editing or guardian relationship management here.

**Future Integration**

Attendance, examinations, and results may be added to the student details page when their respective modules are developed. Their actual functionality is outside the current T4 implementation scope.

### T5. Teacher Academic Overview

Create the following Teacher Portal pages:

- Class Routine
- Exams & Results
- Academic Calendar

The Teacher-facing workflows are not implemented yet. Prisma models exist for timetable, examinations, marks, and results, but this phase intentionally uses placeholders rather than live data. The Academic Calendar has no existing model.

**Initial Implementation**
- Create the page structure and navigation.
- Display clearly identified placeholder content or placeholder data.
- Do not present fabricated schedules, examination records, results, or calendar events as real school information.
- Do not introduce unnecessary database models or business logic for placeholder functionality.

**Future Integration**

When the respective modules are developed, extend these pages to retrieve and display actual school data relevant to the authenticated teacher.

The actual management of these records remains within their respective modules.

### T6. Teacher Announcements

Implement a read-only announcements page for teachers.

Requirements:
- Display school-wide announcements.
- Display announcements relevant to the teacher's assigned classes or sections.
- Show announcement title.
- Show announcement content.
- Show publication date.
- Display attachments when supported by the existing announcement functionality.
- Allow teachers to open and read announcement details.
- Teachers cannot create, edit, or delete announcements.

Announcement creation and management remain responsibilities of the Announcements module.

### T7. Teacher Attendance Placeholder

Create an Attendance page accessible through the Teacher sidebar.

The Teacher-facing attendance workflow is not implemented yet. The Prisma Attendance model exists, but this phase intentionally adds no attendance operations.

**Initial Implementation**
- Create the Teacher Attendance route and page structure.
- Display clearly identified placeholder content.
- Do not implement attendance marking, editing, submission, or attendance reports.
- Do not create unnecessary attendance database models or business logic.

**Future Integration**

When the Attendance module is developed, extend this page to integrate the teacher's attendance-related functionality according to the Attendance module's specifications.

---

## 4. Scope Boundaries

The following responsibilities remain outside this Teacher Management implementation:

| Functionality | Responsible Module |
|---|---|
| Teacher creation and initial account creation | Existing Teacher Management |
| Teacher assignment creation/editing/removal | Class/Section |
| Student admission | Admission |
| Student enrollment | Enrollment |
| Student attendance operations | Attendance |
| Examination management | Examination |
| Marks entry and result processing | Marks/Results |
| Class routine management | Class Routine |
| Academic calendar management | Academic Calendar |
| Announcement creation and management | Announcements |

Teacher Portal pages may display or integrate information from these modules, but must not duplicate their management responsibilities.

---

## 5. Implementation Constraints

1. Inspect the actual Prisma schema and existing implementation before making changes.
2. Reuse existing models, relationships, services, repositories, authentication utilities, and UI components wherever appropriate.
3. Do not introduce schema changes without identifying a genuine requirement and explaining why existing models cannot support it.
4. Follow the existing Section module architecture and coding conventions.
5. Enforce authentication and record-level authorization on the server.
6. Keep Teacher access scoped to the authenticated teacher and their associated records.
7. Do not implement features that belong to other modules.
8. Keep placeholder pages clearly distinguishable from functional pages.
9. Do not modify already working Teacher creation and Teacher List functionality unless required for integration.
10. Before implementation, inspect the project and identify dependencies, existing routes, and missing requirements. Ask for clarification when a product or technical decision cannot be determined from the existing specifications or code.
11. Do not modify the Prisma schema in this phase. Use only fields supported by the existing schema and omit unsupported teacher profile fields.

---

## 6. Approved Implementation Plan

Implement the remaining scope in these reviewable phases:

1. **Access and data foundations:** Add server-side role checks for Admin teacher-management routes and resolve Teacher Portal data from the authenticated user's linked Teacher record. Keep all Teacher reads scoped to that record and its authorized assignments.
2. **Admin teacher management:** Implement the details and profile-edit pages using existing schema fields, including the read-only assignment overview. Replace the no-op delete affordance with deactivation/reactivation; preserve records and relationships, and keep `User.isActive` and `Teacher.isActive` consistent. Inactive users may authenticate with Clerk but must be denied Schoolex application access.
3. **Teacher dashboard, profile, and assignments:** Replace the dashboard placeholder, add the read-only profile, and provide current/historical assignment views with the active academic year selected by default.
4. **Teacher students:** Add assigned-section student lists and read-only student details, enforcing section/year access on the server. Reuse the existing student-photo source and signed-URL pattern where available.
5. **Teacher navigation and remaining pages:** Add the specified role-specific sidebar links, read-only announcements for school-wide and assigned-section audiences, and the explicitly requested placeholder pages. Do not implement attendance, exam/result, or timetable operations in this phase.
6. **Verification:** Run focused checks and validate Admin-only mutations, Teacher record ownership, assignment/year filtering, student enrollment authorization, account-status handling, and placeholder labeling.

The current Prisma schema is the approved data boundary for this plan. No schema migration is included.