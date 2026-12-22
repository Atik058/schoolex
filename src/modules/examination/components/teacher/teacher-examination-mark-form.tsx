"use client";

import { useActionState, useState } from "react";

import {
  saveTeacherExaminationMarksAction,
  type TeacherExaminationActionState,
} from "../../actions/teacher-examination.actions";

type MarkOutcome = "PERCENTAGE" | "ABSENT" | "EXEMPT";
type EntryOutcome = MarkOutcome | "NOT_ENTERED";

type RosterEntry = {
  id: string;
  student: {
    admissionNo: string;
    firstName: string;
    lastName: string | null;
  };
  mark: {
    outcome: MarkOutcome;
    percentage: number | null;
  } | null;
};

type EntryState = {
  outcome: EntryOutcome;
  percentage: string;
};

type SubmittedEntry =
  | {
      enrollmentId: string;
      outcome: "PERCENTAGE";
      percentage: number | null;
    }
  | {
      enrollmentId: string;
      outcome: "ABSENT" | "EXEMPT";
    };

const initialState: TeacherExaminationActionState = {
  success: false,
  message: "",
};

function createInitialEntries(roster: RosterEntry[]) {
  return roster.reduce<Record<string, EntryState>>((result, entry) => {
    result[entry.id] = {
      outcome: entry.mark?.outcome ?? "NOT_ENTERED",
      percentage:
        entry.mark?.percentage === null ||
        entry.mark?.percentage === undefined
          ? ""
          : String(entry.mark.percentage),
    };

    return result;
  }, {});
}

function isEntryOutcome(value: string): value is EntryOutcome {
  return (
    value === "NOT_ENTERED" ||
    value === "PERCENTAGE" ||
    value === "ABSENT" ||
    value === "EXEMPT"
  );
}

function getOutcomeLabel(outcome: EntryOutcome) {
  switch (outcome) {
    case "PERCENTAGE":
      return "Percentage";
    case "ABSENT":
      return "Absent";
    case "EXEMPT":
      return "Exempt";
    case "NOT_ENTERED":
      return "Not entered";
  }
}

export default function TeacherExaminationMarkForm({
  examinationSubjectId,
  sectionId,
  roster,
}: {
  examinationSubjectId: string;
  sectionId: string;
  roster: RosterEntry[];
}) {
  const [state, formAction, isPending] = useActionState(
    saveTeacherExaminationMarksAction,
    initialState,
  );
  const [entries, setEntries] = useState(() => createInitialEntries(roster));

  const submittedEntries = roster.flatMap((entry): SubmittedEntry[] => {
    const current = entries[entry.id];

    if (!current || current.outcome === "NOT_ENTERED") {
      return [];
    }

    if (current.outcome === "PERCENTAGE") {
      return [
        {
          enrollmentId: entry.id,
          outcome: current.outcome,
          percentage:
            current.percentage.trim() === ""
              ? null
              : Number(current.percentage),
        },
      ];
    }

    return [{ enrollmentId: entry.id, outcome: current.outcome }];
  });
  const selectedOutcomeCount = Object.values(entries).filter(
    (entry) => entry.outcome !== "NOT_ENTERED",
  ).length;

  function updateEntry(
    enrollmentId: string,
    update: Partial<EntryState>,
  ) {
    setEntries((current) => ({
      ...current,
      [enrollmentId]: {
        ...current[enrollmentId],
        ...update,
      },
    }));
  }

  return (
    <form action={formAction} className="space-y-4">
      <input
        type="hidden"
        name="examinationSubjectId"
        value={examinationSubjectId}
      />
      <input type="hidden" name="sectionId" value={sectionId} />
      <input
        type="hidden"
        name="entries"
        value={JSON.stringify(submittedEntries)}
      />

      <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Enter a percentage or select Absent/Exempt. Not-entered rows are not
          saved.
        </p>
        <p className="text-sm font-medium text-foreground">
          {selectedOutcomeCount} of {roster.length} outcomes selected
        </p>
      </div>

      {roster.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
          <h2 className="font-medium text-foreground">No eligible students</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            There are no enrolled students in this section for the examination
            year.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Student</th>
                <th className="px-5 py-3 font-medium">Admission number</th>
                <th className="px-5 py-3 font-medium">Outcome</th>
                <th className="px-5 py-3 font-medium">Percentage</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((entry) => {
                const name = [
                  entry.student.firstName,
                  entry.student.lastName,
                ]
                  .filter(Boolean)
                  .join(" ");
                const current = entries[entry.id];

                return (
                  <tr
                    key={entry.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-5 py-4 font-medium">{name}</td>
                    <td className="px-5 py-4">{entry.student.admissionNo}</td>
                    <td className="px-5 py-4">
                      <select
                        value={current.outcome}
                        onChange={(event) => {
                          const outcome = event.currentTarget.value;

                          if (
                            isEntryOutcome(outcome) &&
                            (outcome !== "NOT_ENTERED" || !entry.mark)
                          ) {
                            updateEntry(entry.id, { outcome });
                          }
                        }}
                        disabled={isPending}
                        aria-label={`Outcome for ${name}`}
                        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                      >
                        {!entry.mark && (
                          <option value="NOT_ENTERED">Not entered</option>
                        )}
                        {(["PERCENTAGE", "ABSENT", "EXEMPT"] as const).map(
                          (outcome) => (
                            <option key={outcome} value={outcome}>
                              {getOutcomeLabel(outcome)}
                            </option>
                          ),
                        )}
                      </select>
                    </td>
                    <td className="px-5 py-4">
                      {current.outcome === "PERCENTAGE" ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            required
                            value={current.percentage}
                            onChange={(event) =>
                              updateEntry(entry.id, {
                                percentage: event.target.value,
                              })
                            }
                            disabled={isPending}
                            aria-label={`Percentage for ${name}`}
                            className="w-32 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                          />
                          <span className="text-muted-foreground">%</span>
                        </div>
                      ) : current.outcome === "NOT_ENTERED" ? (
                        <span className="text-muted-foreground">
                          Not entered
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {state.message && (
        <p
          role={state.success ? "status" : "alert"}
          className={`rounded-lg border px-4 py-3 text-sm ${
            state.success
              ? "border-success/30 bg-success/5 text-foreground"
              : "border-danger/30 bg-danger/5 text-danger"
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={
            isPending ||
            roster.length === 0 ||
            submittedEntries.length === 0
          }
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Saving..." : "Save outcomes"}
        </button>
      </div>
    </form>
  );
}
