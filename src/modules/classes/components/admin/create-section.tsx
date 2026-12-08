
"use client";

import { useActionState } from "react";
import Link from "next/link";

import { createSectionAction } from "../../actions/create-section-action";
import type { SectionFormState } from "../../types/section-form-state";

type ClassOption = {
  id: string;
  name: string;
};

type CreateSectionFormProps = {
  classes: ClassOption[];
};

const initialState: SectionFormState = {
  success: false,
  message: "",
};

export default function CreateSectionForm({
  classes,
}: CreateSectionFormProps) {
  const [state, formAction, isPending] = useActionState(
    createSectionAction,
    initialState,
  );

  const fieldError = (name: string) => state.errors?.[name]?.[0];

  const inputClass =
    "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

  const labelClass =
    "mb-1.5 block text-sm font-medium text-foreground";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Create section
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a new section under an existing class.
          </p>
        </div>

        <Link
          href="/management/sections"
          className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
        >
          Cancel
        </Link>
      </div>

      {/* Feedback */}
      {state.message && (
        <div
          role={state.success ? "status" : "alert"}
          className={`rounded-lg border p-3 text-sm ${
            state.success
              ? "border-success/30 bg-success/10 text-foreground"
              : "border-danger/30 bg-danger/10 text-foreground"
          }`}
        >
          {state.message}
        </div>
      )}

      <form
        action={formAction}
        className="space-y-6 rounded-xl border border-border bg-surface p-5 sm:p-6"
      >
        {/* Section information */}
        <section className="space-y-4">
          <h2 className="font-semibold text-foreground">
            Section information
          </h2>

          {/* Class */}
          <div>
            <label htmlFor="classId" className={labelClass}>
              Class *
            </label>

            <select
              id="classId"
              name="classId"
              required
              defaultValue=""
              className={inputClass}
            >
              <option value="" disabled>
                Select a class
              </option>

              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>

            <p className="mt-1 text-xs text-muted-foreground">
              Select the class to which this section belongs.
            </p>

            {fieldError("classId") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("classId")}
              </p>
            )}
          </div>

          {/* Section name */}
          <div>
            <label htmlFor="name" className={labelClass}>
              Section name *
            </label>

            <input
              id="name"
              name="name"
              required
              maxLength={50}
              className={inputClass}
              placeholder="e.g. A, B, C"
            />

            <p className="mt-1 text-xs text-muted-foreground">
              Section names must be unique within the selected class.
            </p>

            {fieldError("name") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("name")}
              </p>
            )}
          </div>

          {/* Capacity */}
          <div>
            <label htmlFor="capacity" className={labelClass}>
              Student capacity
            </label>

            <input
              id="capacity"
              name="capacity"
              type="number"
              min={1}
              step={1}
              className={inputClass}
              placeholder="e.g. 40"
            />

            <p className="mt-1 text-xs text-muted-foreground">
              Maximum number of students allowed in this section.
              Leave empty if there is no fixed capacity.
            </p>

            {fieldError("capacity") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("capacity")}
              </p>
            )}
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
          <Link
            href="/management/sections"
            className="rounded-lg border border-border px-5 py-2.5 text-center text-sm font-medium hover:bg-muted"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={isPending || classes.length === 0}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Creating section..." : "Create section"}
          </button>
        </div>
      </form>
    </div>
  );
}
