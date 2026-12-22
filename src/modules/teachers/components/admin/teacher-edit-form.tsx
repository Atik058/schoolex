"use client";

import Link from "next/link";
import { useActionState } from "react";

import {
  updateTeacherProfileAction,
} from "../../actions/manage-teacher-action";
import type { TeacherManagementActionState } from "../../types/teacher-form-state";

type TeacherEditValues = {
  id: string;
  employeeNo: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  joiningDate: string;
};

const initialState: TeacherManagementActionState = {
  success: false,
  message: "",
};

export default function TeacherEditForm({
  teacher,
}: {
  teacher: TeacherEditValues;
}) {
  const [state, formAction, isPending] = useActionState(
    updateTeacherProfileAction,
    initialState,
  );

  const fieldError = (name: string) => state.fieldErrors?.[name]?.[0];
  const inputClass =
    "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-foreground";
  const labelClass = "space-y-2 text-sm font-medium text-foreground";

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-xl border border-border bg-surface p-6 shadow-sm"
    >
      <input type="hidden" name="id" value={teacher.id} />

      <section className="space-y-4">
        <h2 className="font-semibold text-foreground">Personal information</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={labelClass}>
            <span>First name *</span>
            <input
              name="firstName"
              required
              maxLength={100}
              defaultValue={teacher.firstName}
              className={inputClass}
            />
            {fieldError("firstName") && (
              <span className="text-xs text-danger">{fieldError("firstName")}</span>
            )}
          </label>

          <label className={labelClass}>
            <span>Last name</span>
            <input
              name="lastName"
              maxLength={100}
              defaultValue={teacher.lastName ?? ""}
              className={inputClass}
            />
            {fieldError("lastName") && (
              <span className="text-xs text-danger">{fieldError("lastName")}</span>
            )}
          </label>

          <label className={labelClass}>
            <span>Phone number</span>
            <input
              name="phone"
              maxLength={20}
              defaultValue={teacher.phone ?? ""}
              className={inputClass}
            />
            {fieldError("phone") && (
              <span className="text-xs text-danger">{fieldError("phone")}</span>
            )}
          </label>

          <label className={labelClass}>
            <span>Address</span>
            <textarea
              name="address"
              rows={3}
              defaultValue={teacher.address ?? ""}
              className={inputClass}
            />
            {fieldError("address") && (
              <span className="text-xs text-danger">{fieldError("address")}</span>
            )}
          </label>
        </div>
      </section>

      <section className="space-y-4 border-t border-border pt-5">
        <h2 className="font-semibold text-foreground">Professional information</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={labelClass}>
            <span>Joining date</span>
            <input
              name="joiningDate"
              type="date"
              defaultValue={teacher.joiningDate}
              className={inputClass}
            />
            {fieldError("joiningDate") && (
              <span className="text-xs text-danger">{fieldError("joiningDate")}</span>
            )}
          </label>

          <div className={labelClass}>
            <span>Employee number</span>
            <p className="rounded-lg border border-border bg-muted px-3 py-2.5 text-muted-foreground">
              {teacher.employeeNo}
            </p>
            <span className="text-xs font-normal text-muted-foreground">
              Employee number cannot be changed here.
            </span>
          </div>

          <div className={labelClass}>
            <span>Login email</span>
            <p className="rounded-lg border border-border bg-muted px-3 py-2.5 text-muted-foreground">
              {teacher.email ?? "—"}
            </p>
            <span className="text-xs font-normal text-muted-foreground">
              Login email and credentials are managed separately.
            </span>
          </div>
        </div>
      </section>

      {state.message && (
        <p
          role={state.success ? "status" : "alert"}
          className={`text-sm ${state.success ? "text-success" : "text-danger"}`}
        >
          {state.message}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
        <Link
          href={`/management/teachers/${teacher.id}`}
          className="rounded-lg border border-border px-5 py-2.5 text-center text-sm font-medium text-foreground hover:bg-muted"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Saving..." : "Save changes"}
        </button>
      </div>
    </form>
  );
}
