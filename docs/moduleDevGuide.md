# Schoolex — Recommended Module Implementation Order

## Overview

Schoolex modules should be implemented in dependency order rather than simply following the management sidebar.

Several modules depend on records created by other modules. For example, students need an academic year, class, and section before they can be enrolled. Teachers need class-subject configurations before they can be assigned to teach.

The following implementation order is based on the current Prisma schema and the planned Clerk authentication system.

## Phase 1: Foundation

### 1. User Account Provisioning

Build the shared account-provisioning workflow before implementing teacher, student, and guardian account creation.

Responsibilities:
- Create Clerk invitations.
- Store invitation records and statuses.
- Handle Clerk webhooks.
- Create Schoolex `User` records.
- Connect users to their corresponding profiles.
- Assign roles using trusted server-side data.
- Support invitation acceptance, expiration, and resend.

All Schoolex users—including administrators, teachers, students, and guardians—must have a login account.

This should be a shared service rather than duplicated logic in each module.

## Phase 2: Academic Structure

### 2. Academic Year

Create and manage academic years.

Examples:
- 2026
- 2027
- 2026–2027

Academic years are required by enrollment, class-subject configuration, examinations, and promotion.

### 3. Classes

Create school classes or grades.

Examples:
- Grade 1
- Grade 2
- Grade 3

### 4. Sections

Create sections within each class.

Examples:
- Grade 1 — A
- Grade 1 — B
- Grade 2 — A

Sections are used for student enrollment, teacher assignments, timetables, attendance, and announcements.

### 5. Subjects

Create the school's subject catalog.

Examples:
- Mathematics
- English
- Science
- Social Studies

## Phase 3: User Profiles

### 6. Teachers

Create teacher profiles and send Clerk invitations.

Teacher information may include:
- Employee number
- Name
- Contact information
- Address
- Joining date
- Login email

Use teacher creation as the first complete test of the account-provisioning workflow.

### 7. Class Subjects

Configure which subjects are taught in each class for a particular academic year.

This connects:
- Academic Year
- Class
- Subject

### 8. Students and Enrollment

Create student profiles, send Clerk invitations, and enroll students in an academic year and section.

Student information may include:
- Admission number
- Name
- Demographic information
- Contact information
- Admission date
- Academic year
- Class and section

Student profile creation and enrollment should be handled as one coordinated workflow.

### 9. Guardians

Create guardian profiles, send Clerk invitations, and connect guardians to students using the `StudentGuardian` model.

A guardian may be linked to multiple students.

## Phase 4: Teaching and Academic Operations

| Order | Module | Dependencies |
|---:|---|---|
| 10 | Teacher Assignment | Teacher, ClassSubject, Section |
| 11 | Periods | School timetable configuration |
| 12 | Timetable | Section, TeacherAssignment, Period |
| 13 | Attendance | Enrollment |
| 14 | Examinations | AcademicYear, Class, Subject |
| 15 | Student Marks | Enrollment, ExaminationSubject |
| 16 | Annual Results | Student marks |
| 17 | Promotion | Annual results, AcademicYear |
| 18 | Announcements | User, Section, roles |

## First Development Milestone

The first end-to-end milestone should be:

1. Admin creates an academic year.
2. Admin creates classes and sections.
3. Admin creates a teacher profile.
4. Schoolex sends a Clerk invitation.
5. Teacher accepts the invitation.
6. Schoolex creates and connects the `User` record.
7. Teacher signs in and receives the `TEACHER` role.

Once this workflow is reliable, student admission and guardian account creation can reuse the same account-provisioning service.

## Architectural Principle

Build reusable infrastructure once and reuse it across modules.

- Repositories handle Prisma database queries.
- Services handle business logic and orchestration.
- Zod schemas validate incoming data.
- Server Actions provide secure application entry points.
- Clerk handles authentication.
- PostgreSQL remains the source of truth for Schoolex roles and school records.

Every sensitive Server Action must independently authenticate the user, check permissions, and validate its input.

This implementation order reduces dependency problems and provides a clear path from foundational school records to full academic operations.