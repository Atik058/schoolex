import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  FileText,
  GraduationCap,
  UserRound,
  XCircle,
} from "lucide-react";

import type { ElementType, ReactNode } from "react";
import { getAdminAdmissionDetailsService } from "@/src/modules/admission/services/admin-admission.service";
import type { getInitialEnrollmentOptionsService } from "@/src/modules/enrollment/services/initial-enrollment-read.service";
import InitialStudentEnrollmentControl from "@/src/modules/enrollment/components/admin/initial-student-enrollment-control";
import { getAdminPaymentAttentionState } from "@/src/modules/payment/services/admin-payment.utils";
import AdminPaymentActions from "./admin-payment-actions";
import AdmissionReviewForm from "./admission-review-form";

type ApplicationDetails = Awaited<
  ReturnType<typeof getAdminAdmissionDetailsService>
>;

type AdmissionDocumentView = {
  id: string;
  type: "STUDENT_PHOTO" | "SUPPORTING_DOCUMENT";
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
  signedUrl: string;
};

type EnrollmentOptions = Awaited<
  ReturnType<typeof getInitialEnrollmentOptionsService>
>;

type AdminAdmissionDetailsProps = {
  application: Omit<ApplicationDetails, "documents">;
  documents: AdmissionDocumentView[];
  enrollmentOptions: EnrollmentOptions | null;
};

function formatDate(date: Date | null | undefined) {
  if (!date) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function formatDateOnly(date: Date | null | undefined) {
  if (!date) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

function formatFileSize(sizeBytes: number) {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) {
    return `${(sizeBytes / 1024).toFixed(1)} KB`;
  }

  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFullName(firstName: string, lastName?: string | null) {
  return [firstName, lastName].filter(Boolean).join(" ");
}

function getStatusDetails(status: string) {
  switch (status) {
    case "PENDING_REVIEW":
      return {
        label: "Pending Review",
        className: "bg-warning/10 text-warning",
        icon: Clock3,
      };

    case "APPROVED_AWAITING_PAYMENT":
      return {
        label: "Awaiting Payment",
        className: "bg-primary/10 text-primary",
        icon: Clock3,
      };

    case "PAYMENT_COMPLETED":
      return {
        label: "Payment Completed",
        className: "bg-success/10 text-success",
        icon: CheckCircle2,
      };

    case "REJECTED":
      return {
        label: "Rejected",
        className: "bg-danger/10 text-danger",
        icon: XCircle,
      };

    default:
      return {
        label: status,
        className: "bg-muted text-muted-foreground",
        icon: Clock3,
      };
  }
}

function DetailSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: ElementType;
  children: ReactNode;
}) {
  return (
    <section className="rounded-card border border-border bg-surface shadow-sm">
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon size={18} />
        </div>

        <h2 className="font-semibold text-foreground">{title}</h2>
      </div>

      <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>
      <div className="break-words text-sm font-medium text-foreground">
        {value || "—"}
      </div>
    </div>
  );
}

function getPaymentStatusBadgeClass(status: string) {
  switch (status) {
    case "PAID":
    case "REFUNDED":
      return "bg-success/10 text-success";
    case "REFUND_PENDING":
      return "bg-warning/10 text-warning";
    case "FAILED":
    case "CANCELLED":
    case "EXPIRED":
      return "bg-danger/10 text-danger";
    case "INITIATED":
      return "bg-primary/10 text-primary";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export default function AdminAdmissionDetails({
  application,
  documents,
  enrollmentOptions,
}: AdminAdmissionDetailsProps) {
  const status = getStatusDetails(application.status);
  const StatusIcon = status.icon;

  const studentName = getFullName(
    application.studentFirstName,
    application.studentLastName,
  );

  const guardianName = getFullName(
    application.guardianFirstName,
    application.guardianLastName,
  );

  const photo = documents.find((document) => document.type === "STUDENT_PHOTO");

  const supportingDocuments = documents.filter(
    (document) => document.type === "SUPPORTING_DOCUMENT",
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/management/admission"
            className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-primary"
          >
            <ArrowLeft size={16} />
            Back to Admission Applications
          </Link>

          <h1 className="text-2xl font-semibold text-foreground">
            Admission Application
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Application ID: {application.id}
          </p>
        </div>

        <div
          className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-2 text-sm font-medium ${status.className}`}
        >
          <StatusIcon size={16} />
          {status.label}
        </div>
      </div>

      {/* Application overview */}
      <section className="grid gap-4 rounded-card border border-border bg-surface p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs text-muted-foreground">Requested Class</p>
          <p className="mt-1 font-semibold text-foreground">
            {application.requestedClass.name}
          </p>
        </div>

        <div>
          <p className="text-xs text-muted-foreground">Submitted At</p>
          <p className="mt-1 text-sm font-medium text-foreground">
            {formatDate(application.submittedAt)}
          </p>
        </div>

        <div>
          <p className="text-xs text-muted-foreground">Admission Fee</p>
          <p className="mt-1 font-semibold text-foreground">
            {application.currency} {Number(application.admissionFee).toFixed(2)}
          </p>
        </div>

        <div>
          <p className="text-xs text-muted-foreground">Applicant Email</p>
          <p className="mt-1 break-all text-sm font-medium text-foreground">
            {application.applicantEmail || "—"}
          </p>
        </div>
      </section>

      {/* Student information */}
      <DetailSection title="Student Information" icon={GraduationCap}>
        <DetailItem label="First Name" value={application.studentFirstName} />
        <DetailItem label="Last Name" value={application.studentLastName} />
        <DetailItem
          label="Date of Birth"
          value={formatDateOnly(application.dateOfBirth)}
        />
        <DetailItem label="Gender" value={application.gender} />
        <DetailItem label="Phone Number" value={application.studentPhone} />
        <DetailItem
          label="Requested Class"
          value={application.requestedClass.name}
        />
        <DetailItem
          label="Previous School"
          value={application.previousSchool}
        />
        <DetailItem label="Previous Class" value={application.previousClass} />

        <div className="sm:col-span-2">
          <DetailItem
            label="Present Address"
            value={application.presentAddress}
          />
        </div>

        <div className="sm:col-span-2">
          <DetailItem
            label="Permanent Address"
            value={application.permanentAddress}
          />
        </div>
      </DetailSection>

      {/* Guardian information */}
      <DetailSection title="Guardian Information" icon={UserRound}>
        <DetailItem label="Guardian Name" value={guardianName} />
        <DetailItem label="Relationship" value={application.relationship} />
        <DetailItem label="Phone Number" value={application.guardianPhone} />
        <DetailItem label="Occupation" value={application.guardianOccupation} />

        <div className="sm:col-span-2">
          <DetailItem
            label="Guardian Address"
            value={application.guardianAddress}
          />
        </div>
      </DetailSection>

      {/* Documents */}
      <section className="rounded-card border border-border bg-surface shadow-sm">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText size={18} />
          </div>

          <div>
            <h2 className="font-semibold text-foreground">
              Submitted Documents
            </h2>
            <p className="text-xs text-muted-foreground">
              Open a document to view or download it.
            </p>
          </div>
        </div>

        <div className="space-y-5 p-5">
          {photo && (
            <div>
              <p className="mb-3 text-sm font-medium text-foreground">
                Student Photo
              </p>

              <a
                href={photo.signedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-fit items-center gap-3 rounded-lg border border-border p-3 transition hover:bg-muted"
              >
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileText size={20} />
                </div>

                <div>
                  <p className="text-sm font-medium text-foreground">
                    {photo.originalName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(photo.sizeBytes)}
                  </p>
                </div>
              </a>
            </div>
          )}

          <div>
            <p className="mb-3 text-sm font-medium text-foreground">
              Supporting Documents
            </p>

            {supportingDocuments.length > 0 ? (
              <div className="space-y-2">
                {supportingDocuments.map((document) => (
                  <a
                    key={document.id}
                    href={document.signedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 transition hover:bg-muted"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <FileText size={20} />
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {document.originalName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {document.mimeType} ·{" "}
                          {formatFileSize(document.sizeBytes)}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 text-xs font-medium text-primary">
                      View
                    </span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No supporting documents found.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Review history */}
      <DetailSection title="Review Information" icon={CalendarDays}>
        <DetailItem
          label="Reviewed By"
          value={application.reviewedBy?.username}
        />
        <DetailItem
          label="Reviewed At"
          value={formatDate(application.reviewedAt)}
        />
        <DetailItem
          label="Approved At"
          value={formatDate(application.approvedAt)}
        />
        <DetailItem
          label="Rejected At"
          value={formatDate(application.rejectedAt)}
        />

        {application.rejectionReason && (
          <div className="sm:col-span-2">
            <DetailItem
              label="Rejection Reason"
              value={application.rejectionReason}
            />
          </div>
        )}

        {application.adminNotes && (
          <div className="sm:col-span-2">
            <DetailItem label="Admin Notes" value={application.adminNotes} />
          </div>
        )}
      </DetailSection>

      {/* Payment information */}
      <section className="rounded-card border border-border bg-surface shadow-sm">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CreditCard size={18} />
          </div>

          <div>
            <h2 className="font-semibold text-foreground">Payments</h2>
            <p className="text-xs text-muted-foreground">
              Admission fee attempts, gateway references, and manual resolution
              actions.
            </p>
          </div>
        </div>

        <div className="space-y-5 p-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <DetailItem
              label="Admission Fee"
              value={`${application.currency} ${Number(application.admissionFee).toFixed(2)}`}
            />
            <DetailItem
              label="Payment Completed At"
              value={formatDate(application.paidAt)}
            />
          </div>

          {application.payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No payment attempts recorded yet.
            </p>
          ) : (
            <div className="space-y-4">
              {application.payments.map((payment) => {
                const attention = getAdminPaymentAttentionState(
                  payment,
                  application.status,
                );
                const amountText = Number(payment.amount).toFixed(2);

                return (
                  <div
                    key={payment.id}
                    className={`rounded-lg border p-4 ${
                      attention.needsAttention
                        ? "border-warning/50 bg-warning/5"
                        : "border-border bg-background/50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${getPaymentStatusBadgeClass(payment.status)}`}
                        >
                          {payment.status}
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">
                          {payment.gateway}
                        </span>
                        <span className="text-sm font-semibold text-foreground">
                          {payment.currency} {amountText}
                        </span>
                      </div>

                      {attention.attentionLabel && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                            attention.needsAttention
                              ? "bg-warning/15 text-warning"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <AlertTriangle size={12} />
                          {attention.attentionLabel}
                        </span>
                      )}
                    </div>

                    <div className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                      <DetailItem
                        label="Created At"
                        value={formatDate(payment.createdAt)}
                      />
                      <DetailItem
                        label="Initiated At"
                        value={formatDate(payment.initiatedAt)}
                      />
                      <DetailItem
                        label="Paid At"
                        value={formatDate(payment.paidAt)}
                      />
                      <DetailItem
                        label="Checkout Expires At"
                        value={formatDate(payment.checkoutExpiresAt)}
                      />
                      <DetailItem
                        label="Checkout Creation State"
                        value={payment.checkoutCreationState}
                      />
                      <DetailItem
                        label="Transaction Ref (tran_id)"
                        value={payment.providerReference}
                      />
                      <DetailItem
                        label="Session ID"
                        value={payment.providerSessionId}
                      />
                      <DetailItem
                        label="Validation ID (val_id)"
                        value={payment.validationId}
                      />
                      <DetailItem
                        label="Bank Tran ID"
                        value={payment.bankTranId}
                      />
                      <DetailItem
                        label="Provider Transaction ID"
                        value={payment.providerTransactionId}
                      />
                      <DetailItem
                        label="Response Code"
                        value={payment.providerResponseCode}
                      />
                      {(payment.refundReference ||
                        payment.refundAmount !== null ||
                        payment.refundedAt) && (
                        <>
                          <DetailItem
                            label="Refund Reference"
                            value={payment.refundReference}
                          />
                          <DetailItem
                            label="Refund Amount"
                            value={
                              payment.refundAmount !== null
                                ? `${payment.currency} ${Number(payment.refundAmount).toFixed(2)}`
                                : null
                            }
                          />
                          <DetailItem
                            label="Refunded At"
                            value={formatDate(payment.refundedAt)}
                          />
                        </>
                      )}
                    </div>

                    {payment.checkoutLastError && (
                      <div className="mt-3 rounded-md border border-border bg-surface px-3 py-2">
                        <p className="text-xs font-medium text-muted-foreground">
                          Notes / Audit Trail
                        </p>
                        <p className="mt-1 whitespace-pre-line break-words text-xs text-foreground">
                          {payment.checkoutLastError}
                        </p>
                      </div>
                    )}

                    <AdminPaymentActions
                      applicationId={application.id}
                      paymentId={payment.id}
                      currency={payment.currency}
                      defaultRefundAmount={amountText}
                      canReverify={attention.canReverify}
                      canResolveRefund={attention.canResolveRefund}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {application.status === "PAYMENT_COMPLETED" && (
        <section className="rounded-card border border-border bg-surface p-5 shadow-sm">
          <h2 className="font-semibold text-foreground">Student Enrollment</h2>

          {!application.student ? (
            <p role="alert" className="mt-2 text-sm text-danger">
              The official Student record is missing. Enrollment is unavailable
              until the admission record is recovered.
            </p>
          ) : (
            <>
              {application.student.enrollments.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  This student has no enrollment records yet.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {application.student.enrollments.map((enrollment) => (
                    <div
                      key={enrollment.id}
                      className="rounded-lg border border-border p-3"
                    >
                      <p className="font-medium text-foreground">
                        {enrollment.academicYear.name}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {enrollment.section.class.name} · Section{" "}
                        {enrollment.section.name}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Enrolled {formatDate(enrollment.enrolledAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {enrollmentOptions && (
                <InitialStudentEnrollmentControl
                  applicationId={application.id}
                  requestedClassId={application.requestedClass.id}
                  academicYears={enrollmentOptions.academicYears}
                  classes={enrollmentOptions.classes}
                  defaultAcademicYearId={
                    enrollmentOptions.defaultAcademicYearId
                  }
                  enrolledAcademicYearIds={application.student.enrollments.map(
                    (enrollment) => enrollment.academicYear.id,
                  )}
                />
              )}
            </>
          )}
        </section>
      )}

      {/* Review action */}
      {application.status === "PENDING_REVIEW" && (
        <section className="rounded-card border border-border bg-surface p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="font-semibold text-foreground">
              Review Application
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Approve this application to allow the applicant to proceed to
              admission fee payment, or reject it with a reason.
            </p>
          </div>
          <AdmissionReviewForm applicationId={application.id} />
        </section>
      )}
    </div>
  );
}
