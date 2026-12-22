"use client";

import { useActionState, type FormEvent } from "react";

import { setTeacherActiveStatusAction } from "../../actions/manage-teacher-action";
import type { TeacherManagementActionState } from "../../types/teacher-form-state";

const initialState: TeacherManagementActionState = {
  success: false,
  message: "",
};

export default function TeacherStatusControl({
  teacherId,
  isActive,
}: {
  teacherId: string;
  isActive: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    setTeacherActiveStatusAction,
    initialState,
  );

  function confirmDeactivation(event: FormEvent<HTMLFormElement>) {
    if (
      isActive &&
      !window.confirm(
        "Deactivate this teacher? They will lose access to Schoolex.",
      )
    ) {
      event.preventDefault();
    }
  }

  return (
    <div className="space-y-1">
      <form
        action={formAction}
        onSubmit={confirmDeactivation}
        className="inline"
      >
        <input type="hidden" name="teacherId" value={teacherId} />
        <input
          type="hidden"
          name="isActive"
          value={isActive ? "false" : "true"}
        />
        <button
          type="submit"
          disabled={isPending}
          className={`rounded-lg border px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${
            isActive
              ? "border-danger/30 text-danger hover:bg-danger/5"
              : "border-success/30 text-success hover:bg-success/5"
          }`}
        >
          {isPending
            ? "Saving..."
            : isActive
              ? "Deactivate"
              : "Reactivate"}
        </button>
      </form>
      {state.message && (
        <p
          role={state.success ? "status" : "alert"}
          className={`text-xs ${state.success ? "text-success" : "text-danger"}`}
        >
          {state.message}
        </p>
      )}
    </div>
  );
}
