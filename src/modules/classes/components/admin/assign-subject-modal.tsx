"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  assignSubjectsToClassAction,
  type ClassSubjectActionState,
} from "../../actions/class-subject.actions";

import type { AvailableSubject } from "../../repositories/class.repository";

const initialState: ClassSubjectActionState = {
  success: false,
  message: "",
};

type Props = {
  classId: string;
  subjects: AvailableSubject[];
  onClose: () => void;
};

export default function AssignSubjectModal({
  classId,
  subjects,
  onClose,
}: Props) {
  const router = useRouter();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [state, formAction, isPending] = useActionState(
    assignSubjectsToClassAction,
    initialState,
  );

  useEffect(() => {
    if (state.success) {
      router.refresh();
      onClose();
    }
  }, [state.success, router, onClose]);

  function toggleSubject(subjectId: string) {
    setSelectedIds((current) =>
      current.includes(subjectId)
        ? current.filter((id) => id !== subjectId)
        : [...current, subjectId],
    );
  }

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
        aria-labelledby="assign-subject-title"
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-card border border-border bg-surface shadow-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border p-5">
          <div>
            <h2
              id="assign-subject-title"
              className="text-section-heading font-semibold text-foreground"
            >
              Assign Subjects
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Select subjects to assign to this class.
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
        <form
          action={formAction}
          className="flex min-h-0 flex-1 flex-col"
        >
          <input type="hidden" name="classId" value={classId} />

          <input
            type="hidden"
            name="subjectIds"
            value={JSON.stringify(selectedIds)}
          />

          {/* Subject list */}
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {subjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <p className="font-medium text-foreground">
                  No available subjects
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                  All existing subjects have already been assigned to this
                  class for the active academic year, or no subjects have
                  been created yet.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-foreground">
                    Available Subjects
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {selectedIds.length} selected
                  </p>
                </div>

                {subjects.map((subject) => {
                  const checked = selectedIds.includes(subject.id);

                  return (
                    <label
                      key={subject.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${
                        checked
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSubject(subject.id)}
                        disabled={isPending}
                        className="size-4 accent-primary"
                      />

                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-foreground">
                          {subject.name}
                        </span>

                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {subject.code}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </>
            )}
          </div>

          {/* Error */}
          {state.message && !state.success && (
            <p role="alert" className="px-5 pb-3 text-sm text-danger">
              {state.message}
            </p>
          )}

          {/* Footer */}
          <div className="flex justify-end gap-3 border-t border-border p-5">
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
              disabled={
                isPending ||
                selectedIds.length === 0 ||
                subjects.length === 0
              }
              className="rounded-button bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending
                ? "Assigning..."
                : `Assign ${selectedIds.length > 0 ? `(${selectedIds.length})` : "Subjects"}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}