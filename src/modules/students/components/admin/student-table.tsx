import Link from "next/link";

import type { StudentDirectoryItem } from "../../repositories/student.repository";
import type { TableColumn } from "@/src/components/shared/TableColumn";
import Table from "@/src/components/shared/Table";
import StudentPhoto from "./student-photo";

type StudentRow = StudentDirectoryItem & { photoUrl: string | null };

const columns: TableColumn<StudentRow>[] = [
  { header: "Admission No.", accessor: "admissionNo" },
  { header: "Student Name", accessor: "student" },
  { header: "Gender", accessor: "gender" },
  { header: "Class", accessor: "class" },
  { header: "Section", accessor: "section" },
  { header: "Admission Date", accessor: "admissionDate" },
  { header: "Actions", accessor: "actions", className: "text-right" },
];

function displayDate(date: Date | null) {
  return date
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(date)
    : "—";
}

type StudentTableProps = {
  students: StudentRow[];
  academicYearSelected: boolean;
};

export default function StudentTable({
  students,
  academicYearSelected,
}: StudentTableProps) {
  return (
    <Table
      columns={columns}
      data={students}
      renderRow={(student) => {
        const enrollment = student.enrollments[0];
        const fullName = [student.firstName, student.lastName]
          .filter(Boolean)
          .join(" ");

        return (
          <tr key={student.id} className="hover:bg-muted/50">
            <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-foreground">
              {student.admissionNo}
            </td>
            <td className="px-5 py-4">
              <Link
                href={`/management/students/${student.id}`}
                className="flex min-w-48 items-center gap-3 hover:text-primary"
              >
                <StudentPhoto src={student.photoUrl} name={fullName} size="small" />
                <span className="font-medium">{fullName}</span>
              </Link>
            </td>
            <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
              {student.gender ?? "—"}
            </td>
            <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
              {academicYearSelected
                ? enrollment?.section.class.name ?? "Not enrolled"
                : "Select a year"}
            </td>
            <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
              {academicYearSelected
                ? enrollment?.section.name ?? "—"
                : "—"}
            </td>
            <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
              {displayDate(student.admissionDate)}
            </td>
            <td className="px-4 py-3 text-right">
              <Link
                href={`/management/students/${student.id}`}
                className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
              >
                View
              </Link>
            </td>
          </tr>
        );
      }}
    />
  );
}
