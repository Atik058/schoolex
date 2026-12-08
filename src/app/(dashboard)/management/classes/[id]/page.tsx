import { notFound } from "next/navigation";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";

import {
  getAdminClassDetails,
  getAdminAvailableSubjects,
} from "@/src/modules/classes/services/admin-class.service";

import AdminClassDetails from "@/src/modules/classes/components/admin/admin-class-details";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export default async function ClassDetailsPage({ params }: Props) {
  await requireAdmin();

  const { id } = await params;

  const result = await getAdminClassDetails(id);

  if (!result) {
    notFound();
  }

  const availableSubjectsResult = await getAdminAvailableSubjects(id);

  return (
    <AdminClassDetails
      result={result}
      availableSubjects={availableSubjectsResult.subjects}
    />
  );
}