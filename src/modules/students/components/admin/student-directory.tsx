import { createAdmissionSignedUrl } from "@/src/lib/supabase/storage";
import Pagination from "@/src/components/shared/data-table/pagination";
import EmptyState from "@/src/components/shared/feedback/empty-state";

import type { StudentQueryInput } from "../../schemas/student.schema";
import type { getStudentDirectoryService, getStudentDirectoryOptionsService } from "../../services/student.service";
import StudentFilters from "./student-filters";
import StudentTable from "./student-table";

type StudentDirectoryProps = {
  result: Awaited<ReturnType<typeof getStudentDirectoryService>>;
  query: StudentQueryInput;
  options: Awaited<ReturnType<typeof getStudentDirectoryOptionsService>>;
  selectedAcademicYearId: string;
};

export default async function StudentDirectory({
  result,
  query,
  options,
  selectedAcademicYearId,
}: StudentDirectoryProps) {
  const students = await Promise.all(
    result.data.map(async (student) => {
      const photoPath =
        student.admissionApplication?.documents[0]?.storagePath ?? null;
      let photoUrl: string | null = null;

      if (photoPath) {
        try {
          photoUrl = await createAdmissionSignedUrl(photoPath);
        } catch (error) {
          console.error("[studentDirectoryPhoto]", error);
        }
      }

      return { ...student, photoUrl };
    }),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Students
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Search and manage official student records.
        </p>
      </div>

      <StudentFilters
        search={query.search ?? ""}
        academicYearId={selectedAcademicYearId}
        classId={query.classId ?? ""}
        sectionId={query.sectionId ?? ""}
        sortBy={query.sortBy}
        sortOrder={query.sortOrder}
        limit={query.limit}
        options={options}
      />

      {students.length > 0 ? (
        <>
          <StudentTable
            students={students}
            academicYearSelected={Boolean(selectedAcademicYearId)}
          />
          <Pagination pagination={result.pagination} />
        </>
      ) : (
        <EmptyState
          title="No students found"
          description="Try changing your search or filters."
        />
      )}
    </div>
  );
}
