import Link from "next/link";

import AssignSubjectButton from "./assign-subject-button";

import type {
  AvailableSubject,
  findAdminClassDetails,
} from "../../repositories/class.repository";

import type { AdminClassDetails } from "../../repositories/class.repository";
import RemoveClassSubjectButton from "./remove-class-subject-button";

type Props = {
  result: NonNullable<
    Awaited<
      ReturnType<
        typeof import("../../repositories/class.repository").findAdminClassDetails
      >
    >
  >;
  availableSubjects: AvailableSubject[];
};

export default function AdminClassDetails({
  result,
  availableSubjects,
}: Props) {
  const { class: classItem, academicYear } = result;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/management/classes"
            className="text-sm text-muted-foreground hover:text-primary"
          >
            ← Back to Classes
          </Link>

          <h1 className="mt-3 text-2xl font-semibold text-foreground">
            {classItem.name}
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Class details and academic configuration.
          </p>
        </div>

        <Link
          href="/management/section/create"
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
        >
          Create Section
        </Link>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard title="Class Order" value={String(classItem.sortOrder)} />

        <SummaryCard
          title="Total Sections"
          value={String(classItem.sections.length)}
        />

        <SummaryCard
          title="Assigned Subjects"
          value={String(classItem.classSubjects.length)}
        />
      </div>

      {/* Sections */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Sections</h2>

          <p className="text-sm text-muted-foreground">
            Sections belonging to {classItem.name}.
          </p>
        </div>

        {classItem.sections.length === 0 ? (
          <EmptyMessage message="No sections have been created for this class." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {classItem.sections.map((section) => (
              <div
                key={section.id}
                className="rounded-xl border border-border bg-surface p-4"
              >
                <h3 className="font-medium text-foreground">
                  Section {section.name}
                </h3>

                <p className="mt-2 text-sm text-muted-foreground">
                  Capacity: {section.capacity ?? "Not specified"}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Subjects */}
      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Assigned Subjects
            </h2>

            <p className="text-sm text-muted-foreground">
              {academicYear
                ? `Subjects assigned for academic year ${academicYear.name}.`
                : "No active academic year is currently configured."}
            </p>
          </div>

          {academicYear && (
            <AssignSubjectButton
              classId={classItem.id}
              subjects={availableSubjects}
            />
          )}
        </div>

        {!academicYear ? (
          <EmptyMessage message="Activate an academic year before managing class subjects." />
        ) : classItem.classSubjects.length === 0 ? (
          <EmptyMessage message="No subjects have been assigned to this class for the active academic year." />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-secondary">
                  <tr>
                    <th className="px-4 py-3 font-medium text-foreground">
                      Subject Name
                    </th>

                    <th className="px-4 py-3 font-medium text-foreground">
                      Subject Code
                    </th>

                    <th className="px-4 py-3 font-medium text-foreground">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {classItem.classSubjects.map((assignment) => (
                    <tr
                      key={assignment.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-4 py-3 font-medium text-foreground">
                        {assignment.subject.name}
                      </td>

                      <td className="px-4 py-3 text-muted-foreground">
                        {assignment.subject.code}
                      </td>

                      <td className="px-4 py-3">
                        <RemoveClassSubjectButton
                          classId={classItem.id}
                          classSubjectId={assignment.id}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <p className="text-sm text-muted-foreground">{title}</p>

      <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
    </div>
  );
}

function EmptyMessage({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
