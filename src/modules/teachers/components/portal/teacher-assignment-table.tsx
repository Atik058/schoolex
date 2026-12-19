import type { TeacherTeachingAssignment } from "../../repositories/teacher.repository";

export default function TeacherAssignmentTable({
  assignments,
}: {
  assignments: TeacherTeachingAssignment[];
}) {
  if (assignments.length === 0) {
    return (
      <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
        No teaching assignments are recorded for this academic year.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-left text-sm">
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            <th className="px-3 py-3 font-medium">Academic year</th>
            <th className="px-3 py-3 font-medium">Class</th>
            <th className="px-3 py-3 font-medium">Section</th>
            <th className="px-3 py-3 font-medium">Subject</th>
          </tr>
        </thead>
        <tbody>
          {assignments.map((assignment) => (
            <tr
              key={assignment.id}
              className="border-b border-border last:border-0"
            >
              <td className="px-3 py-3">
                {assignment.classSubject.academicYear.name}
                {assignment.classSubject.academicYear.isActive && (
                  <span className="ml-2 text-xs text-primary">Active</span>
                )}
              </td>
              <td className="px-3 py-3">
                {assignment.section.class.name}
              </td>
              <td className="px-3 py-3">{assignment.section.name}</td>
              <td className="px-3 py-3">
                {assignment.classSubject.subject.name}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
