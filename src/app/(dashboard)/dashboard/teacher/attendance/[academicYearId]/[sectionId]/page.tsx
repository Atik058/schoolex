import Link from "next/link";
import { notFound } from "next/navigation";

import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import {
  AttendanceServiceError,
  getTeacherAttendanceMarkingPageService,
  getLocalSchoolDate,
} from "@/src/modules/attendance/services/attendance.service";
import TeacherAttendanceMarkingForm from "@/src/modules/attendance/components/teacher/teacher-attendance-marking-form";
import SubmittedAttendanceView from "@/src/modules/attendance/components/teacher/submitted-attendance-view";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  params: Promise<{ academicYearId: string; sectionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function TeacherAttendanceMarkingPage(props: PageProps) {
  return (
    <PageContentBoundary variant="form">
      <TeacherAttendanceMarkingContent {...props} />
    </PageContentBoundary>
  );
}

async function TeacherAttendanceMarkingContent({
  params,
  searchParams,
}: PageProps) {
  const user = await requireTeacher();
  const { academicYearId, sectionId } = await params;
  const query = await searchParams;
  const dateParam =
    typeof query.date === "string" ? query.date : getLocalSchoolDate();

  let data;

  try {
    data = await getTeacherAttendanceMarkingPageService(
      user.teacher.id,
      academicYearId,
      sectionId,
      dateParam,
    );
  } catch (error) {
    if (
      error instanceof AttendanceServiceError &&
      (
        error.code === "TEACHER_NOT_AUTHORIZED" ||
        error.code === "ROSTER_UNAVAILABLE"
      )
    ) {
      notFound();
    }

    throw error;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-page-heading font-semibold text-foreground">
            Daily attendance
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Attendance date: {data.date}
          </p>
        </div>
        <Link
          href={`/dashboard/teacher/attendance?academicYearId=${encodeURIComponent(academicYearId)}&date=${encodeURIComponent(data.date)}`}
          className="text-sm font-medium text-muted-foreground hover:text-primary"
        >
          Back to attendance
        </Link>
      </div>

      {data.submission ? (
        <SubmittedAttendanceView
          submission={data.submission}
          attendanceDate={data.date}
        />
      ) : (
        <TeacherAttendanceMarkingForm
          academicYearId={academicYearId}
          sectionId={sectionId}
          attendanceDate={data.date}
          roster={data.roster}
        />
      )}
    </div>
  );
}
