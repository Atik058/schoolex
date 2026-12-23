import Link from "next/link";
import { getTeachers } from "@/src/modules/teachers/repositories/teacher.repository";
import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import type { TableColumn } from "@/src/components/shared/TableColumn";
import Table from "@/src/components/shared/Table";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";
import TeacherActions from "./TeacherActions";

type TeacherRow = {
  id: string;
  employeeNo: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  joiningDate: Date | null;
};

export default function TeachersPage() {
  return (
    <PageContentBoundary variant="list">
      <TeachersContent />
    </PageContentBoundary>
  );
}

async function TeachersContent() {
  await requireAdmin();

  const teachers = await getTeachers();

  const columns: TableColumn<TeacherRow>[] = [
    { header: "Teacher", accessor: "name" },
    {
      header: "Employee No.",
      accessor: "employeeNo",
      className: "hidden md:table-cell",
    },
    { header: "Email", accessor: "email", className: "hidden md:table-cell" },
    { header: "Phone", accessor: "phone", className: "hidden lg:table-cell" },
    { header: "Status", accessor: "isActive" },
    { header: "Actions", accessor: "actions" },
  ];

  const renderRow = (teacher: TeacherRow) => (
    <tr
      key={teacher.id}
      className="group border-b border-slate-100 text-sm transition-colors last:border-0 hover:bg-slate-50/80"
    >
      <td className=" whitespace-nowrap px-5 py-4 text-slate-700">
        <div className="font-medium">
          {teacher.firstName} {teacher.lastName ?? ""}
        </div>
      </td>

      <td className="hidden  md:table-cell whitespace-nowrap px-5 py-4 text-slate-700">
        {teacher.employeeNo}
      </td>

      <td className="hidden  md:table-cell whitespace-nowrap px-5 py-4 text-slate-700">
        {teacher.email ?? "—"}
      </td>

      <td className="hidden  lg:table-cell whitespace-nowrap px-5 py-4 text-slate-700">
        {teacher.phone ?? "—"}
      </td>

      <td className=" whitespace-nowrap px-5 py-4 text-slate-700">
        {teacher.isActive ? "Active" : "Inactive"}
      </td>

      <td className="px-5 py-4">
        <TeacherActions teacherId={teacher.id} isActive={teacher.isActive} />
      </td>
    </tr>
  );

  return (
    <div className="space-y-6 p-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Teachers</h1>

        <Link
          href="/management/teachers/create"
          className="rounded-md bg-secondary px-4 py-2 text-sm text-white"
        >
          Create teacher
        </Link>
      </div>

      <Table columns={columns} data={teachers} renderRow={renderRow} />
    </div>
  );
}
