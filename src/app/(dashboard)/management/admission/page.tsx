
import { requireAdmin } from "@/src/modules/auth/services/authorization.service";

import { admissionQuerySchema } from "@/src/modules/admission/schemas/admission-query.schema";

import {
  getAdminAdmissionsService,
  getAdminAdmissionSummaryService,
} from "@/src/modules/admission/services/admin-admission.service";

import AdminAdmissionList from "@/src/modules/admission/components/admin/admin-admission-list";

type PageProps = {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    search?: string;
    status?: string;
    classId?: string;
    sortBy?: string;
    sortOrder?: string;
  }>;
};

export default async function AdminAdmissionsPage({
  searchParams,
}: PageProps) {
  await requireAdmin();

  const params = await searchParams;

  const parsedQuery = admissionQuerySchema.safeParse(params);

  const query = parsedQuery.success
    ? parsedQuery.data
    : admissionQuerySchema.parse({});

  const [result, summary] = await Promise.all([
    getAdminAdmissionsService(query),
    getAdminAdmissionSummaryService(),
  ]);

  return (
    <AdminAdmissionList
      result={result}
      summary={summary}
      query={query}
    />
  );
}
