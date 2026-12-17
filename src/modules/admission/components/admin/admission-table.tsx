
import type { getAdminAdmissionsService } from "@/src/modules/admission/services/admin-admission.service";

import type { TableColumn } from "@/src/components/shared/TableColumn";
import Table from "@/src/components/shared/Table";
import AdmissionActions from "./admission-actions";


type AdmissionListItem = Awaited<
  ReturnType<typeof getAdminAdmissionsService>
>["data"][number];

type AdmissionTableProps = {
  applications: AdmissionListItem[];
};

const columns: TableColumn<AdmissionListItem>[] = [
  { header: "Student", accessor: "student" },
  { header: "Guardian", accessor: "guardian" },
  { header: "Requested Class", accessor: "class" },
  { header: "Submitted", accessor: "submittedAt" },
  { header: "Status", accessor: "status" },
  { header: "Actions", accessor: "actions", className: "text-right" },
];

function getStatusStyle(status: AdmissionListItem["status"]) {
  switch (status) {
    case "PENDING_REVIEW":
      return "bg-warning/10 text-warning";

    case "APPROVED_AWAITING_PAYMENT":
      return "bg-primary/10 text-primary";

    case "PAYMENT_COMPLETED":
      return "bg-success/10 text-success";

    case "REJECTED":
      return "bg-danger/10 text-danger";
  }
}

function getStatusLabel(status: AdmissionListItem["status"]) {
  switch (status) {
    case "PENDING_REVIEW":
      return "Pending Review";

    case "APPROVED_AWAITING_PAYMENT":
      return "Awaiting Payment";

    case "PAYMENT_COMPLETED":
      return "Payment Completed";

    case "REJECTED":
      return "Rejected";
  }
}

export default function AdmissionTable({
  applications,
}: AdmissionTableProps) {
  return (
    <Table
      columns={columns}
      data={applications}
      renderRow={(application) => {
        const studentName = [
          application.studentFirstName,
          application.studentLastName,
        ]
          .filter(Boolean)
          .join(" ");

        const guardianName = [
          application.guardianFirstName,
          application.guardianLastName,
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <tr key={application.id} className="hover:bg-muted/50">
            {/* Student */}
            <td className="px-5 py-4">
              <p className="whitespace-nowrap text-sm font-medium text-foreground">
                {studentName}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                ID: {application.id.slice(0, 8).toUpperCase()}
              </p>
            </td>

            {/* Guardian */}
            <td className="px-5 py-4">
              <p className="whitespace-nowrap text-sm text-foreground">
                {guardianName}
              </p>

              <p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">
                {application.guardianPhone}
              </p>
            </td>

            {/* Requested class */}
            <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
              {application.requestedClass.name}
            </td>

            {/* Submission date */}
            <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
              {new Date(application.submittedAt).toLocaleDateString(
                "en-GB",
                {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                },
              )}
            </td>

            {/* Status */}
            <td className="px-5 py-4">
              <span
                className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${getStatusStyle(
                  application.status,
                )}`}
              >
                {getStatusLabel(application.status)}
              </span>
            </td>

            {/* Actions */}
            <td className="px-4 py-3 text-right">
              <AdmissionActions applicationId={application.id} />
            </td>
          </tr>
        );
      }}
    />
  );
}
