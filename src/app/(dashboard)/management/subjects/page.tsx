
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/src/modules/auth/services/auth.service";
import { subjectQuerySchema } from "@/src/modules/subject/schemas/subject.schema";
import { getSubjectsForUser } from "@/src/modules/subject/services/subjects-for-user.service";
import AdminSubjectList from "@/src/modules/subject/components/admin/admin-subject-list";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";


type PageProps = {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    search?: string;
    sortBy?: string;
    sortOrder?: string;
  }>;
};

export default function SubjectsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="list">
      <SubjectsContent {...props} />
    </PageContentBoundary>
  );
}

async function SubjectsContent({ searchParams }: PageProps) {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  const params = await searchParams;

  const parsedQuery = subjectQuerySchema.safeParse(params);

  const query = parsedQuery.success
    ? parsedQuery.data
    : subjectQuerySchema.parse({});

  const data = await getSubjectsForUser(user, query);

  switch (data.role) {
    case "ADMIN":
      return (
        <AdminSubjectList
          result={data.result}
          summary={data.summary}
          query={query}
        />
      );

    default:
      redirect("/unauthorized");
  }
}
