
"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";

import {
  createSubjectAction,
  updateSubjectAction,
  type SubjectActionState,
} from "../../actions/subject.actions";

type SubjectFormProps = {
  mode: "create" | "edit";
  initialData?: {
    id: string;
    name: string;
    code: string;
  };
};

const initialState: SubjectActionState = {
  success: false,
  message: "",
};

export default function SubjectForm({
  mode,
  initialData,
}: SubjectFormProps) {
  const router = useRouter();

  const action =
    mode === "create" ? createSubjectAction : updateSubjectAction;

  const [state, formAction, isPending] = useActionState(
    action,
    initialState,
  );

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

      {/* Subject name */}
      <div className="space-y-2">
        <label
          htmlFor="name"
          className="block text-sm font-medium text-foreground"
        >
          Subject name <span className="text-danger">*</span>
        </label>

        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={100}
          defaultValue={initialData?.name ?? ""}
          placeholder="e.g. Mathematics"
          aria-invalid={Boolean(state.fieldErrors?.name)}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary"
        />

        {state.fieldErrors?.name && (
          <p className="text-sm text-danger">
            {state.fieldErrors.name[0]}
          </p>
        )}
      </div>

      {/* Subject code */}
      <div className="space-y-2">
        <label
          htmlFor="code"
          className="block text-sm font-medium text-foreground"
        >
          Subject code <span className="text-danger">*</span>
        </label>

        <input
          id="code"
          name="code"
          type="text"
          required
          maxLength={30}
          defaultValue={initialData?.code ?? ""}
          placeholder="e.g. MAT-101"
          aria-invalid={Boolean(state.fieldErrors?.code)}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary"
        />

        <p className="text-xs text-muted-foreground">
          Subject codes must be unique across the school. They are
          automatically converted to uppercase.
        </p>

        {state.fieldErrors?.code && (
          <p className="text-sm text-danger">
            {state.fieldErrors.code[0]}
          </p>
        )}
      </div>

      {/* General error */}
      {state.message && !state.success && (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {state.message}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={isPending}
          onClick={() => router.push("/management/subjects")}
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
              : "Create Subject"}
        </button>
      </div>
    </form>
  );
}
