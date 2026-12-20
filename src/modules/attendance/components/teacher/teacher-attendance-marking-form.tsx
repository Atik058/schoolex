"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  submitSectionAttendanceAction,
} from "../../actions/attendance.actions";
import type { AttendanceActionState } from "../../types/attendance.types";

const initialState: AttendanceActionState = {
  success: false,
  message: "",
};

type RosterEntry = {
  id: string;
  student: {
    admissionNo: string;
    firstName: string;
    lastName: string | null;
  };
};

function SubmitButton({ hasRoster }: { hasRoster: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || !hasRoster}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? (
        <Loader2 size={16} className="animate-spin" />
      ) : (
        <Check size={16} />
      )}
      {pending ? "Submitting..." : "Review and submit"}
    </button>
  );
}

export default function TeacherAttendanceMarkingForm({
  academicYearId,
  sectionId,
  attendanceDate,
  roster,
}: {
  academicYearId: string;
  sectionId: string;
  attendanceDate: string;
  roster: RosterEntry[];
}) {
  const router = useRouter();
  const [present, setPresent] = useState<Record<string, boolean>>(
    Object.fromEntries(roster.map((entry) => [entry.id, true])),
  );
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [state, formAction] = useActionState(
    submitSectionAttendanceAction,
    initialState,
  );

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      router.refresh();
    } else {
      toast.error(state.message);
    }
  }, [state, router]);

  const entries = roster.map((entry) => ({
    enrollmentId: entry.id,
    status: present[entry.id] ? ("PRESENT" as const) : ("ABSENT" as const),
  }));
  const absentCount = entries.filter(
    (entry) => entry.status === "ABSENT",
  ).length;

  function markAllPresent() {
    setPresent(
      Object.fromEntries(roster.map((entry) => [entry.id, true])),
    );
  }

  return (
    <>
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="academicYearId" value={academicYearId} />
        <input type="hidden" name="sectionId" value={sectionId} />
        <input type="hidden" name="attendanceDate" value={attendanceDate} />
        <input type="hidden" name="entries" value={JSON.stringify(entries)} />

        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Checked means <strong className="text-foreground">Present</strong>.
            Unchecked means <strong className="text-foreground">Absent</strong>.
          </p>
          <button
            type="button"
            onClick={markAllPresent}
            className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            Mark All Present
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Student</th>
                <th className="px-5 py-3 font-medium">Admission number</th>
                <th className="px-5 py-3 text-center font-medium">Present</th>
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

                return (
                  <tr
                    key={entry.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-5 py-4 font-medium">{name}</td>
                    <td className="px-5 py-4">{entry.student.admissionNo}</td>
                    <td className="px-5 py-4 text-center">
                      <input
                        type="checkbox"
                        checked={present[entry.id] ?? false}
                        onChange={(event) =>
                          setPresent((current) => ({
                            ...current,
                            [entry.id]: event.target.checked,
                          }))
                        }
                        className="h-5 w-5 accent-primary"
                        aria-label={`Mark ${name} present`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowConfirmation(true)}
            disabled={roster.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Check size={16} />
            Review and submit
          </button>
        </div>
      </form>

      {showConfirmation && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <form
            action={formAction}
            className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl"
          >
            <h2 className="text-lg font-semibold">Confirm attendance</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {roster.length - absentCount} present and {absentCount} absent.
              Unchecked students will be recorded as absent.
            </p>
            <input type="hidden" name="academicYearId" value={academicYearId} />
            <input type="hidden" name="sectionId" value={sectionId} />
            <input type="hidden" name="attendanceDate" value={attendanceDate} />
            <input type="hidden" name="entries" value={JSON.stringify(entries)} />

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmation(false)}
                className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted"
              >
                Go back
              </button>
              <SubmitButton hasRoster={roster.length > 0} />
            </div>
          </form>
        </div>
      )}
    </>
  );
}
