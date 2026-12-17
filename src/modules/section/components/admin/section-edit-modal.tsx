
"use client";

import { useActionState, useEffect } from "react";
import { updateSectionAction, type SectionActionState } from "../../actions/section.actions";

const initialState: SectionActionState = {
  success: false,
  message: "",
};

type SectionEditModalProps = {
  section: {
    id: string;
    name: string;
    capacity: number | null;
    className: string;
  };
  onClose: () => void;
  onSuccess: () => void;
};

export default function SectionEditModal({
  section,
  onClose,
  onSuccess,
}: SectionEditModalProps) {
  const [state, formAction, isPending] = useActionState(
    updateSectionAction,
    initialState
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
        aria-labelledby="edit-section-title"
        className="w-full max-w-lg rounded-card border border-border bg-surface p-6 shadow-xl"
      >
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 id="edit-section-title" className="text-section-heading font-semibold">
              Edit Section
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Update the section information.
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

        <form action={formAction} className="space-y-5">
          <input type="hidden" name="id" value={section.id} />

          <div>
            <label className="mb-2 block text-label font-medium">
              Class
            </label>
            <input
              value={section.className}
              disabled
              className="w-full rounded-button border border-border bg-muted px-3 py-2.5 text-sm text-muted-foreground"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              The class cannot be changed after creating a section.
            </p>
          </div>

          <div>
            <label htmlFor="section-name" className="mb-2 block text-label font-medium">
              Section Name
            </label>
            <input
              id="section-name"
              name="name"
              defaultValue={section.name}
              required
              maxLength={50}
              className="w-full rounded-button border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
              placeholder="e.g. A"
            />
            {state.fieldErrors?.name?.map((error) => (
              <p key={error} className="mt-1 text-xs text-danger">
                {error}
              </p>
            ))}
          </div>

          <div>
            <label htmlFor="section-capacity" className="mb-2 block text-label font-medium">
              Student Capacity
            </label>
            <input
              id="section-capacity"
              name="capacity"
              type="number"
              min={1}
              step={1}
              defaultValue={section.capacity ?? ""}
              className="w-full rounded-button border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
              placeholder="Leave empty for unlimited"
            />
            {state.fieldErrors?.capacity?.map((error) => (
              <p key={error} className="mt-1 text-xs text-danger">
                {error}
              </p>
            ))}
            <p className="mt-1 text-xs text-muted-foreground">
              Leave empty if this section has no fixed capacity.
            </p>
          </div>

          {state.message && !state.success && (
            <p role="alert" className="text-sm text-danger">
              {state.message}
            </p>
          )}

          <div className="flex justify-end gap-3 border-t border-border pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-button border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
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
