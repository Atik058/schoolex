"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";

import {
  removeClassSubjectAction,
  type ClassSubjectActionState,
} from "../../actions/class-subject.actions";

const initialState: ClassSubjectActionState = {
  success: false,
  message: "",
};

type Props = {
  classId: string;
  classSubjectId: string;
};

export default function RemoveClassSubjectButton({
  classId,
  classSubjectId,
}: Props) {
  const router = useRouter();

  const [state, formAction, isPending] = useActionState(
    removeClassSubjectAction,
    initialState,
  );

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  return (
    <div className="flex flex-col items-start gap-1">
      <form
        action={formAction}
        onSubmit={(event) => {
          const confirmed = window.confirm(
            "Remove this subject from the class for this academic year? This cannot be undone.",
          );

          if (!confirmed) {
            event.preventDefault();
          }
        }}
      >
        <input type="hidden" name="classId" value={classId} />
        <input
          type="hidden"
          name="classSubjectId"
          value={classSubjectId}
        />

        <button
          type="submit"
          disabled={isPending || state.success}
          className="text-sm font-medium text-danger hover:underline disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Removing..." : "Remove"}
        </button>
      </form>

      {state.message && !state.success && (
        <p role="alert" className="max-w-xs text-xs text-danger">
          {state.message}
        </p>
      )}

      {state.success && (
        <p role="status" className="text-xs text-success">
          Removed successfully.
        </p>
      )}
    </div>
  );
}