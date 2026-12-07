
import { notFound, redirect } from "next/navigation";

import { getCurrentUser } from "@/src/modules/auth/services/auth.service";
import {
  getAdminSectionById,
  SectionServiceError,
} from "@/src/modules/section/services/section.service";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function SectionDetailsPage({
  params,
}: PageProps) {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  if (user.role !== "ADMIN") {
    redirect("/unauthorized");
  }

  const { id } = await params;

  let section;

  try {
    section = await getAdminSectionById(id);
  } catch (error) {
    if (
      error instanceof SectionServiceError &&
      error.code === "SECTION_NOT_FOUND"
    ) {
      notFound();
    }

    throw error;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Section Details
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Basic information about this section.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">Section Name</p>
            <p className="mt-1 font-medium text-foreground">
              {section.name}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Class</p>
            <p className="mt-1 font-medium text-foreground">
              {section.class.name}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Capacity</p>
            <p className="mt-1 font-medium text-foreground">
              {section.capacity ?? "Unlimited"}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Created At</p>
            <p className="mt-1 font-medium text-foreground">
              {new Date(section.createdAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
