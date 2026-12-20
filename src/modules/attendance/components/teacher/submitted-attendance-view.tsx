type SubmittedAttendance = {
  id: string;
  submittedAt: Date;
  submittedBy: {
    firstName: string;
    lastName: string | null;
    employeeNo: string;
  };
  attendance: Array<{
    id: string;
    status: "PRESENT" | "ABSENT";
    enrollment: {
      student: {
        admissionNo: string;
        firstName: string;
        lastName: string | null;
      };
    };
  }>;
};

export default function SubmittedAttendanceView({
  submission,
  attendanceDate,
}: {
  submission: SubmittedAttendance;
  attendanceDate: string;
}) {
  const presentCount = submission.attendance.filter(
    (entry) => entry.status === "PRESENT",
  ).length;
  const absentCount = submission.attendance.length - presentCount;
  const submitterName = [
    submission.submittedBy.firstName,
    submission.submittedBy.lastName,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Present</p>
          <p className="mt-1 text-2xl font-semibold text-success">{presentCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Absent</p>
          <p className="mt-1 text-2xl font-semibold text-danger">{absentCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Submission</p>
          <p className="mt-1 text-sm font-medium">
            {submission.submittedAt.toLocaleString()}
          </p>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Submitted for {attendanceDate} by {submitterName} (
        {submission.submittedBy.employeeNo}). Attendance is read-only.
      </p>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th className="px-5 py-3 font-medium">Student</th>
              <th className="px-5 py-3 font-medium">Admission number</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {submission.attendance.map((entry) => {
              const student = entry.enrollment.student;
              const name = [student.firstName, student.lastName]
                .filter(Boolean)
                .join(" ");

              return (
                <tr
                  key={entry.id}
                  className="border-b border-border last:border-0"
                >
                  <td className="px-5 py-4 font-medium">{name}</td>
                  <td className="px-5 py-4">{student.admissionNo}</td>
                  <td className="px-5 py-4">
                    <span
                      className={
                        entry.status === "PRESENT"
                          ? "font-medium text-success"
                          : "font-medium text-danger"
                      }
                    >
                      {entry.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
