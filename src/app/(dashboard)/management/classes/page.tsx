
import { redirect } from "next/navigation";

// import TeacherClassList from "@/src/features/classes/components/teacher-class-list";
// import StudentClassView from "@/src/features/classes/components/student-class-view";
import { getCurrentUser } from "@/src/modules/auth/services/auth.service";
import { getClassesForUser } from "@/src/modules/classes/services/get-classes-for-user.service";
import AdminClassList from "@/src/modules/classes/components/admin/admin-class-list";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type Props = {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    search?: string;
    sort?: string;
  }>;
};

export default function ClassesPage(props: Props) {
  return (
    <PageContentBoundary variant="list">
      <ClassesContent {...props} />
    </PageContentBoundary>
  );
}

async function ClassesContent({ searchParams }: Props) {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  const query = await searchParams;

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));

  const params = {
    page,
    limit,
    search: query.search?.trim() || undefined,
    sortOrder: query.sort === "desc" ? "desc" as const : "asc" as const,
  };

  const result = await getClassesForUser(user, params);

 switch (result.role) {
  case "ADMIN":
    return <AdminClassList result={result.result} />;

  default:
    redirect("/unauthorized");
}
}
