import Link from "next/link";
import { notFound } from "next/navigation";

import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import StudentPhoto from "@/src/modules/students/components/admin/student-photo";
import { createAdmissionSignedUrl } from "@/src/lib/supabase/storage";
import { teacherAssignmentsQuerySchema } from "@/src/modules/teachers/schemas/teacher-portal.schema";
import { getTeacherStudentDetailsService } from "@/src/modules/teachers/services/teacher-student.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function formatDate(value: Date | null) {
  return value
    ? value.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
}

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words font-medium text-foreground">
        {value || "—"}
      </dd>
    </div>
  );
}

export default function TeacherStudentDetailsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="detail">
      <TeacherStudentDetailsContent {...props} />
    </PageContentBoundary>
  );
}

async function TeacherStudentDetailsContent({
  params,
  searchParams,
}: PageProps) {
  const user = await requireTeacher();
  const [{ studentId }, rawSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const parsedQuery = teacherAssignmentsQuerySchema.safeParse(rawSearchParams);
  const requestedAcademicYearId = parsedQuery.success
    ? parsedQuery.data.academicYearId
    : undefined;
  const details = await getTeacherStudentDetailsService(
    user.teacher.id,
    studentId,
    requestedAcademicYearId,
  );

  if (!details.selectedAcademicYear) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 rounded-xl border border-border bg-surface p-6">
        <h1 className="text-page-heading font-semibold text-foreground">
          Student details unavailable
        </h1>
        <p className="text-sm text-muted-foreground">
          {details.message || "Select an academic year with your teaching assignments."}
        </p>
        <Link
          href="/dashboard/teacher/students"
          className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Return to My Students
        </Link>
      </div>
    );
  }

  if (!details.student) {
    notFound();
  }

  const student = details.student;
  const fullName = [student.firstName, student.lastName]
    .filter(Boolean)
    .join(" ");
  const photoPath =
    student.admissionApplication?.documents[0]?.storagePath ?? null;
  let photoUrl: string | null = null;

  if (photoPath) {
    try {
      photoUrl = await createAdmissionSignedUrl(photoPath);
    } catch (error) {
      console.error("[teacherStudentDetailsPhoto]", error);
    }
  }

  const enrollment = student.enrollments[0];
  const backHref = `/dashboard/teacher/students?academicYearId=${encodeURIComponent(details.selectedAcademicYear.id)}`;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={backHref}
          className="text-sm text-muted-foreground hover:text-primary"
        >
          ← Back to My Students
        </Link>
        <h1 className="mt-3 text-page-heading font-semibold text-foreground">
          {fullName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Admission number {student.admissionNo}
        </p>
      </div>

      <section className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center">
        <StudentPhoto src={photoUrl} name={fullName} size="large" />
        <dl className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DetailField
            label="Admission number"
            value={student.admissionNo}
          />
          <DetailField label="Gender" value={student.gender} />
          <DetailField
            label="Admission date"
            value={formatDate(student.admissionDate)}
          />
        </dl>
      </section>

      <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <h2 className="font-semibold text-foreground">Personal information</h2>
        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
          <DetailField label="First name" value={student.firstName} />
          <DetailField label="Last name" value={student.lastName} />
          <DetailField
            label="Date of birth"
            value={formatDate(student.dateOfBirth)}
          />
          <DetailField label="Gender" value={student.gender} />
          <DetailField label="Phone number" value={student.phone} />
          <div className="sm:col-span-2">
            <DetailField label="Present address" value={student.presentAddress} />
          </div>
          <div className="sm:col-span-2">
            <DetailField
              label="Permanent address"
              value={student.permanentAddress}
            />
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <h2 className="font-semibold text-foreground">Guardian information</h2>
        {student.guardians.length > 0 ? (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {student.guardians.map((relationship) => {
              const guardian = relationship.guardian;
              const guardianName = [guardian.firstName, guardian.lastName]
                .filter(Boolean)
                .join(" ");

              return (
                <article
                  key={relationship.guardianId}
                  className="rounded-lg border border-border p-4"
                >
                  <h3 className="font-medium text-foreground">
                    {guardianName}
                  </h3>
                  <dl className="mt-4 grid gap-3">
                    <DetailField
                      label="Relationship"
                      value={relationship.relationship}
                    />
                    <DetailField label="Phone number" value={guardian.phone} />
                    <DetailField label="Email" value={guardian.email} />
                    <p className="text-xs text-muted-foreground">
                      {[
                        relationship.isPrimary ? "Primary guardian" : null,
                        relationship.isEmergencyContact
                          ? "Emergency contact"
                          : null,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Guardian"}
                    </p>
                  </dl>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            No guardian information is recorded for this student.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <h2 className="font-semibold text-foreground">
          Enrollment information
        </h2>
        {enrollment ? (
          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            <DetailField
              label="Academic year"
              value={enrollment.academicYear.name}
            />
            <DetailField label="Class" value={enrollment.section.class.name} />
            <DetailField label="Section" value={enrollment.section.name} />
            <DetailField
              label="Enrolled date"
              value={formatDate(enrollment.enrolledAt)}
            />
          </dl>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            No enrollment is recorded for the selected academic year.
          </p>
        )}
      </section>
    </div>
  );
}
