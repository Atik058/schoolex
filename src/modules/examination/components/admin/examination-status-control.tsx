"use client";

import { useActionState } from "react";

import {
  changeExaminationStatusAction,
  type ExaminationActionState,
} from "../../actions/examination.actions";

type ExaminationStatus = "DRAFT" | "OPEN" | "COMPLETED";

const initialState: ExaminationActionState = {
  success: false,
  message: "",
};

export default function ExaminationStatusControl({
  examinationId,
  status,
}: {
  examinationId: string;
  status: ExaminationStatus;
}) {
  const [state, formAction, isPending] = useActionState(
    changeExaminationStatusAction,
    initialState,
  );
  const targetStatus = status === "OPEN" ? "COMPLETED" : "OPEN";
  const label =
    targetStatus === "COMPLETED"
      ? "Complete & lock"
      : status === "COMPLETED"
        ? "Reopen for corrections"
        : "Open mark entry";

  return (
    <div className="space-y-2">
      <form action={formAction}>
        <input type="hidden" name="examinationId" value={examinationId} />
        <input type="hidden" name="targetStatus" value={targetStatus} />
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Updating..." : label}
        </button>
      </form>
      {state.message && (
        <p
          role={state.success ? "status" : "alert"}
          className={`text-xs ${
            state.success ? "text-muted-foreground" : "text-danger"
          }`}
        >
          {state.message}
        </p>
      )}
    </div>
  );
}
