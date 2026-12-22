import Link from "next/link";

import EmptyState from "@/src/components/shared/feedback/empty-state";
import StudentPhoto from "@/src/modules/students/components/admin/student-photo";
import { createAdmissionSignedUrl } from "@/src/lib/supabase/storage";
import type { TeacherStudentEnrollment } from "../../repositories/teacher-student.repository";

export default async function TeacherStudentList({
  students,
  academicYearId,
}: {
  students: TeacherStudentEnrollment[];
  academicYearId: string | null;
}) {
  const rows = await Promise.all(
    students.map(async (enrollment) => {
      const student = enrollment.student;
      const photoPath =
        student.admissionApplication?.documents[0]?.storagePath ?? null;
      let photoUrl: string | null = null;

      if (photoPath) {
        try {
          photoUrl = await createAdmissionSignedUrl(photoPath);
        } catch (error) {
          console.error("[teacherStudentPhoto]", error);
        }
      }

      return { enrollment, photoUrl };
    }),
  );

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No students found"
        description="No students are enrolled in your assigned sections for this academic year."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            <th className="px-5 py-3 font-medium">Student</th>
            <th className="px-5 py-3 font-medium">Admission number</th>
            <th className="px-5 py-3 font-medium">Class</th>
            <th className="px-5 py-3 font-medium">Section</th>
            <th className="px-5 py-3 font-medium">Details</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ enrollment, photoUrl }) => {
            const student = enrollment.student;
            const fullName = [student.firstName, student.lastName]
              .filter(Boolean)
              .join(" ");
            const detailHref = academicYearId
              ? `/dashboard/teacher/students/${student.id}?academicYearId=${encodeURIComponent(academicYearId)}`
              : `/dashboard/teacher/students/${student.id}`;

            return (
              <tr
                key={enrollment.id}
                className="border-b border-border last:border-0 hover:bg-muted/40"
              >
                <td className="px-5 py-4">
                  <Link
                    href={detailHref}
                    className="flex min-w-48 items-center gap-3 hover:text-primary"
                  >
                    <StudentPhoto
                      src={photoUrl}
                      name={fullName}
                      size="small"
                    />
                    <span className="font-medium">{fullName}</span>
                  </Link>
                </td>
                <td className="whitespace-nowrap px-5 py-4">
                  {student.admissionNo}
                </td>
                <td className="whitespace-nowrap px-5 py-4">
                  {enrollment.section.class.name}
                </td>
                <td className="whitespace-nowrap px-5 py-4">
                  {enrollment.section.name}
                </td>
                <td className="px-5 py-4">
                  <Link
                    href={detailHref}
                    className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    View
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
