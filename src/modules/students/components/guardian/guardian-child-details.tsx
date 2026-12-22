import Link from "next/link";
import { ArrowLeft, UserRound } from "lucide-react";

import StudentPhoto from "../admin/student-photo";
import GuardianEnrollmentHistory from "./guardian-enrollment-history";
import GuardianInformation from "./guardian-information";
import {
  DetailItem,
  formatGuardianDate,
  SectionHeading,
} from "./guardian-detail-primitives";

type GuardianChildDetailsProps = {
  student: {
    id: string;
    admissionNo: string;
    firstName: string;
    lastName: string | null;
    dateOfBirth: Date | null;
    gender: "MALE" | "FEMALE" | "OTHER" | null;
    phone: string | null;
    presentAddress: string;
    permanentAddress: string | null;
    admissionDate: Date | null;
    guardians: Parameters<typeof GuardianInformation>[0]["guardians"];
    enrollments: Parameters<typeof GuardianEnrollmentHistory>[0]["enrollments"];
  };
  activeAcademicYear: {
    id: string;
    name: string;
  };
  photoUrl: string | null;
};

export default function GuardianChildDetails({
  student,
  activeAcademicYear,
  photoUrl,
}: GuardianChildDetailsProps) {
  const fullName = [student.firstName, student.lastName]
    .filter(Boolean)
    .join(" ");
  const currentEnrollment = student.enrollments.find(
    (enrollment) => enrollment.academicYear.id === activeAcademicYear.id,
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/guardian/children"
          className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"
        >
          <ArrowLeft size={16} />
          Back to My Children
        </Link>
        <h1 className="text-2xl font-semibold text-foreground">{fullName}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Admission No. {student.admissionNo}
        </p>
      </div>

      <section className="flex flex-col gap-5 rounded-card border border-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center">
        <StudentPhoto src={photoUrl} name={fullName} size="large" />
        <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DetailItem label="Admission Number" value={student.admissionNo} />
          <DetailItem
            label="Academic Year"
            value={currentEnrollment ? activeAcademicYear.name : "Not enrolled"}
          />
          <DetailItem
            label="Class and Section"
            value={
              currentEnrollment
                ? `${currentEnrollment.section.class.name} - ${currentEnrollment.section.name}`
                : "Not enrolled"
            }
          />
        </div>
      </section>

      {currentEnrollment && (
        <div className="flex justify-end">
          <Link
            href={`/dashboard/guardian/attendance/${student.id}?academicYearId=${encodeURIComponent(activeAcademicYear.id)}`}
            className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted"
          >
            View Attendance
          </Link>
        </div>
      )}

      <section className="rounded-card border border-border bg-surface shadow-sm">
        <SectionHeading icon={UserRound} title="Personal Information" />
        <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
          <DetailItem label="First Name" value={student.firstName} />
          <DetailItem label="Last Name" value={student.lastName} />
          <DetailItem
            label="Date of Birth"
            value={formatGuardianDate(student.dateOfBirth)}
          />
          <DetailItem label="Gender" value={student.gender} />
          <DetailItem label="Phone Number" value={student.phone} />
          <DetailItem label="Admission Number" value={student.admissionNo} />
          <DetailItem
            label="Admission Date"
            value={formatGuardianDate(student.admissionDate)}
          />
          <DetailItem label="Present Address" value={student.presentAddress} />
          <DetailItem
            label="Permanent Address"
            value={student.permanentAddress}
          />
        </div>
      </section>

      <GuardianInformation guardians={student.guardians} />
      <GuardianEnrollmentHistory
        activeAcademicYear={activeAcademicYear}
        enrollments={student.enrollments}
      />
    </div>
  );
}
