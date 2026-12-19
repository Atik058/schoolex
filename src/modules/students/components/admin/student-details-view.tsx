import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  GraduationCap,
  UserRound,
} from "lucide-react";

import type { getStudentDetailsService } from "../../services/student.service";
import GuardianManager from "./guardian-manager";
import StudentPhoto from "./student-photo";

type Student = Awaited<ReturnType<typeof getStudentDetailsService>>;

type StudentDetailsViewProps = {
  student: Student;
  photoUrl: string | null;
};

function formatDate(date: Date | null | undefined) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>
      <p className="break-words text-sm font-medium text-foreground">
        {value || "—"}
      </p>
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  title,
}: {
  icon: typeof UserRound;
  title: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-border px-5 py-4">
      <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon size={18} />
      </div>
      <h2 className="font-semibold text-foreground">{title}</h2>
    </div>
  );
}

export default function StudentDetailsView({
  student,
  photoUrl,
}: StudentDetailsViewProps) {
  const fullName = [student.firstName, student.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/management/students"
            className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"
          >
            <ArrowLeft size={16} />
            Back to Students
          </Link>
          <h1 className="text-2xl font-semibold text-foreground">{fullName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Admission No. {student.admissionNo}
          </p>
        </div>
        <Link
          href={`/management/students/${student.id}/edit`}
          className="inline-flex w-fit items-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
        >
          Edit personal information
        </Link>
      </div>

      <section className="flex flex-col gap-5 rounded-card border border-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center">
        <StudentPhoto src={photoUrl} name={fullName} size="large" />
        <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DetailItem label="Admission Number" value={student.admissionNo} />
          <DetailItem label="Admission Date" value={formatDate(student.admissionDate)} />
          <DetailItem label="Gender" value={student.gender} />
        </div>
      </section>

      <section className="rounded-card border border-border bg-surface shadow-sm">
        <SectionHeading icon={UserRound} title="Personal Information" />
        <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
          <DetailItem label="First Name" value={student.firstName} />
          <DetailItem label="Last Name" value={student.lastName} />
          <DetailItem label="Date of Birth" value={formatDate(student.dateOfBirth)} />
          <DetailItem label="Gender" value={student.gender} />
          <DetailItem label="Phone Number" value={student.phone} />
          <DetailItem label="Admission Number" value={student.admissionNo} />
          <div className="sm:col-span-2">
            <DetailItem label="Present Address" value={student.presentAddress} />
          </div>
          <div className="sm:col-span-2">
            <DetailItem label="Permanent Address" value={student.permanentAddress} />
          </div>
        </div>
      </section>

      <section className="rounded-card border border-border bg-surface shadow-sm">
        <SectionHeading icon={UserRound} title="Guardians" />
        <div className="p-5">
          <GuardianManager
            studentId={student.id}
            guardians={student.guardians}
          />
        </div>
      </section>

      <section className="rounded-card border border-border bg-surface shadow-sm">
        <SectionHeading icon={GraduationCap} title="Enrollment History" />
        <div className="divide-y divide-border">
          {student.enrollments.length > 0 ? (
            student.enrollments.map((enrollment) => (
              <div
                key={enrollment.id}
                className="grid gap-2 px-5 py-4 sm:grid-cols-4 sm:items-center"
              >
                <p className="font-medium text-foreground">
                  {enrollment.academicYear.name}
                  {enrollment.academicYear.isActive && (
                    <span className="ml-2 rounded-full bg-success/10 px-2 py-1 text-xs text-success">
                      Active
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
                  Enrolled {formatDate(enrollment.enrolledAt)}
                </p>
              </div>
            ))
          ) : (
            <p className="px-5 py-6 text-sm text-muted-foreground">
              This student has no enrollment records.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-card border border-border bg-surface shadow-sm">
        <SectionHeading icon={CalendarDays} title="Admission Information" />
        <div className="p-5">
          {student.admissionApplication ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Requested class: {student.admissionApplication.requestedClass.name}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Application submitted {formatDate(student.admissionApplication.submittedAt)}
                </p>
              </div>
              <Link
                href={`/management/admission/${student.admissionApplication.id}`}
                className="text-sm font-medium text-primary hover:underline"
              >
                View admission application
              </Link>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No admission application is associated with this student.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
