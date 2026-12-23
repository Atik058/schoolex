import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import {
  getStudentDirectoryOptionsService,
  getStudentDirectoryService,
} from "@/src/modules/students/services/student.service";
import { studentQuerySchema } from "@/src/modules/students/schemas/student.schema";
import StudentDirectory from "@/src/modules/students/components/admin/student-directory";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function StudentsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="list">
      <StudentsContent {...props} />
    </PageContentBoundary>
  );
}

async function StudentsContent({ searchParams }: PageProps) {
  await requireAdmin();

  const params = await searchParams;
  const parsed = studentQuerySchema.safeParse(params);
  const query = parsed.success ? parsed.data : studentQuerySchema.parse({});
  const options = await getStudentDirectoryOptionsService();
  const activeYear = options.academicYears.find((year) => year.isActive);
  const requestedYearExists = options.academicYears.some(
    (year) => year.id === query.academicYearId,
  );
  const selectedAcademicYearId =
    (requestedYearExists ? query.academicYearId : undefined) ?? activeYear?.id;
  const hasValidYearContext =
    requestedYearExists || !query.academicYearId;

  const effectiveQuery = studentQuerySchema.parse({
    ...query,
    academicYearId: selectedAcademicYearId,
    classId:
      hasValidYearContext && selectedAcademicYearId
        ? query.classId
        : undefined,
    sectionId:
      hasValidYearContext && selectedAcademicYearId
        ? query.sectionId
        : undefined,
  });

  const result = await getStudentDirectoryService(effectiveQuery);

  return (
    <StudentDirectory
      result={result}
      query={effectiveQuery}
      options={options}
      selectedAcademicYearId={selectedAcademicYearId ?? ""}
    />
  );
}
