
"use client";

import { useActionState, useEffect } from "react";

import {
  updateSubjectAction,
  type SubjectActionState,
} from "../../actions/subject.actions";

const initialState: SubjectActionState = {
  success: false,
  message: "",
};

type SubjectEditModalProps = {
  subject: {
    id: string;
    name: string;
    code: string;
  };
  onClose: () => void;
  onSuccess: () => void;
};

export default function SubjectEditModal({
  subject,
  onClose,
  onSuccess,
}: SubjectEditModalProps) {
  const [state, formAction, isPending] = useActionState(
    updateSubjectAction,
    initialState,
  );

  useEffect(() => {
    if (state.success) {
      onSuccess();
    }
  }, [state.success, onSuccess]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-subject-title"
        className="w-full max-w-lg rounded-card border border-border bg-surface p-6 shadow-xl"
      >
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2
              id="edit-subject-title"
              className="text-section-heading font-semibold text-foreground"
            >
              Edit Subject
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Update the subject information.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Close modal"
            className="rounded-button px-3 py-2 text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {/* Form */}
        <form action={formAction} className="space-y-5">
          <input type="hidden" name="id" value={subject.id} />

          {/* Subject name */}
          <div>
            <label
              htmlFor="subject-name"
              className="mb-2 block text-label font-medium text-foreground"
            >
              Subject Name
            </label>

            <input
              id="subject-name"
              name="name"
              defaultValue={subject.name}
              required
              maxLength={100}
              aria-invalid={Boolean(state.fieldErrors?.name)}
              className="w-full rounded-button border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              placeholder="e.g. Mathematics"
            />

            {state.fieldErrors?.name?.map((error, index) => (
              <p
                key={`${error}-${index}`}
                className="mt-1 text-xs text-danger"
              >
                {error}
              </p>
            ))}
          </div>

          {/* Subject code */}
          <div>
            <label
              htmlFor="subject-code"
              className="mb-2 block text-label font-medium text-foreground"
            >
              Subject Code
            </label>

            <input
              id="subject-code"
              name="code"
              defaultValue={subject.code}
              required
              maxLength={30}
              aria-invalid={Boolean(state.fieldErrors?.code)}
              className="w-full rounded-button border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              placeholder="e.g. MAT-101"
            />

            {state.fieldErrors?.code?.map((error, index) => (
              <p
                key={`${error}-${index}`}
                className="mt-1 text-xs text-danger"
              >
                {error}
              </p>
            ))}

            <p className="mt-1 text-xs text-muted-foreground">
              Subject codes must be unique across the school.
              They are automatically converted to uppercase.
            </p>
          </div>

          {/* General error */}
          {state.message && !state.success && (
            <p role="alert" className="text-sm text-danger">
              {state.message}
            </p>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 border-t border-border pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-button border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isPending}
              className="rounded-button bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
