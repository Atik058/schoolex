
import Link from "next/link";

import type { AdminSectionListItem } from "../../repositories/section.repository";
import type { TableColumn } from "@/src/components/shared/TableColumn";
import Table from "@/src/components/shared/Table";

const columns: TableColumn<AdminSectionListItem>[] = [
  { header: "Section", accessor: "name" },
  { header: "Class", accessor: "class" },
  { header: "Students", accessor: "students" },
  { header: "Capacity", accessor: "capacity" },
  { header: "Created", accessor: "createdAt" },
  { header: "Actions", accessor: "actions", className: "text-right" },
];

type SectionTableProps = {
  sections: AdminSectionListItem[];
};

export default function SectionTable({ sections }: SectionTableProps) {
  return (
    <Table
      columns={columns}
      data={sections}
      renderRow={(section) => (
        <tr key={section.id} className="hover:bg-muted/50">
          <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-foreground">
            {section.name}
          </td>

          <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
            {section.class.name}
          </td>

          <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
            {section._count.enrollments.toLocaleString()}
          </td>

          <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
            {section.capacity ?? "Unlimited"}
          </td>

          <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
            {new Date(section.createdAt).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </td>

          <td className="whitespace-nowrap px-5 py-4 text-right">
            <Link
              href={`/management/section/${section.id}/edit`}
              className="inline-flex items-center rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
            >
              Edit
            </Link>
          </td>
        </tr>
      )}
    />
  );
}