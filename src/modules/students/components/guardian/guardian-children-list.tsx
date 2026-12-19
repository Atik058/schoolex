import EmptyState from "@/src/components/shared/feedback/empty-state";

import type { GuardianStudentListItem } from "../../repositories/student.repository";
import GuardianChildCard from "./guardian-child-card";

type GuardianChildrenListProps = {
  students: (GuardianStudentListItem & { photoUrl: string | null })[];
  activeAcademicYearName: string;
};

export default function GuardianChildrenList({
  students,
  activeAcademicYearName,
}: GuardianChildrenListProps) {
  if (students.length === 0) {
    return (
      <EmptyState
        title="No children associated"
        description="There are currently no students linked to your guardian account."
      />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {students.map((student) => (
        <GuardianChildCard
          key={student.id}
          student={student}
          activeAcademicYearName={activeAcademicYearName}
        />
      ))}
    </div>
  );
}
