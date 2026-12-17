
import type { AdminSubjectListItem } from "../../repositories/subject.repository";
import type { TableColumn } from "@/src/components/shared/TableColumn";

import Table from "@/src/components/shared/Table";
import SubjectActions from "./subject-actions";

const columns: TableColumn<AdminSubjectListItem>[] = [
  { header: "Subject", accessor: "name" },
  { header: "Code", accessor: "code" },
  { header: "Created", accessor: "createdAt" },
  { header: "Actions", accessor: "actions", className: "text-right" },
];

type SubjectTableProps = {
  subjects: AdminSubjectListItem[];
};

export default function SubjectTable({ subjects }: SubjectTableProps) {
  return (
    <Table
      columns={columns}
      data={subjects}
      renderRow={(subject) => (
        <tr key={subject.id} className="hover:bg-muted/50">
          <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-foreground">
            {subject.name}
          </td>

          <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
            {subject.code}
          </td>

          <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
            {new Date(subject.createdAt).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </td>

          <td className="px-4 py-3 text-right">
            <SubjectActions
              subject={{
                id: subject.id,
                name: subject.name,
                code: subject.code,
              }}
            />
          </td>
        </tr>
      )}
    />
  );
}
