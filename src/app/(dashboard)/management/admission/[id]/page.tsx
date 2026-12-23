import { notFound } from "next/navigation";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import {
  AdminAdmissionServiceError,
  getAdminAdmissionDetailsService,
} from "@/src/modules/admission/services/admin-admission.service";
import { createAdmissionSignedUrl } from "@/src/lib/supabase/storage";
import AdminAdmissionDetails from "@/src/modules/admission/components/admin/admin-admission-details";
import { getInitialEnrollmentOptionsService } from "@/src/modules/enrollment/services/initial-enrollment-read.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";


type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function AdminAdmissionDetailsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="detail">
      <AdminAdmissionDetailsContent {...props} />
    </PageContentBoundary>
  );
}

async function AdminAdmissionDetailsContent({
  params,
}: PageProps) {
  await requireAdmin();

  const { id } = await params;

  let application;

  try {
    application = await getAdminAdmissionDetailsService(id);
  } catch (error) {
    if (
      error instanceof AdminAdmissionServiceError &&
      error.code === "APPLICATION_NOT_FOUND"
    ) {
      notFound();
    }

    throw error;
  }

  // Generate short-lived URLs on the server.
  // Never send private Supabase storage paths to the client.
  const enrollmentOptionsPromise =
    application.status === "PAYMENT_COMPLETED" && application.student
      ? getInitialEnrollmentOptionsService()
      : Promise.resolve(null);

  const [documents, enrollmentOptions] = await Promise.all([
    Promise.all(
      application.documents.map(async (document) => ({
        id: document.id,
        type: document.type,
        originalName: document.originalName,
        mimeType: document.mimeType,
        sizeBytes: document.sizeBytes,
        createdAt: document.createdAt,
        signedUrl: await createAdmissionSignedUrl(document.storagePath),
      })),
    ),
    enrollmentOptionsPromise,
  ]);

  const { documents: _documents, ...applicationDetails } = application;

  return (
    <AdminAdmissionDetails
      application={applicationDetails}
      documents={documents}
      enrollmentOptions={enrollmentOptions}
    />
  );
}