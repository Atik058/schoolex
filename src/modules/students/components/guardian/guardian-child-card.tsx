import Link from "next/link";
import { GraduationCap, UserRound } from "lucide-react";

import type { GuardianStudentListItem } from "../../repositories/student.repository";
import StudentPhoto from "../admin/student-photo";

type GuardianChildCardProps = {
  student: GuardianStudentListItem & { photoUrl: string | null };
  activeAcademicYearName: string;
};

export default function GuardianChildCard({
  student,
  activeAcademicYearName,
}: GuardianChildCardProps) {
  const fullName = [student.firstName, student.lastName]
    .filter(Boolean)
    .join(" ");
  const enrollment = student.enrollments[0];

  return (
    <article className="rounded-card border border-border bg-surface p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <StudentPhoto
          src={student.photoUrl}
          name={fullName}
          size="large"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-foreground">{fullName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Admission No. {student.admissionNo}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4">
        <div className="flex items-start gap-2">
          <GraduationCap
            size={16}
            className="mt-0.5 shrink-0 text-primary"
          />
          <div>
            <p className="text-xs text-muted-foreground">Class</p>
            <p className="text-sm font-medium text-foreground">
              {enrollment?.section.class.name ?? "Not enrolled"}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <UserRound
            size={16}
            className="mt-0.5 shrink-0 text-primary"
          />
          <div>
            <p className="text-xs text-muted-foreground">Section</p>
            <p className="text-sm font-medium text-foreground">
              {enrollment?.section.name ?? "—"}
            </p>
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {activeAcademicYearName}
      </p>

      <Link
        href={`/dashboard/guardian/children/${student.id}`}
        className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
      >
        View student details
      </Link>
    </article>
  );
}
