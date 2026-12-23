import { redirect } from "next/navigation";

import { getCurrentUser } from "@/src/modules/auth/services/auth.service";

import { sectionQuerySchema } from "@/src/modules/section/schemas/section.schema";
import { getSectionsForUser } from "@/src/modules/section/services/get-section-for-user";
import AdminSectionList from "@/src/modules/section/components/admin/admin-section-list";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    search?: string;
    classId?: string;
    sortOrder?: string;
  }>;
};

export default function SectionsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="list">
      <SectionsContent {...props} />
    </PageContentBoundary>
  );
}

async function SectionsContent({ searchParams }: PageProps) {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  const params = await searchParams;

  const parsedQuery = sectionQuerySchema.safeParse(params);

  const query = parsedQuery.success
    ? parsedQuery.data
    : sectionQuerySchema.parse({});

  const data = await getSectionsForUser(user, query);

  switch (data.role) {
    case "ADMIN":
      return (
        <AdminSectionList
          result={data.result}
          summary={data.summary}
          query={query}
        />
      );

    default:
      redirect("/unauthorized");
  }
}
