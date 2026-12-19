import { CalendarDays, GraduationCap } from "lucide-react";

import {
  DetailItem,
  formatGuardianDate,
  SectionHeading,
} from "./guardian-detail-primitives";

type Enrollment = {
  id: string;
  enrolledAt: Date;
  academicYear: {
    id: string;
    name: string;
    isActive: boolean;
  };
  section: {
    name: string;
    class: { name: string };
  };
};

type GuardianEnrollmentHistoryProps = {
  activeAcademicYear: {
    id: string;
    name: string;
  };
  enrollments: Enrollment[];
};

export default function GuardianEnrollmentHistory({
  activeAcademicYear,
  enrollments,
}: GuardianEnrollmentHistoryProps) {
  const currentEnrollment = enrollments.find(
    (enrollment) => enrollment.academicYear.id === activeAcademicYear.id,
  );

  return (
    <>
      <section className="rounded-card border border-border bg-surface shadow-sm">
        <SectionHeading icon={GraduationCap} title="Current Enrollment" />
        {currentEnrollment ? (
          <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
            <DetailItem
              label="Academic Year"
              value={activeAcademicYear.name}
            />
            <DetailItem
              label="Class"
              value={currentEnrollment.section.class.name}
            />
            <DetailItem
              label="Section"
              value={currentEnrollment.section.name}
            />
            <DetailItem
              label="Enrollment Date"
              value={formatGuardianDate(currentEnrollment.enrolledAt)}
            />
          </div>
        ) : (
          <p className="px-5 py-6 text-sm text-muted-foreground">
            No current enrollment is available for this student.
          </p>
        )}
      </section>

      <section className="rounded-card border border-border bg-surface shadow-sm">
        <SectionHeading icon={CalendarDays} title="Enrollment History" />
        {enrollments.length > 0 ? (
          <div className="divide-y divide-border">
            {enrollments.map((enrollment) => (
              <div
                key={enrollment.id}
                className="grid gap-2 px-5 py-4 sm:grid-cols-4 sm:items-center"
              >
                <p className="font-medium text-foreground">
                  {enrollment.academicYear.name}
                  {enrollment.academicYear.isActive && (
                    <span className="ml-2 rounded-full bg-success/10 px-2 py-1 text-xs text-success">
                      Current
                    </span>
                  )}
                </p>
                <p className="text-sm text-foreground">
                  {enrollment.section.class.name}
                </p>
                <p className="text-sm text-foreground">
                  Section {enrollment.section.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  Enrolled {formatGuardianDate(enrollment.enrolledAt)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="px-5 py-6 text-sm text-muted-foreground">
            This student has no enrollment records.
          </p>
        )}
      </section>
    </>
  );
}
