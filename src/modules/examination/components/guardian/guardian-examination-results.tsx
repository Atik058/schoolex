import type { GuardianExaminationResult } from "../../services/examination.service";

type ExaminationGroup = {
  id: string;
  name: string;
  status: "OPEN" | "COMPLETED";
  startDate: Date | null;
  endDate: Date | null;
  className: string;
  sectionName: string;
  subjects: GuardianExaminationResult[];
};

type AcademicYearGroup = {
  id: string;
  name: string;
  examinations: ExaminationGroup[];
};

function groupResults(results: GuardianExaminationResult[]) {
  const years = new Map<
    string,
    {
      id: string;
      name: string;
      examinations: Map<string, ExaminationGroup>;
    }
  >();

  for (const result of results) {
    let year = years.get(result.academicYear.id);

    if (!year) {
      year = {
        id: result.academicYear.id,
        name: result.academicYear.name,
        examinations: new Map(),
      };
      years.set(result.academicYear.id, year);
    }

    const existingExamination = year.examinations.get(result.examination.id);
    const examination: ExaminationGroup =
      existingExamination ??
      {
        id: result.examination.id,
        name: result.examination.name,
        status: result.examination.status,
        startDate: result.examination.startDate,
        endDate: result.examination.endDate,
        className: result.section.class.name,
        sectionName: result.section.name,
        subjects: [],
      };

    if (!existingExamination) {
      year.examinations.set(result.examination.id, examination);
    }

    examination.subjects.push(result);
  }

  return [...years.values()].map(
    (year): AcademicYearGroup => ({
      id: year.id,
      name: year.name,
      examinations: [...year.examinations.values()],
    }),
  );
}

function formatDate(date: Date | null) {
  if (!date) return null;

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatOutcome(result: GuardianExaminationResult) {
  switch (result.outcome) {
    case "PERCENTAGE":
      return result.percentage === null
        ? "Percentage unavailable"
        : `${result.percentage.toFixed(2)}%`;
    case "ABSENT":
      return "Absent";
    case "EXEMPT":
      return "Exempt";
    case "NOT_ENTERED":
      return "Not entered";
  }
}

export default function GuardianExaminationResults({
  results,
}: {
  results: GuardianExaminationResult[];
}) {
  const academicYears = groupResults(results);

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          Examination Results
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Subject outcomes as saved. Incomplete outcomes are shown as Not
          entered.
        </p>
      </div>

      {academicYears.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center">
          <h3 className="font-medium text-foreground">
            No examination results available
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Outcomes will appear here after an examination is opened for mark
            entry.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {academicYears.map((year) => (
            <section key={year.id} className="space-y-3">
              <h3 className="font-semibold text-foreground">{year.name}</h3>
              <div className="space-y-3">
                {year.examinations.map((examination) => {
                  const startDate = formatDate(examination.startDate);
                  const endDate = formatDate(examination.endDate);
                  const dates = [startDate, endDate]
                    .filter(Boolean)
                    .join(" – ");
                  const statusPresentation =
                    examination.status === "COMPLETED"
                      ? {
                          label: "Completed",
                          className: "bg-success/10 text-success",
                        }
                      : {
                          label: "In progress",
                          className: "bg-primary/10 text-primary",
                        };

                  return (
                    <article
                      key={examination.id}
                      className="overflow-hidden rounded-lg border border-border"
                    >
                      <div className="flex flex-col gap-2 border-b border-border bg-muted/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h4 className="font-medium text-foreground">
                            {examination.name}
                          </h4>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {examination.className} · Section{" "}
                            {examination.sectionName}
                            {dates ? ` · ${dates}` : ""}
                          </p>
                        </div>
                        <span
                          className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${statusPresentation.className}`}
                        >
                          {statusPresentation.label}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[380px] text-left text-sm">
                          <thead className="border-b border-border text-muted-foreground">
                            <tr>
                              <th className="px-4 py-3 font-medium">Subject</th>
                              <th className="px-4 py-3 font-medium">Outcome</th>
                            </tr>
                          </thead>
                          <tbody>
                            {examination.subjects.map((result) => (
                              <tr
                                key={`${result.enrollmentId}:${result.subject.id}`}
                                className="border-b border-border last:border-0"
                              >
                                <td className="px-4 py-3">
                                  <span className="font-medium text-foreground">
                                    {result.subject.name}
                                  </span>
                                  <span className="ml-2 text-xs text-muted-foreground">
                                    {result.subject.code}
                                  </span>
                                </td>
                                <td
                                  className={`px-4 py-3 ${
                                    result.outcome === "NOT_ENTERED"
                                      ? "text-muted-foreground"
                                      : "font-medium text-foreground"
                                  }`}
                                >
                                  {formatOutcome(result)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
