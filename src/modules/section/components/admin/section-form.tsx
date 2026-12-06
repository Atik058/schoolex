
"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";

import {
  createSectionAction,
  updateSectionAction,
  type SectionActionState,
} from "../../actions/section.actions";

type ClassOption = {
  id: string;
  name: string;
};

type SectionFormProps = {
  mode: "create" | "edit";
  classes: ClassOption[];
  initialData?: {
    id: string;
    name: string;
    classId: string;
    capacity: number | null;
  };
};

const initialState: SectionActionState = {
  success: false,
  message: "",
};

export default function SectionForm({
  mode,
  classes,
  initialData,
}: SectionFormProps) {
  const router = useRouter();

  const action =
    mode === "create" ? createSectionAction : updateSectionAction;

  const [state, formAction, isPending] = useActionState(
    action,
    initialState,
  );

  useEffect(() => {
    if (state.success) {
      router.push("/management/section");
      router.refresh();
    }
  }, [state.success, router]);

  const isEdit = mode === "edit";

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-xl border border-border bg-surface p-6 shadow-sm"
    >
      {isEdit && (
        <input
          type="hidden"
          name="id"
          value={initialData?.id ?? ""}
        />
      )}

      <div className="space-y-2">
        <label
          htmlFor="name"
          className="block text-sm font-medium text-foreground"
        >
          Section name <span className="text-danger">*</span>
        </label>

        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={50}
          defaultValue={initialData?.name ?? ""}
          placeholder="e.g. Section A"
          aria-invalid={Boolean(state.fieldErrors?.name)}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary"
        />

        {state.fieldErrors?.name && (
          <p className="text-sm text-danger">
            {state.fieldErrors.name[0]}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="classId"
          className="block text-sm font-medium text-foreground"
        >
          Class <span className="text-danger">*</span>
        </label>

        <select
          id="classId"
          name="classId"
          required
          disabled={isEdit}
          defaultValue={initialData?.classId ?? ""}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="" disabled>
            Select a class
          </option>

          {classes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>

        {isEdit && (
          <p className="text-xs text-muted-foreground">
            The parent class cannot be changed after section creation.
          </p>
        )}

        {state.fieldErrors?.classId && (
          <p className="text-sm text-danger">
            {state.fieldErrors.classId[0]}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="capacity"
          className="block text-sm font-medium text-foreground"
        >
          Student capacity
        </label>

        <input
          id="capacity"
          name="capacity"
          type="number"
          min="1"
          step="1"
          defaultValue={initialData?.capacity ?? ""}
          placeholder="Leave empty for unlimited capacity"
          aria-invalid={Boolean(state.fieldErrors?.capacity)}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
        />

        <p className="text-xs text-muted-foreground">
          Optional. Leave empty if this section has no fixed capacity.
        </p>

        {state.fieldErrors?.capacity && (
          <p className="text-sm text-danger">
            {state.fieldErrors.capacity[0]}
          </p>
        )}
      </div>

      {state.message && !state.success && (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {state.message}
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={isPending}
          onClick={() => router.push("/management/section")}
          className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending
            ? isEdit
              ? "Saving..."
              : "Creating..."
            : isEdit
              ? "Save Changes"
              : "Create Section"}
        </button>
      </div>
    </form>
  );
}